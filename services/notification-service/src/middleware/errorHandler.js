export default function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;

  const errorCode =
    err.publicCode ||
    (statusCode === 400
      ? "BAD_REQUEST"
      : statusCode === 401
        ? "UNAUTHORIZED"
        : statusCode === 403
          ? "FORBIDDEN"
          : statusCode === 404
            ? "NOT_FOUND"
            : statusCode === 409
              ? "CONFLICT"
              : "INTERNAL_SERVER_ERROR");

  return res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? "Internal Server Error" : err.message,
    error: {
      code: errorCode,
    },
  });
}
