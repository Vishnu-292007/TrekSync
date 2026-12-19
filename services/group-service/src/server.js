import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.js";

const PORT = Number(process.env.PORT || 3002);

const startServer = async () => {

    try {
        if (
            !Number.isInteger(PORT) ||
            PORT < 1 ||
            PORT > 65535
        ) {
            throw new Error("Invalid server port");
        }

        await connectDB();

        const server = app.listen(PORT, () => {

            console.log(
                "Group Service is running on PORT",
                PORT
            );
        });

        server.on("error", (error) => {

            console.error(
                "Server error:",
                error.code || error.name
            );

            process.exit(1);
        });

    }
    catch (error) {

        console.error(
            "Error starting Group Service:",
            error.name
        );

        process.exit(1);
    }
};

startServer();