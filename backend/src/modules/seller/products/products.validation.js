import { z } from "zod";

const HOSTS = ["drive.google.com", "docs.google.com"];
// A folder or file: /drive/folders/<id>, /drive/u/0/folders/<id>, /file/d/<id>, /spreadsheets/d/<id>
const PATH_WITH_ID = /\/(folders|d)\/[\w-]{10,}(\/|$)/;

// Compares the real host, so https://drive.google.com.example.com is refused
const isDriveLink = (value) => {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    HOSTS.includes(url.host) &&
    !url.username &&
    !url.password &&
    (PATH_WITH_ID.test(url.pathname) || /^[\w-]{10,}$/.test(url.searchParams.get("id") ?? ""))
  );
};

const note = z.preprocess(
  (value) => (typeof value === "string" && !value.trim() ? null : value),
  z.string().trim().max(500, "Keep the note under 500 characters").nullable().optional(),
);

export const productLinkSchema = z
  .object({
    url: z
      .string("Paste a Google Drive link")
      .trim()
      .max(2000, "This link is too long")
      .refine(isDriveLink, "Enter a valid Google Drive link to a folder or file"),
    note,
  })
  .strict();

export const productFileSchema = z.object({ note }).strict();
