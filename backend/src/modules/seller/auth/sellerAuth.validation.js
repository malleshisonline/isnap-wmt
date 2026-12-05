import { z } from 'zod';

export const sellerLoginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().optional(),
    phone: z.string().trim().min(6).optional(),
    mobile: z.string().trim().min(6).optional(),
    identifier: z.string().trim().min(1).optional(),
    password: z.string().min(1, 'Password is required'),
  })
  .superRefine((value, ctx) => {
    if (!value.email && !value.phone && !value.mobile && !value.identifier) {
      ctx.addIssue({
        code: 'custom',
        path: ['identifier'],
        message: 'Email or mobile number is required',
      });
    }
  });

export const sellerForgotPasswordSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().optional(),
    phone: z.string().trim().min(6).optional(),
    mobile: z.string().trim().min(6).optional(),
    identifier: z.string().trim().min(1).optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.email && !value.phone && !value.mobile && !value.identifier) {
      ctx.addIssue({
        code: 'custom',
        path: ['identifier'],
        message: 'Email or mobile number is required',
      });
    }
  });

export const sellerResetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, 'Reset token is required'),
    password: z.string().min(8, 'Password must be at least 8 characters').optional(),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').optional(),
    confirmPassword: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.password && !value.newPassword) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'New password is required',
      });
      return;
    }

    const password = value.password ?? value.newPassword;
    if (value.confirmPassword !== undefined && value.confirmPassword !== password) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmPassword'],
        message: 'Passwords do not match',
      });
    }
  });