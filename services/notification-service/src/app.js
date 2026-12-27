import express from "express";
import { isDatabaseReady } from "./config/db.js";
import notificationRoutes from "./routes/notification.routes.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";

const app = express();

app.disable("x-powered-by");
app.use(express.json());

app.get("/health", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Notification Service is running",
    data: null
  });
});

app.get("/ready", (req, res) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({
      success: false,
      message: "Notification Service is not ready",
      error: {
        code: "DATABASE_UNAVAILABLE"
      }
    });
  }

  if (app.locals.isConsumerReady?.() !== true) {
    return res.status(503).json({
      success: false,
      message: "Notification Service is not ready",
      error: {
        code: "RABBITMQ_UNAVAILABLE"
      }
    });
  }

  return res.status(200).json({
    success: true,
    message: "Notification Service is ready",
    data: null
  });
});

app.use(notificationRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;