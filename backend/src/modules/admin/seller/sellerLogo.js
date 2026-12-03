import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { readFile, unlink } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import ApiError from "../../../utils/ApiError.js";

export const sellerLogoDirectory = fileURLToPath(
  new URL("../../../../uploads/sellers/", import.meta.url),
);

mkdirSync(sellerLogoDirectory, { recursive: true });

const extensionByMimeType = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, sellerLogoDirectory),
  filename: (_req, file, callback) =>
    callback(null, `${randomUUID()}${extensionByMimeType[file.mimetype]}`),
});

const multerUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!extensionByMimeType[file.mimetype]) {
      callback(new ApiError(400, "Logo must be a JPEG, PNG, or WebP image"));
      return;
    }

    callback(null, true);
  },
}).single("businessLogo");

export const uploadSellerLogo = (req, res, next) => {
  multerUpload(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      next(new ApiError(status, error.message));
      return;
    }

    next(error);
  });
};

export const verifySellerLogo = async (req, res, next) => {
  if (!req.file) return next();

  const logoUrl = getSellerLogoUrl(req.file.filename);
  try {
    const contents = await readFile(req.file.path);
    const signatureIsValid =
      (req.file.mimetype === "image/png" &&
        contents
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
      (req.file.mimetype === "image/jpeg" &&
        contents[0] === 255 &&
        contents[1] === 216 &&
        contents[2] === 255) ||
      (req.file.mimetype === "image/webp" &&
        contents.toString("ascii", 0, 4) === "RIFF" &&
        contents.toString("ascii", 8, 12) === "WEBP");

    if (!signatureIsValid) {
      await removeSellerLogo(logoUrl);
      throw new ApiError(400, "Uploaded file is not a valid logo image");
    }
  } catch (error) {
    if (!(error instanceof ApiError)) {
      try {
        await removeSellerLogo(logoUrl);
      } catch (cleanupError) {
        console.error(
          "Could not remove invalid seller logo upload:",
          cleanupError,
        );
      }
    }
    throw error;
  }

  next();
};

export const getSellerLogoUrl = (filename) => `/uploads/sellers/${filename}`;

export const removeSellerLogo = async (logoUrl) => {
  const prefix = "/uploads/sellers/";
  if (!logoUrl?.startsWith(prefix)) return;

  const filename = logoUrl.slice(prefix.length);
  if (
    basename(filename) !== filename ||
    !/^[\da-f-]+\.(?:jpg|png|webp)$/i.test(filename)
  ) {
    return;
  }

  try {
    await unlink(join(sellerLogoDirectory, filename));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
};
