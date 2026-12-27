import userRoutes from "./routes/user.routes.js";
import express from "express";
import helmet from "helmet";
import errorMiddleware from "./middleware/error.middleware.js";
const app = express();
app.use(express.json());
app.use(helmet());
app.use("/api/v1/users", userRoutes);

app.get("/", (req, res) => {
  res.send({
    success: true,
    message: "TrekSync User Service is running",
  });
});
app.use(errorMiddleware);
export default app;
