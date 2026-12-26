import amqp from "amqplib";

let connection;
let channel;
let connecting;

export const connectRabbitMQ = async () => {
  if (channel) return channel;
  if (connecting) return connecting;

  const url = process.env.RABBITMQ_URL?.trim();

  if (!url) {
    throw new Error("RABBITMQ_URL is not configured");
  }

  connecting = (async () => {
    let activeConnection = connection;

    try {
      if (!activeConnection) {
        activeConnection = await amqp.connect(url, {
          timeout: 5000
        });

        connection = activeConnection;

        activeConnection.on("error", () => {
          console.error("RabbitMQ connection error");
        });

        activeConnection.on("close", () => {
          if (connection === activeConnection) {
            connection = null;
            channel = null;
          }

          console.warn("RabbitMQ connection closed");
        });
      }

      const activeChannel =
        await activeConnection.createConfirmChannel();

      activeChannel.on("error", () => {
        console.error("RabbitMQ channel error");
      });

      activeChannel.on("close", () => {
        if (channel === activeChannel) {
          channel = null;
        }
      });

      channel = activeChannel;

      console.log("RabbitMQ connected successfully");

      return activeChannel;
    } catch (error) {
      if (connection === activeConnection) {
        connection = null;
        channel = null;
      }

      if (activeConnection) {
        await activeConnection.close().catch(() => {});
      }

      throw error;
    }
  })();

  try {
    return await connecting;
  } finally {
    connecting = null;
  }
};

export const closeRabbitMQ = async () => {
  if (connecting) {
    await connecting.catch(() => {});
  }

  const activeChannel = channel;
  const activeConnection = connection;

  channel = null;
  connection = null;

  try {
    if (activeChannel) {
      await activeChannel.close();
    }
  } finally {
    if (activeConnection) {
      await activeConnection.close();
    }
  }
};