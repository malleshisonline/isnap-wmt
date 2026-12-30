// A department counts as Sales when its name starts with this, ignoring case.
export const SALES_DEPARTMENT = (process.env.SALES_DEPARTMENT_NAME || "SALES").trim();
