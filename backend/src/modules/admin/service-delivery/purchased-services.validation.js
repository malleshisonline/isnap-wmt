import { z } from "zod";
import { addDays, toBillingDay } from "../../seller/bills/bill.dates.js";
import { listQueryShape, optionalQuery } from "../master-data/catalogue.shared.js";
import { isWorkingDay } from "./working-days.js";

const { status: _masterStatus, ...listShape } = listQueryShape;

export const listQuerySchema = z.object({
  ...listShape,
  state: optionalQuery(z.enum(["WAITING", "GENERATED"])),
});

// "2027-01-04" -> a day. One transform, so the rules never see a date that doesn't exist.
// name: how messages call it, for example "start date"
export const workDate = (name) =>
  z.iso.date(`Choose a valid ${name}`).transform((text, ctx) => {
    const day = new Date(`${text}T00:00:00Z`);
    const today = toBillingDay(new Date());
    const problem =
      (day < today && `The ${name} can't be in the past`) ||
      (day > addDays(today, 365) && `The ${name} must be within a year`) ||
      (!isWorkingDay(day) && `The ${name} can't be a Sunday`);
    if (!problem) return day;
    ctx.addIssue({ code: "custom", message: problem });
    return z.NEVER;
  });

export const startDateSchema = z.object({ startDate: workDate("start date") }).strict();

// null = new tasks start unassigned
export const regularEmployeeSchema = z.object({ employeeId: z.string().trim().min(1).nullable() }).strict();
