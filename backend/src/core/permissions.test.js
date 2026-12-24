import { describe, expect, it } from 'vitest';
import { computePermissions, pickRole, toModuleList } from './permissions.js';

const role = (id, extra) => ({
  id,
  name: id,
  accountType: 'EMPLOYEE',
  isSystem: false,
  status: 'ACTIVE',
  grants: [],
  ...extra,
});

describe('computePermissions', () => {
  const grants = [
    { key: 'leads.view', module: 'leads', scope: 'OWN' },
    { key: 'tasks.view', module: 'tasks', scope: 'DEPARTMENT' },
    { key: 'tasks.edit', module: 'tasks', scope: 'OWN' },
  ];

  it('returns every grant with its scope', () => {
    const result = computePermissions(grants, new Set());
    expect(Object.fromEntries(result)).toEqual({
      'leads.view': 'OWN',
      'tasks.view': 'DEPARTMENT',
      'tasks.edit': 'OWN',
    });
  });

  it('drops grants of modules disabled for the department', () => {
    const result = computePermissions(grants, new Set(['tasks']));
    expect([...result.keys()]).toEqual(['leads.view']);
  });

  it('keeps the widest scope when a key appears twice', () => {
    const result = computePermissions(
      [
        { key: 'leads.view', module: 'leads', scope: 'OWN' },
        { key: 'leads.view', module: 'leads', scope: 'ALL' },
      ],
      new Set(),
    );
    expect(result.get('leads.view')).toBe('ALL');
  });

  it('lists modules from permission keys', () => {
    expect(toModuleList(computePermissions(grants, new Set())).sort()).toEqual(['leads', 'tasks']);
  });
});

describe('pickRole', () => {
  const system = role('employee-system', { isSystem: true });
  const managerSystem = role('manager-system', { isSystem: true, accountType: 'MANAGER' });
  const bde = role('bde');
  const inactive = role('old', { status: 'INACTIVE' });
  const managerOnly = role('sales-manager', { accountType: 'MANAGER' });
  const roles = new Map([system, managerSystem, bde, inactive, managerOnly].map((r) => [r.id, r]));

  it('uses the assigned role', () => {
    expect(pickRole(roles, { role: 'EMPLOYEE', appRoleId: 'bde' }).id).toBe('bde');
  });

  it('falls back to the system role when no role is assigned', () => {
    expect(pickRole(roles, { role: 'EMPLOYEE', appRoleId: null }).id).toBe('employee-system');
    expect(pickRole(roles, { role: 'MANAGER', appRoleId: null }).id).toBe('manager-system');
  });

  it('falls back when the assigned role is inactive', () => {
    expect(pickRole(roles, { role: 'EMPLOYEE', appRoleId: 'old' }).id).toBe('employee-system');
  });

  it('falls back when the assigned role is for another account type', () => {
    expect(pickRole(roles, { role: 'EMPLOYEE', appRoleId: 'sales-manager' }).id).toBe(
      'employee-system',
    );
  });

  it('returns null when nothing matches', () => {
    expect(pickRole(roles, { role: 'SELLER', appRoleId: null })).toBeNull();
  });
});
