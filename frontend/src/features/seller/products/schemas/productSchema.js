import { z } from "zod";

export const ACCEPT = ".csv,.xlsx";
export const NOTE_MAX = 500;
const MAX_MB = 10;

export const fileProblem = (file) => {
  if (!/\.(csv|xlsx)$/i.test(file.name)) return "Choose a CSV or Excel (.xlsx) file.";
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_MB * 1024 * 1024) return `The file must be ${MAX_MB} MB or smaller.`;
  return "";
};

// Same rule as the API: a folder or file on Google Drive or Google Docs
const isDriveLink = (value) => {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    ["drive.google.com", "docs.google.com"].includes(url.host) &&
    !url.username &&
    !url.password &&
    (/\/(folders|d)\/[\w-]{10,}(\/|$)/.test(url.pathname) || /^[\w-]{10,}$/.test(url.searchParams.get("id") ?? ""))
  );
};

export const productLinkSchema = z.object({
  url: z.string().trim().min(1, "Paste your Google Drive link.").max(2000, "This link is too long.")
    .refine((value) => !value || isDriveLink(value), "Enter a valid Google Drive link to a folder or file."),
  note: z.string().trim().max(NOTE_MAX, `Keep the note under ${NOTE_MAX} characters.`),
});

export const fileSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export const sentOn = (value) =>
  new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
