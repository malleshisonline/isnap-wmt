import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const signToken = (user) =>
  jwt.sign({ role: user.role }, env.jwt.secret, {
    subject: user.id,
    expiresIn: env.jwt.expiresIn,
  });

export const verifyToken = (token) => jwt.verify(token, env.jwt.secret);