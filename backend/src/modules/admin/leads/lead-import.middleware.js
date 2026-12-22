import path from "node:path";
import multer from "multer";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const allowedExtensions = new Set([".csv", ".xlsx"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!allowedExtensions.has(extension)) {
      const error = new Error("Only CSV and XLSX files are supported");
      error.statusCode = 400;
      console.log("File filter error:", error); // Debugging line
      return callback(error);
    }
    callback(null, true);
  },
}).single("file");

export const uploadLeadImport = (req, res, next) => {
  upload(req, res, (error) => {
    if (!error) return next();
    console.log("Multer error: 25", error); // Debugging line
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        error.statusCode = 413;
        error.message = "Import file must be 5 MB or smaller";
      } else {
        error.statusCode = 400;
        console.log("Multer error:", error); // Debugging line
        error.message = "Error uploading file";
      }
    }
    next(error);
  });
};
