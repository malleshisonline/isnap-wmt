import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const signToken = (user) =>
  jwt.sign({ role: user.role }, env.jwt.secret, {
    subject: user.id,
    expiresIn: env.jwt.expiresIn,
  });

export const signPasswordResetToken = (sellerId, passwordHash) =>
  jwt.sign(
    { role: 'SELLER', purpose: 'PASSWORD_RESET', passwordHash },
    env.jwt.secret,
    { subject: sellerId, expiresIn: '30m' },
  );

export const verifyToken = (token) => jwt.verify(token, env.jwt.secret);