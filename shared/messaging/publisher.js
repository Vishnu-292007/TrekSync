import { randomUUID } from "node:crypto";
import { connectRabbitMQ } from "./connection.js";

const EXCHANGE = "treksync.events";
const PUBLISH_TIMEOUT = 10000;

export const publishEvent = async (
  eventType,
  source,
  data,
  options = {}
) => {
  const channel = await connectRabbitMQ();

  const event = {
    eventId: options.eventId ?? randomUUID(),
    eventType,
    source,
    version: options.version ?? 1,
    occurredAt: options.occurredAt
      ? new Date(options.occurredAt).toISOString()
      : new Date().toISOString(),
    data,
  };

  const publishId = randomUUID();

  await new Promise((resolve, reject) => {
    let returned = false;
    let settled = false;
    let timer;

    const finish = (error) => {
      if (settled) return;

      settled = true;
      clearTimeout(timer);
      channel.removeListener("return", onReturn);
      channel.removeListener("close", onClose);

      if (error) reject(error);
      else resolve();
    };

    const onReturn = (message) => {
      if (message.properties.correlationId === publishId) {
        returned = true;
      }
    };

    const onClose = () => {
      finish(new Error("RabbitMQ channel closed during publishing"));
    };

    channel.on("return", onReturn);
    channel.once("close", onClose);

    timer = setTimeout(() => {
      finish(new Error("RabbitMQ publishing timed out"));
    }, PUBLISH_TIMEOUT);

    const publish = async () => {
      try {
        await channel.assertExchange(EXCHANGE, "topic", {
          durable: true,
        });

        if (settled) return;

        channel.publish(
          EXCHANGE,
          eventType,
          Buffer.from(JSON.stringify(event)),
          {
            persistent: true,
            mandatory: true,
            contentType: "application/json",
            messageId: event.eventId,
            correlationId: publishId,
            type: eventType,
            timestamp: Math.floor(
              new Date(event.occurredAt).getTime() / 1000
            ),
          },
          (error) => {
            if (error) {
              finish(error);
            } else if (returned) {
              finish(new Error("RabbitMQ event was unroutable"));
            } else {
              finish();
            }
          }
        );
      } catch (error) {
        finish(error);
      }
    };

    void publish();
  });

  return event;
};