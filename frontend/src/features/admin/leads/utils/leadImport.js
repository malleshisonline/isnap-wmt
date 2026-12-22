import Papa from "papaparse";
import readExcelFile from "read-excel-file/universal-single-thread";
import { LEAD_SOURCES, leadSchema, toPayload } from "../schemas/leadSchema";

export const MAX_ROWS = 500;
export const IMPORT_MAX_MB = 5;

// A message that is safe to show the user (errorMessage() shows it as is).
const userError = (message) => Object.assign(new Error(message), { userMessage: message });

// Columns of the sheet. Header matching ignores case, spaces and punctuation.
const COLUMNS = [
  { key: "customerName", header: "Customer Name", aliases: ["customername", "name"], required: true },
  { key: "phone", header: "Mobile Number", aliases: ["mobilenumber", "mobile", "phone", "phonenumber"], required: true },
  { key: "email", header: "Email", aliases: ["email", "emailid", "emailaddress"] },
  { key: "businessName", header: "Business Name", aliases: ["businessname"] },
  { key: "businessType", header: "Business Type", aliases: ["businesstype"] },
  { key: "source", header: "Lead Source", aliases: ["leadsource", "source"] },
  { key: "referredBy", header: "Referred By", aliases: ["referredby"] },
  { key: "followUpDate", header: "Follow Up Date", aliases: ["followupdate"] },
  { key: "followUpTime", header: "Follow Up Time", aliases: ["followuptime"] },
  { key: "department", header: "Department", aliases: ["department", "departmentname", "team"], required: true },
  { key: "details", header: "Lead Details", aliases: ["leaddetails", "details", "description"], required: true },
];

const norm = (v) => String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const pad = (n) => String(n).padStart(2, "0");
const text = (v) => (v == null || v instanceof Date ? "" : String(v).trim());

// ---------- reading the file ----------

// matrix: array of rows (arrays of cells). Row 1 must be the headers.
export function matrixToRows(matrix) {
  const [headerRow, ...body] = matrix;
  if (!headerRow) throw userError("The file is empty.");

  const indexByKey = {};
  headerRow.forEach((cell, i) => {
    const col = COLUMNS.find((c) => c.aliases.includes(norm(cell)));
    if (col && indexByKey[col.key] === undefined) indexByKey[col.key] = i;
  });

  const missing = COLUMNS.filter((c) => c.required && indexByKey[c.key] === undefined).map((c) => c.header);
  if (missing.length) throw userError(`The file is missing these columns: ${missing.join(", ")}. Download the template to see the layout.`);

  const rows = body
    .map((cells, i) => ({
      rowNumber: i + 2, // the sheet row, so it matches what the user sees in Excel
      cells: Object.fromEntries(Object.entries(indexByKey).map(([key, idx]) => [key, cells[idx] ?? null])),
    }))
    .filter((row) => Object.values(row.cells).some((v) => text(v) !== "" || v instanceof Date));

  if (rows.length === 0) throw userError("The file has no lead rows below the headers.");
  if (rows.length > MAX_ROWS) throw userError(`The file has ${rows.length} rows. Import at most ${MAX_ROWS} leads at a time.`);
  return rows;
}

const readCsv = async (file) => Papa.parse(await file.text(), { skipEmptyLines: "greedy" }).data;

export async function parseLeadFile(file) {
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith(".csv")) return matrixToRows(await readCsv(file));
    if (name.endsWith(".xlsx")) {
      const sheets = await readExcelFile(await file.arrayBuffer());
      return matrixToRows(sheets[0]?.data ?? []);
    }
  } catch (error) {
    if (error.userMessage) throw error;
    throw userError("This file couldn't be read. Check that it is a valid .xlsx or .csv file.");
  }
  throw userError("Choose an Excel (.xlsx) or CSV file. Older .xls files aren't supported.");
}

// ---------- turning cells into lead values ----------

const normalizePhone = (value) => {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
};

const isRealDate = (y, m, d) => {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

// -> { value: "yyyy-mm-dd" } or { error }
function toDate(cell) {
  if (cell instanceof Date) return { value: `${cell.getUTCFullYear()}-${pad(cell.getUTCMonth() + 1)}-${pad(cell.getUTCDate())}` };
  const s = text(cell);
  if (!s) return { value: "" };
  let y, m, d, hit;
  if ((hit = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [y, m, d] = hit.slice(1).map(Number);
  else if ((hit = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) [d, m, y] = hit.slice(1).map(Number); // dd/mm/yyyy
  if (y && isRealDate(y, m, d)) return { value: `${y}-${pad(m)}-${pad(d)}` };
  return { error: "Follow up date must look like 20/12/2026." };
}

// -> { value: "HH:MM" } or { error }
function toTime(cell) {
  if (cell instanceof Date) return { value: `${pad(cell.getUTCHours())}:${pad(cell.getUTCMinutes())}` };
  const s = text(cell);
  if (!s) return { value: "" };
  const hit = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i);
  if (hit) {
    let h = Number(hit[1]);
    const min = Number(hit[2]);
    const half = hit[3]?.toLowerCase();
    if (half === "pm" && h < 12) h += 12;
    if (half === "am" && h === 12) h = 0;
    if (h <= 23 && min <= 59) return { value: `${pad(h)}:${pad(min)}` };
  }
  return { error: "Follow up time must look like 10:30 or 4:15 PM." };
}

// ---------- checking every row ----------

// departments: [{ id, name }]. Returns one result per row:
// { rowNumber, customerName, phone, department, errors: [text], payload: body to send, or null }
export function validateRows(rows, departments) {
  const byName = new Map(departments.map((d) => [norm(d.name), d]));
  const seenPhones = new Map();

  return rows.map(({ rowNumber, cells }) => {
    const errors = [];

    const date = toDate(cells.followUpDate);
    const time = toTime(cells.followUpTime);
    if (date.error) errors.push(date.error);
    if (time.error) errors.push(time.error);

    const sourceText = text(cells.source);
    const source = LEAD_SOURCES.find((s) => norm(s.label) === norm(sourceText) || norm(s.value) === norm(sourceText));
    if (sourceText && !source) errors.push(`Unknown lead source "${sourceText}". Use: ${LEAD_SOURCES.map((s) => s.label).join(", ")}.`);

    const departmentText = text(cells.department);
    const department = byName.get(norm(departmentText));
    if (departmentText && !department) errors.push(`Unknown department "${departmentText}".`);

    const values = {
      customerName: text(cells.customerName),
      phone: normalizePhone(cells.phone),
      email: text(cells.email),
      businessName: text(cells.businessName),
      businessType: text(cells.businessType),
      source: source?.value ?? "",
      referredBy: text(cells.referredBy),
      followUpDate: date.value ?? "",
      followUpTime: time.value ?? "",
      teamId: department?.id ?? "",
      status: "NEW", // every imported lead starts as New
      details: text(cells.details),
    };

    const parsed = leadSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        // "Select a department" would repeat the unknown-department message
        if (issue.path[0] === "teamId" && departmentText) continue;
        if (!errors.includes(issue.message)) errors.push(issue.message);
      }
    }

    if (values.phone.length === 10) {
      if (seenPhones.has(values.phone)) errors.push(`Same mobile number as row ${seenPhones.get(values.phone)}.`);
      else seenPhones.set(values.phone, rowNumber);
    }

    return {
      rowNumber,
      customerName: values.customerName,
      phone: values.phone,
      department: department?.name ?? departmentText,
      errors,
      payload: errors.length ? null : toPayload(values), // status isn't sent: the backend starts leads as New
    };
  });
}

// ---------- template and error report downloads ----------

const csvCell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stops spreadsheet formulas from running
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function downloadCsv(filename, rows) {
  const body = "\ufeff" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/csv;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const downloadTemplate = (departmentName = "Sales") =>
  downloadCsv("leads-import-template.csv", [
    COLUMNS.map((c) => c.header),
    ["Priya Nair", "9876500002", "priya@example.com", "Nair Handicrafts", "Handicrafts", "Referral", "Ananya Sharma", "20/12/2026", "10:30", departmentName, "Wants to list 200 products"],
  ]);

export const downloadErrorReport = (results) =>
  downloadCsv("leads-import-errors.csv", [
    ["Row", "Customer Name", "Mobile Number", "Problems"],
    ...results.filter((r) => r.errors.length).map((r) => [r.rowNumber, r.customerName, r.phone, r.errors.join(" ")]),
  ]);