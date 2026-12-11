import { logger } from "../utils/logger.js";

export function notFoundHandler(req, _res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.path}`);
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, _req, res, _next) {
  const status = error.statusCode
    || error.status
    || (error.name === "ValidationError" || error.name === "CastError" ? 400 : 0)
    || (error.code === 11000 ? 409 : 500);
  if (status >= 500) logger.error("Request failed", { message: error.message, stack: error.stack });
  res.status(status).json({
    error: status >= 500 ? "Internal server error" : error.message,
  });
}
