import express from "express";
import { isDatabaseReady } from "./config/db.js";
import errorHandler from "./middleware/errorHandler.js";
import notFound from "./middleware/notFound.js";
import messageRoutes from "./routes/message.routes.js";
import mediaRoutes from "./routes/media.routes.js";

const app = express();

app.disable("x-powered-by");
app.use(express.json());

app.get("/health", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Social Service is running",
    data: null
  });
});

app.get("/ready", (req, res) => {
  if (!isDatabaseReady()) {
    return res.status(503).json({
      success: false,
      message: "Social Service is not ready",
      error: {
        code: "DATABASE_UNAVAILABLE"
      }
    });
  }

  return res.status(200).json({
    success: true,
    message: "Social Service is ready",
    data: null
  });
});

app.use(messageRoutes);
app.use(mediaRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
