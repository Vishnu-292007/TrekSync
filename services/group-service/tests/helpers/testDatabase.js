import mongoose from "mongoose";

const allowedDatabases = [
    "treksync_group_api_test",
    "treksync_http_rs_test",
    "treksync_rollback_test",
    "treksync_joinrequest_rollback_test",
    "treksync_cancellation_test"
];

export async function connectTestDatabase(databaseName) {

    if (!allowedDatabases.includes(databaseName)) {
        throw new Error("Invalid test database name");
    }

    const uri =
        process.env.TEST_MONGO_URI ||
        "mongodb://127.0.0.1:27018/?replicaSet=rs0&directConnection=true";

    const parsedUri = new URL(uri);

    if (
        parsedUri.protocol !== "mongodb:" ||
        !["localhost", "127.0.0.1"].includes(parsedUri.hostname) ||
        parsedUri.port === "" ||
        parsedUri.port === "27017" ||
        !["", "/"].includes(parsedUri.pathname)
    ) {
        throw new Error(
            "Tests require a dedicated local MongoDB instance"
        );
    }

    await mongoose.connect(uri, {
        dbName: databaseName,
        serverSelectionTimeoutMS: 10000
    });
}