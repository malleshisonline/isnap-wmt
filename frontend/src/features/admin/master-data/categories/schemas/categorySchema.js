import { z } from "zod";

export const CATEGORY_STATUSES = [
  { value: "ACTIVE", label: "Active", className: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300" },
  { value: "INACTIVE", label: "Inactive", className: "bg-orange-100 text-orange-600 dark:bg-orange-900/40 dark:text-orange-300" },
];

export const CSV_MAX_MB = 5;

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Enter the category name.").max(100, "Use 100 characters or fewer."),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export const emptyCategory = { name: "", status: "ACTIVE" };

export const toFormValues = (c) => ({ name: c.name ?? "", status: c.status ?? "ACTIVE" });

export const toPayload = (v) => ({ name: v.name.trim(), status: v.status });

// The upload endpoint returns { success, message, data: { url, publicId, ... } }.
// Include the URL and ID so the backend can persist and manage the Cloudinary file.
export const withCsv = (payload, upload) =>
  upload
    ? { ...payload, csvUrl: upload.data.url, csvPublicId: upload.data.publicId }
    : payload;