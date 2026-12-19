const errorHandler = (err, req, res, next) => {

    if (res.headersSent) {
        return next(err);
    }

    let statusCode =
        Number.isInteger(err.statusCode) &&
        err.statusCode >= 400 &&
        err.statusCode < 600
            ? err.statusCode
            : 500;

    let message = err.message || "Request failed";

    // Handle Mongoose validation errors
    if (err.name === "ValidationError") {
        statusCode = 400;
        message = "Validation failed";
    }

    // Handle invalid MongoDB field values
    else if (err.name === "CastError") {
        statusCode = 400;
        message = "Invalid data format";
    }

    // Handle duplicate database records
    else if (err.code === 11000) {
        statusCode = 409;
        message = "Duplicate record already exists";
    }

    // Handle malformed JSON requests
    else if (err.type === "entity.parse.failed") {
        statusCode = 400;
        message = "Invalid JSON format";
    }

    // Handle oversized request bodies
    else if (err.type === "entity.too.large") {
        statusCode = 413;
        message = "Request body is too large";
    }

    // Prevent exposure of internal server details
    if (statusCode >= 500) {
        console.error("Internal Server Error:", err.name);
        message = "Internal Server Error";
    }

    return res.status(statusCode).json({
        success: false,
        message: message
    });
};

export default errorHandler;