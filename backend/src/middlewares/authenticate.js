import { prisma } from '../config/db.js';
import { verifyToken } from '../utils/jwt.js';
import ApiError from '../utils/ApiError.js';
import { ROLES } from '../rbac/roles.js';

export const authenticate = async (req, res, next) => {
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

  if (
    !payload ||
    typeof payload !== 'object' ||
    payload.role !== ROLES.ADMIN ||
    typeof payload.sub !== 'string'
  ) {
    throw new ApiError(401, 'Invalid or expired token');
  }

  const admin = await prisma.admin.findUnique({
    where: { id: payload.sub },
    select: { id: true, name: true, email: true, status: true },
  });

  if (!admin || admin.status !== 'ACTIVE') {
    throw new ApiError(401, 'Account not found or deactivated');
  }

  req.user = { ...admin, role: ROLES.ADMIN };
  next();
};