import multer from "multer";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1 * 1024 * 1024 }, // 1 MB, the logo is stored in the DB
  fileFilter: (req, file, cb) =>
    ["image/png", "image/jpeg", "image/webp"].includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error("Only PNG, JPG or WEBP images are allowed")),
}).single("businessLogo");

// Wrapper so multer errors return a clean 400 instead of a 500
export const uploadLogo = (req, res, next) =>
  upload(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        message:
          err.code === "LIMIT_FILE_SIZE"
            ? "Logo must be 1 MB or smaller."
            : err.message,
      });
    }
    next();
  });
