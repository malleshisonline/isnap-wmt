export const emptyToUndefined = (v) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;