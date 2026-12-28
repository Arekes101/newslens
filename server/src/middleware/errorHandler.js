/** An error whose message can be shown to the reader. */
export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

/**
 * Centralized Express Error Handling Middleware.
 * Captures all uncaught errors across API routes and returns standardized JSON responses.
 */
export const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || (err.name === "ValidationError" ? 400 : 500);
  // Details of unexpected errors stay in the log.
  const message = statusCode < 500 || err instanceof HttpError ? err.message : "Something went wrong. Try again later.";

  if (statusCode >= 500) console.error(`${req.method} ${req.originalUrl}:`, err);

  res.status(statusCode).json({
    success: false,
    message,
  });
};
