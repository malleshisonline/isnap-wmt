// Checks that an uploaded product file really is a CSV or an Excel file.
// The columns are not checked yet: there is no fixed list of product columns.
import path from "node:path";
import { Readable } from "node:stream";
import csvParser from "csv-parser";
import ApiError from "../../../utils/ApiError.js";

const isBlank = (cells) => cells.every((cell) => !cell.trim());

const readRows = (buffer) =>
  new Promise((resolve, reject) => {
    const rows = [];
    Readable.from([buffer])
      .pipe(csvParser({ headers: false }))
      .on("data", (row) => rows.push(Object.values(row)))
      .on("error", reject)
      .on("end", () => resolve(rows));
  });

async function checkCsv(buffer) {
  // Text never contains this byte. It means another file type renamed to .csv, or a UTF-16 export.
  if (buffer.includes(0)) throw new ApiError(400, "This is not a valid CSV file. Save it as CSV (UTF-8) and try again");
  const [header, ...rows] = (await readRows(buffer)).filter((cells) => !isBlank(cells));
  if (!header) throw new ApiError(400, "This CSV file is empty");
  if (header.length < 2) throw new ApiError(400, "This is not a valid CSV file. The columns must be separated by commas");
  if (!rows.length) throw new ApiError(400, "This CSV file has column names but no products");
  if (rows.some((cells) => cells.length !== header.length)) {
    throw new ApiError(400, "This CSV file is not valid. Some rows have more or fewer columns than the first row");
  }
}

// An .xlsx file is a zip with these parts. It is not unpacked here, so a small file
// that expands to gigabytes can't take the server down.
function checkExcel(buffer) {
  const isZip = buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
  if (!isZip || !buffer.includes("[Content_Types].xml") || !buffer.includes("xl/workbook.xml")) {
    throw new ApiError(400, "This is not a valid Excel (.xlsx) file");
  }
}

export async function checkProductFile(file) {
  if (!file) throw new ApiError(400, "Choose a file to upload");
  if (path.extname(file.originalname).toLowerCase() === ".xlsx") checkExcel(file.buffer);
  else await checkCsv(file.buffer);
}
