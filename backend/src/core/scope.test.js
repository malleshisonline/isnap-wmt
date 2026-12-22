import { describe, expect, it } from 'vitest';
import { scopeFor } from './scope.js';

const employee = { id: 'u1', role: 'EMPLOYEE', employeeId: 'e1', departmentId: 'd1' };
const fields = { ownerField: 'assigneeId', departmentField: 'departmentId' };
const NOTHING = { id: { in: [] } };

describe('scopeFor', () => {
  it('returns no limit for ALL', () => {
    expect(scopeFor(employee, 'ALL', fields)).toEqual({});
  });

  it('returns no limit for admins whatever the scope', () => {
    expect(scopeFor({ id: 'a', role: 'ADMIN' }, 'OWN', fields)).toEqual({});
  });

  it('limits DEPARTMENT to the user department', () => {
    expect(scopeFor(employee, 'DEPARTMENT', fields)).toEqual({ departmentId: 'd1' });
  });

  it('limits OWN to the employee id', () => {
    expect(scopeFor(employee, 'OWN', fields)).toEqual({ assigneeId: 'e1' });
  });

  it('limits OWN to the user id when ownerIsUser is set', () => {
    expect(scopeFor(employee, 'OWN', { ownerField: 'createdById', ownerIsUser: true })).toEqual({
      createdById: 'u1',
    });
  });

  it('matches nothing when the user has no department or employee record', () => {
    const seller = { id: 's1', role: 'SELLER', employeeId: null, departmentId: null };
    expect(scopeFor(seller, 'DEPARTMENT', fields)).toEqual(NOTHING);
    expect(scopeFor(seller, 'OWN', fields)).toEqual(NOTHING);
  });

  it('matches nothing for a missing or unknown scope', () => {
    expect(scopeFor(employee, undefined, fields)).toEqual(NOTHING);
    expect(scopeFor(employee, 'EVERYTHING', fields)).toEqual(NOTHING);
  });

  it('builds a nested where for dotted field paths', () => {
    const nested = {
      ownerField: 'sellerProfile.managerId',
      departmentField: 'sellerProfile.lead.departmentId',
    };
    expect(scopeFor(employee, 'OWN', nested)).toEqual({ sellerProfile: { managerId: 'e1' } });
    expect(scopeFor(employee, 'DEPARTMENT', nested)).toEqual({
      sellerProfile: { lead: { departmentId: 'd1' } },
    });
  });

  it('matches nothing when the needed field is not configured', () => {
    expect(scopeFor(employee, 'DEPARTMENT', { ownerField: 'assigneeId' })).toEqual(NOTHING);
  });
});
