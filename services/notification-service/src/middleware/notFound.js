export default function notFound(req, res, next) {
  const error = new Error(`Route not found: ${req.originalUrl}`);

  error.statusCode = 404;
  error.publicCode = "ROUTE_NOT_FOUND";

  return next(error);
}