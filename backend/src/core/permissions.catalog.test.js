import { describe, expect, it } from 'vitest';
import { DEFAULT_GRANTS, SYSTEM_PERMISSIONS } from './permissions.catalog.js';

// The sidebar (frontend/src/config/navigation.js) shows these menus to each account type today.
// Default roles must keep them, so users without a custom role see no change.
const MENU_PERMISSIONS = {
  EMPLOYEE: ['leads.view', 'tasks.view'],
  MANAGER: ['tasks.view', 'billing.view', 'catalog.view'],
  SELLER: ['catalog.view', 'tasks.view'],
};

describe('default roles', () => {
  it.each(Object.entries(MENU_PERMISSIONS))('%s keeps its current menus', (type, keys) => {
    expect(Object.keys(DEFAULT_GRANTS[type])).toEqual(expect.arrayContaining(keys));
  });

  it('only grants permissions that exist', () => {
    const known = new Set(SYSTEM_PERMISSIONS.map((p) => p.key));
    for (const grants of Object.values(DEFAULT_GRANTS)) {
      for (const key of Object.keys(grants)) expect(known).toContain(key);
    }
  });
});
