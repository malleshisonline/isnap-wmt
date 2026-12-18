import { env } from "../config/env.js";

export const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message;

  // Prisma: unique constraint failed (e.g. duplicate email)
  if (err.code === "P2002") {
    statusCode = 409;
    message = "A record with this value already exists";
  }

  // Prisma: record not found
  if (err.code === "P2025") {
    statusCode = 404;
    message = "Record not found";
  }
  // Prisma: foreign key failed (e.g. departmentId does not exist)
  if (err.code === "P2003") {
    statusCode = 400;
    message = "Invalid reference: a related record does not exist";
  }

  if (statusCode >= 500) {
    console.error(err);
    if (env.nodeEnv === "production") message = "Internal server error";
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.details && { details: err.details }),
  });
};
