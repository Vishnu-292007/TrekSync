
import amqp from "amqplib";
import { setTimeout as delay } from "node:timers/promises";

const EXCHANGE = "treksync.events";
const DEAD_LETTER_EXCHANGE = "treksync.dlx";
const RECONNECT_DELAY = 5000;
const MAX_PROCESSING_ATTEMPTS = 3;
const RETRY_BASE_DELAY = 1000;

export const createConsumer = async ({
  queue,
  routingKeys,
  handler
}) => {
  const url = process.env.RABBITMQ_URL?.trim();

  if (!url) {
    throw new Error("RABBITMQ_URL is not configured");
  }

  let connection;
  let channel;
  let consumerTag;
  let reconnectTimer;
  let connecting;
  let stopped = false;
  let ready = false;

  const inFlight = new Set();

  const scheduleReconnect = () => {
    ready = false;

    if (stopped || reconnectTimer) return;

    reconnectTimer = setTimeout(async () => {
      reconnectTimer = null;

      try {
        await connect();
      } catch {
        console.error("RabbitMQ consumer reconnection failed");
        scheduleReconnect();
      }
    }, RECONNECT_DELAY);
  };

  const closeResources = async () => {
    const activeChannel = channel;
    const activeConnection = connection;

    channel = null;
    connection = null;
    consumerTag = null;
    ready = false;

    if (activeChannel) {
      await activeChannel.close().catch(() => {});
    }

    if (activeConnection) {
      await activeConnection.close().catch(() => {});
    }
  };

  const processMessage = async (message, activeChannel) => {
    const rejectMessage = () => {
      try {
        activeChannel.nack(message, false, false);
      } catch {
        console.error("Event rejection failed");
      }
    };

    let event;

    try {
      event = JSON.parse(message.content.toString());
    } catch {
      console.error("Invalid event JSON");
      rejectMessage();
      return;
    }

    for (
      let attempt = 1;
      attempt <= MAX_PROCESSING_ATTEMPTS;
      attempt++
    ) {
      if (channel !== activeChannel) {
        return;
      }

      try {
        await handler(event);
      } catch (error) {
        const nonRetryable =
          error?.retryable === false ||
          error?.name === "ValidationError" ||
          error?.name === "CastError";

        const exhausted =
          attempt >= MAX_PROCESSING_ATTEMPTS;

        if (nonRetryable || exhausted) {
          console.error(
            nonRetryable
              ? "Non-retryable event rejected"
              : "Event processing retries exhausted"
          );

          rejectMessage();
          return;
        }

        const retryDelay =
          RETRY_BASE_DELAY * 2 ** (attempt - 1);

        console.warn(
          `Event processing attempt ${attempt} failed. ` +
          `Retrying in ${retryDelay}ms`
        );

        await delay(retryDelay);
        continue;
      }

      try {
        activeChannel.ack(message);
      } catch {
        console.error("Event acknowledgement failed");
      }

      return;
    }
  };

  const connect = async () => {
    if (stopped) return;
    if (connecting) return connecting;

    connecting = (async () => {
      await closeResources();

      try {
        const activeConnection = await amqp.connect(url, {
          timeout: 5000
        });

        connection = activeConnection;

        activeConnection.on("error", () => {
          console.error("RabbitMQ consumer connection error");
        });

        activeConnection.on("close", () => {
          if (connection !== activeConnection) return;

          connection = null;
          channel = null;
          consumerTag = null;

          scheduleReconnect();
        });

        const activeChannel =
          await activeConnection.createChannel();

        channel = activeChannel;

        activeChannel.on("error", () => {
          console.error("RabbitMQ consumer channel error");
        });

        activeChannel.on("close", () => {
          if (channel !== activeChannel) return;

          channel = null;
          consumerTag = null;

          scheduleReconnect();
        });

        await activeChannel.assertExchange(EXCHANGE, "topic", {
          durable: true
        });

        await activeChannel.assertExchange(
          DEAD_LETTER_EXCHANGE,
          "direct",
          { durable: true }
        );

        await activeChannel.assertQueue(queue, {
          durable: true,
          arguments: {
            "x-dead-letter-exchange": DEAD_LETTER_EXCHANGE,
            "x-dead-letter-routing-key": queue
          }
        });

        await activeChannel.assertQueue(`${queue}.dead`, {
          durable: true
        });

        await activeChannel.bindQueue(
          `${queue}.dead`,
          DEAD_LETTER_EXCHANGE,
          queue
        );

        for (const routingKey of routingKeys) {
          await activeChannel.bindQueue(
            queue,
            EXCHANGE,
            routingKey
          );
        }

        await activeChannel.prefetch(10);

        const result = await activeChannel.consume(
          queue,
          (message) => {
            if (!message) {
              if (channel === activeChannel) {
                scheduleReconnect();
              }

              return;
            }

            const task = processMessage(
              message,
              activeChannel
            );

            inFlight.add(task);

            void task.then(
              () => {
                inFlight.delete(task);
              },
              () => {
                inFlight.delete(task);

                console.error(
                  "Unexpected event processing failure"
                );

                try {
                  activeChannel.nack(message, false, false);
                } catch {
                  console.error("Event rejection failed");
                }
              }
            );
          },
          { noAck: false }
        );

        consumerTag = result.consumerTag;

        if (
          stopped ||
          connection !== activeConnection ||
          channel !== activeChannel
        ) {
          throw new Error("Consumer connection interrupted");
        }

        clearTimeout(reconnectTimer);
        reconnectTimer = null;

        ready = true;

        console.log(`RabbitMQ consumer started: ${queue}`);
      } catch (error) {
        await closeResources();
        throw error;
      }
    })();

    try {
      await connecting;
    } finally {
      connecting = null;
    }
  };

  const close = async () => {
    stopped = true;
    ready = false;

    clearTimeout(reconnectTimer);
    reconnectTimer = null;

    if (connecting) {
      await connecting.catch(() => {});
    }

    try {
      if (channel && consumerTag) {
        await channel.cancel(consumerTag).catch(() => {});
      }

      await Promise.allSettled([...inFlight]);
    } finally {
      await closeResources();
    }

    console.log(`RabbitMQ consumer stopped: ${queue}`);
  };

  try {
    await connect();
  } catch (error) {
    await close();
    throw error;
  }

  return {
    isReady: () => ready && !stopped,
    close
  };
};
