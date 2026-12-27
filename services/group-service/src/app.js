import express from "express";
import errorHandler from "./middleware/error.js";
import notFound from "./middleware/notFound.js";
import groupRouter from "./routes/grouprouter.js";

const app = express();

app.disable("x-powered-by");

app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (req, res) => {

    return res.status(200).json("OK");
});

app.use("/api/groups", groupRouter);

app.use(notFound);

app.use(errorHandler);


export default app;