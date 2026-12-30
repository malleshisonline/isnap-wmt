// System permissions. Add a key here when code starts checking it, then run the seed.

export const SYSTEM_PERMISSIONS = [
  { module: 'dashboard', action: 'view', label: 'View dashboard' },

  { module: 'leads', action: 'view', label: 'View leads' },
  { module: 'leads', action: 'create', label: 'Create leads' },
  { module: 'leads', action: 'edit', label: 'Edit leads' },
  { module: 'leads', action: 'delete', label: 'Delete leads' },
  { module: 'leads', action: 'assign', label: 'Assign leads' },
  { module: 'leads', action: 'export', label: 'Export leads' },

  { module: 'sellers', action: 'view', label: 'View sellers' },
  { module: 'sellers', action: 'create', label: 'Create sellers' },
  { module: 'sellers', action: 'edit', label: 'Edit sellers' },
  { module: 'sellers', action: 'delete', label: 'Deactivate sellers' },
  { module: 'sellers', action: 'export', label: 'Export sellers' },

  { module: 'teams', action: 'view', label: 'View team members' },
  { module: 'teams', action: 'create', label: 'Create team members' },
  { module: 'teams', action: 'edit', label: 'Edit team members' },
  { module: 'teams', action: 'delete', label: 'Deactivate team members' },

  { module: 'master-data', action: 'view', label: 'View master data' },
  { module: 'master-data', action: 'create', label: 'Create master data' },
  { module: 'master-data', action: 'edit', label: 'Edit master data' },
  { module: 'master-data', action: 'delete', label: 'Delete master data' },

  { module: 'task-templates', action: 'view', label: 'View task templates' },
  { module: 'task-templates', action: 'edit', label: 'Create and edit task templates' },

  { module: 'tasks', action: 'view', label: 'View tasks' },
  { module: 'tasks', action: 'create', label: 'Create tasks' },
  { module: 'tasks', action: 'edit', label: 'Work on tasks' },
  { module: 'tasks', action: 'assign', label: 'Assign tasks' },
  { module: 'tasks', action: 'approve', label: 'Decide task rejections' },

  { module: 'catalog', action: 'view', label: 'View products' },
  { module: 'catalog', action: 'create', label: 'Upload products' },

  { module: 'billing', action: 'view', label: 'View invoices' },
  { module: 'billing', action: 'create', label: 'Create invoices' },
  { module: 'billing', action: 'edit', label: 'Send invoices and record payments' },
  { module: 'billing', action: 'export', label: 'Export invoices' },

  { module: 'audit', action: 'view', label: 'View audit log' },
].map((p) => ({ ...p, key: `${p.module}.${p.action}` }));

export const SYSTEM_ROLES = [
  { name: 'Admin', accountType: 'ADMIN', description: 'Full access to everything' },
  { name: 'Manager', accountType: 'MANAGER', description: 'Default role for managers' },
  { name: 'Employee', accountType: 'EMPLOYEE', description: 'Default role for team members' },
  { name: 'Seller', accountType: 'SELLER', description: 'Default role for sellers' },
];

// Grants given to the system roles the first time they are seeded. Admin needs none.
export const DEFAULT_GRANTS = {
  MANAGER: {
    'dashboard.view': 'DEPARTMENT',
    'leads.view': 'DEPARTMENT',
    'leads.create': 'DEPARTMENT',
    'leads.edit': 'DEPARTMENT',
    'leads.assign': 'DEPARTMENT',
    'sellers.view': 'DEPARTMENT',
    'sellers.create': 'DEPARTMENT',
    'teams.view': 'DEPARTMENT',
    'task-templates.view': 'DEPARTMENT',
    'task-templates.edit': 'DEPARTMENT',
    'tasks.view': 'DEPARTMENT',
    'tasks.create': 'DEPARTMENT',
    'tasks.edit': 'DEPARTMENT',
    'tasks.assign': 'DEPARTMENT',
    'tasks.approve': 'DEPARTMENT',
    'catalog.view': 'DEPARTMENT',
    'billing.view': 'DEPARTMENT',
  },
  EMPLOYEE: {
    'dashboard.view': 'OWN',
    'leads.view': 'OWN',
    'leads.create': 'OWN',
    'leads.edit': 'OWN',
    'sellers.view': 'OWN',
    'tasks.view': 'OWN',
    'tasks.edit': 'OWN',
    'catalog.view': 'OWN',
    'catalog.create': 'OWN',
  },
  SELLER: {
    'dashboard.view': 'OWN',
    'tasks.view': 'OWN',
    'catalog.view': 'OWN',
    'catalog.create': 'OWN',
    'billing.view': 'OWN',
  },
};
