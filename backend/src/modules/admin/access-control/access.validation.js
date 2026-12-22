import { z } from 'zod';

const idSchema = z.string().trim().min(1, 'Invalid id');
const scopeSchema = z.enum(['OWN', 'DEPARTMENT', 'ALL'], {
  message: 'Scope must be OWN, DEPARTMENT or ALL',
});
const slugSchema = (field) =>
  z
    .string({ message: `${field} is required` })
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9-]{1,39}$/, `${field} must be 2-40 lowercase letters, numbers or dashes`);

const descriptionSchema = z
  .string()
  .trim()
  .max(300, 'Description must be at most 300 characters')
  .nullable()
  .optional();

const grantsSchema = z
  .array(z.object({ key: z.string().trim().min(1, 'Permission key is required'), scope: scopeSchema }))
  .max(500, 'Too many permissions')
  .refine((list) => new Set(list.map((p) => p.key)).size === list.length, {
    message: 'Each permission can be listed only once',
  });

export const idParamSchema = z.object({ id: idSchema });

export const listRolesQuerySchema = z.object({
  accountType: z.enum(['ADMIN', 'MANAGER', 'EMPLOYEE', 'SELLER']).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export const createRoleSchema = z.object({
  name: z
    .string({ message: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(60, 'Name must be at most 60 characters'),
  description: descriptionSchema,
  accountType: z.enum(['MANAGER', 'EMPLOYEE', 'SELLER'], {
    message: 'Account type must be MANAGER, EMPLOYEE or SELLER',
  }),
  permissions: grantsSchema.default([]),
});

export const updateRoleSchema = z
  .object({
    name: createRoleSchema.shape.name.optional(),
    description: descriptionSchema,
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'Nothing to update',
  });

export const replaceGrantsSchema = z.object({ permissions: grantsSchema });

export const createPermissionSchema = z.object({
  module: slugSchema('Module'),
  action: slugSchema('Action'),
  label: z
    .string({ message: 'Label is required' })
    .trim()
    .min(2, 'Label must be at least 2 characters')
    .max(100, 'Label must be at most 100 characters'),
  description: descriptionSchema,
});

export const updatePermissionSchema = z
  .object({
    label: createPermissionSchema.shape.label.optional(),
    description: descriptionSchema,
  })
  .refine((d) => d.label !== undefined || d.description !== undefined, {
    message: 'Nothing to update',
  });

export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  accountType: z.enum(['MANAGER', 'EMPLOYEE', 'SELLER']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const assignRoleSchema = z.object({
  appRoleId: idSchema.nullable(),
});

export const departmentModulesSchema = z.object({
  modules: z
    .array(z.object({ module: z.string().trim().min(1), enabled: z.boolean() }))
    .min(1, 'Send at least one module')
    .max(100, 'Too many modules'),
});
