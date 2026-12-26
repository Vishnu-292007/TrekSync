import dotenv from "dotenv";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

import app from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";

dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
  quiet: true
});

try {
  const port = Number(process.env.PORT || 5006);

  await connectDB();

  const server = app.listen(port);
  await once(server, "listening");

  console.log(
    `Notification Service is running on port ${server.address().port}`
  );

  const shutdown = () => {
    process.off("SIGINT", shutdown);
    process.off("SIGTERM", shutdown);

    server.close(async () => {
      try {
        await disconnectDB();
        console.log("Notification Service shut down successfully");
      } catch (error) {
        console.error("Shutdown failed:", error.message);
        process.exitCode = 1;
      }
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

} catch (error) {
  console.error("Server startup failed:", error.message);
  process.exitCode = 1;

  await disconnectDB();
}