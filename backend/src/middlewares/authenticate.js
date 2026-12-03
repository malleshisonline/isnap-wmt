import { prisma } from '../config/db.js';
import { verifyToken } from '../utils/jwt.js';
import ApiError from '../utils/ApiError.js';

export const authenticate = async (req, res, next) => {
  console.log("inside auth middleware")
  const [scheme, token] = (req.headers.authorization || '').split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'Authentication required');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new ApiError(401, 'Invalid or expired token');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });

  if (!user || !user.isActive) {
    throw new ApiError(401, 'Account not found or deactivated');
  }

  req.user = user;
  next();
};