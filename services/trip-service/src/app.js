import express from "express";
import tripRoutes from "./routes/trip.routes.js";
import expenseRoutes from "./routes/expense.routes.js";
import settlementRoutes from "./routes/settlement.routes.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";

const app = express();

app.use(express.json());

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Trip service is running",
        data: null
    });
});

app.use("/api/v1", tripRoutes);
app.use("/api/v1", expenseRoutes);
app.use("/api/v1", settlementRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
