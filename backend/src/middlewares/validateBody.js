import ApiError from '../utils/ApiError.js';

const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    throw new ApiError(400, "Validation failed", details);
  }

  req.body = result.data; // cleaned data (trimmed, lowercased, etc.)
  next();
};

export default validateBody