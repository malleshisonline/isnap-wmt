import { Router } from 'express';
import requireAuth from '../../../middlewares/requireAuth.js';
import requireRole from '../../../middlewares/requireRole.js';
import { validate } from '../../../middlewares/validate.middleware.js';
import * as c from './access.controller.js';
import {
  assignRoleSchema,
  createPermissionSchema,
  createRoleSchema,
  departmentModulesSchema,
  idParamSchema,
  listRolesQuerySchema,
  listUsersQuerySchema,
  replaceGrantsSchema,
  updatePermissionSchema,
  updateRoleSchema,
} from './access.validation.js';

const params = validate(idParamSchema, 'params');

const guarded = () => {
  const router = Router();
  router.use(requireAuth, requireRole('ADMIN'));
  return router;
};

export const rolesRouter = guarded();
rolesRouter.get('/', validate(listRolesQuerySchema, 'query'), c.listRoles);
rolesRouter.post('/', validate(createRoleSchema), c.createRole);
rolesRouter.get('/:id', params, c.getRole);
rolesRouter.patch('/:id', params, validate(updateRoleSchema), c.updateRole);
rolesRouter.put('/:id/permissions', params, validate(replaceGrantsSchema), c.replaceRolePermissions);
rolesRouter.delete('/:id', params, c.deleteRole);

export const permissionsRouter = guarded();
permissionsRouter.get('/', c.listPermissions);
permissionsRouter.get('/modules', c.listModules);
permissionsRouter.post('/', validate(createPermissionSchema), c.createPermission);
permissionsRouter.patch('/:id', params, validate(updatePermissionSchema), c.updatePermission);
permissionsRouter.delete('/:id', params, c.deletePermission);

export const accessRouter = guarded();
accessRouter.get('/users', validate(listUsersQuerySchema, 'query'), c.listUsers);
accessRouter.put('/users/:id/role', params, validate(assignRoleSchema), c.assignUserRole);
accessRouter.get('/users/:id/effective-permissions', params, c.getUserEffectivePermissions);
accessRouter.get('/departments/:id/modules', params, c.getDepartmentModules);
accessRouter.put('/departments/:id/modules', params, validate(departmentModulesSchema), c.setDepartmentModules);
