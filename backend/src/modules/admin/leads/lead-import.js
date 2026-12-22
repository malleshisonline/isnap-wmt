import { Readable } from "node:stream";
import csvParser from "csv-parser";
import ExcelJS from "exceljs";
import { ApiError } from "../../../utils/ApiError.js";

const MAX_ROWS = 1000;
const REQUIRED_COLUMNS = ["customerName", "phone", "email"]
const ALLOWED_COLUMNS = new Set([
  ...REQUIRED_COLUMNS,
  "businessName",
  "businessType",
  "source",
  "referredBy",
  "details",
  "followUpAt",
]);

function normalizeHeader(value) {
  return String(value ?? "").replace(/^\uFEFF/, "").trim();
}

function validateHeaders(headers) {
  const normalized = headers.map(normalizeHeader);
  const duplicates = normalized.filter(
    (header, index) => header && normalized.indexOf(header) !== index,
  );
  const missing = REQUIRED_COLUMNS.filter((column) => !normalized.includes(column));
  const unknown = normalized.filter((header) => !ALLOWED_COLUMNS.has(header));

  if (duplicates.length || missing.length || unknown.length) {
    throw new ApiError(400, "Import file has invalid column headers", {
      ...(missing.length && { missing }),
      ...(unknown.length && { unknown }),
      ...(duplicates.length && { duplicates: [...new Set(duplicates)] }),
    });
  }

  return normalized;
}

function isBlankRow(data) {
  return Object.values(data).every((value) => String(value ?? "").trim() === "");
}

function appendRow(rows, rowNumber, headers, values) {
  const data = Object.fromEntries(
    headers.map((header, index) => [header, String(values[index] ?? "").trim()]),
  );
  if (isBlankRow(data)) return;
  if (rows.length >= MAX_ROWS) {
    throw new ApiError(413, `Import file cannot contain more than ${MAX_ROWS} data rows`);
  }
  rows.push({ rowNumber, data });
}

function parseCsv(buffer) {
  return new Promise((resolve, reject) => {
    const rows = [];
    let headers;
    let rowNumber = 1;
    const parser = csvParser({
      strict: true,
      mapHeaders: ({ header }) => normalizeHeader(header),
    });

    parser.on("headers", (receivedHeaders) => {
      try {
        headers = validateHeaders(receivedHeaders);
      } catch (error) {
        parser.destroy(error);
      }
    });
    parser.on("data", (data) => {
      try {
        rowNumber += 1;
        appendRow(
          rows,
          rowNumber,
          headers,
          headers.map((header) => data[header]),
        );
      } catch (error) {
        parser.destroy(error);
      }
    });
    parser.on("error", (error) => {
      reject(
        error instanceof ApiError
          ? error
          : new ApiError(400, "Could not parse CSV file; check its row structure"),
      );
    });
    parser.on("end", () => {
      if (!headers) return reject(new ApiError(400, "CSV file is empty or has no header row"));
      if (rows.length === 0) return reject(new ApiError(400, "CSV file contains no data rows"));
      resolve(rows);
    });

    Readable.from([buffer]).pipe(parser);
  });
}

function cellToString(value) {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    if ("text" in value) return String(value.text);
    if ("richText" in value) {
      return value.richText.map(({ text }) => text).join("");
    }
    if ("result" in value) return cellToString(value.result);
    return "";
  }
  return String(value);
}

async function parseXlsx(buffer) {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new ApiError(400, "Could not read XLSX file; make sure it is a valid workbook");
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new ApiError(400, "XLSX file must contain a worksheet");

  const headerRow = worksheet.getRow(1);
  const rawHeaders = [];
  for (let column = 1; column <= headerRow.cellCount; column += 1) {
    rawHeaders.push(cellToString(headerRow.getCell(column).value));
  }
  while (
    rawHeaders.length &&
    !normalizeHeader(rawHeaders[rawHeaders.length - 1])
  ) {
    rawHeaders.pop();
  }
  const headers = validateHeaders(rawHeaders);
  const rows = [];

  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const values = headers.map((_, index) => cellToString(row.getCell(index + 1).value));
    appendRow(rows, rowNumber, headers, values);
  }

  if (rows.length === 0) throw new ApiError(400, "XLSX file contains no data rows");
  return rows;
}

export async function parseLeadImportFile(file) {
  const extension = file.originalname.slice(file.originalname.lastIndexOf(".")).toLowerCase();
  if (extension === ".csv") return parseCsv(file.buffer);
  if (extension === ".xlsx") return parseXlsx(file.buffer);
  throw new ApiError(400, "Only CSV and XLSX files are supported");
}
