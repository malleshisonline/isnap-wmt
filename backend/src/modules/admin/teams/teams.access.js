// Access rules shared by the departments and employees services.
// `access` is { user, scope } from requirePermission (see core/permissions.js).

const forbidden = (message) => Object.assign(new Error(message), { statusCode: 403 });

export const hasFullScope = ({ user, scope }) => user.role === 'ADMIN' || scope === 'ALL';

export const isAdmin = ({ user }) => user.role === 'ADMIN';

// Without ALL scope a user may only work inside their own department.
export const assertOwnDepartment = (departmentId, access, message = 'You can only manage your own department') => {
    if (hasFullScope(access)) return;
    if (!access.user.departmentId || departmentId !== access.user.departmentId) throw forbidden(message);
};

export const requireFullScope = (access, message) => {
    if (!hasFullScope(access)) throw forbidden(message);
};

// Designation decides the account type (Employee or Manager) and therefore what the
// person can see, and ID proofs are Admin-only (CLAUDE.md §6). Only Admin may set them.
const ADMIN_ONLY_EMPLOYEE_FIELDS = [
    'designation',
    'addressProofType',
    'addressProofPublicId',
    'addressProofFormat',
    'addressProofResourceType',
];

// currentDesignation: the value a non-admin may send unchanged ('Employee' when creating).
export const assertNoAdminOnlyFields = (data, access, { currentDesignation } = {}) => {
    if (isAdmin(access)) return;
    for (const field of ADMIN_ONLY_EMPLOYEE_FIELDS) {
        if (data[field] === undefined) continue;
        if (field === 'designation' && data.designation === currentDesignation) continue;
        throw forbidden(`Only an admin can change ${field === 'designation' ? 'the designation' : 'ID proofs'}`);
    }
};
