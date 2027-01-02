const redactSensitiveDetails = (value) => String(value)
    .replace(/\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis|rediss|amqps?|memcached):\/\/[^\s"'`]+/gi, "[REDACTED CONNECTION STRING]")
    .replace(/\b[\w.+-]+@[\w.-]+\.[a-z]+\b/gi, "[REDACTED EMAIL]")
    .replace(/\b[a-f0-9]{24}\b/gi, "[REDACTED ID]")
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/gi, "[REDACTED PRIVATE KEY]")
    .replace(/\b(?:Bearer|Basic)\s+[^\s,;]+/gi, "[REDACTED AUTHORIZATION]")
    .replace(/("(?:password|passwd|pwd|token|secret|authorization|email|phone|name)"\s*:\s*)"(?:[^"\\]|\\.)*"/gi, '$1"[REDACTED]"')
    .replace(/\b(password|passwd|pwd|token|secret|authorization)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]")
    .replace(/\beyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b/g, "[REDACTED JWT]");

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
        if (process.env.NODE_ENV === "development") {
            console.error("Internal Server Error:", {
                name: redactSensitiveDetails(err.name || "Error"),
                message: redactSensitiveDetails(err.message || "Request failed"),
                code: redactSensitiveDetails(err.code ?? ""),
                stack: redactSensitiveDetails(err.stack || "")
            });
        }
        message = "Internal Server Error";
    }

    return res.status(statusCode).json({
        success: false,
        message: message
    });
};

export { redactSensitiveDetails };
export default errorHandler;
