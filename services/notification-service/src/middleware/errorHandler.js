export default function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;

  return res.status(statusCode).json({
    success: false,
    message: statusCode === 500
      ? "Internal Server Error"
      : err.message,
    error: {
      code: err.publicCode || "INTERNAL_SERVER_ERROR"
    }
  });
}