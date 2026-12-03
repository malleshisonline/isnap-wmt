import ApiError from '../utils/ApiError.js';

export const authorizeRole = (...allowedRoles) => (req, res, next) => {
  if (!req.user) throw new ApiError(401, 'Authentication required');

  if (!allowedRoles.includes(req.user.role)) {
    throw new ApiError(403, 'You do not have permission to access this resource');
  }
  next();
};