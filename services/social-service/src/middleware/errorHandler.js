
export default function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const statusCode =
    Number.isInteger(err.statusCode) &&
      err.statusCode >= 400 &&
      err.statusCode < 600
      ? err.statusCode
      : 500;

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON body",
      error: {
        code: "INVALID_JSON"
      }
    });
  }

  if (statusCode >= 500) {
    const serverErrors = {
      500: {
        message: "Internal server error",
        code: "INTERNAL_SERVER_ERROR"
      },
      502: {
        message: "Invalid upstream response",
        code: "BAD_GATEWAY"
      },
      503: {
        message: "Service temporarily unavailable",
        code: "SERVICE_UNAVAILABLE"
      }
    };

    const serverError = serverErrors[statusCode] || serverErrors[500];

    return res.status(
      serverErrors[statusCode] ? statusCode : 500
    ).json({
      success: false,
      message: serverError.message,
      error: {
        code: serverError.code
      }
    });
  }

  return res.status(statusCode).json({
    success: false,
    message: err.publicMessage || "Invalid request",
    error: {
      code: err.publicCode || "INVALID_REQUEST"
    }
  });
}
