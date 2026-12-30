// Working days are Monday to Saturday. Days are Indian calendar days stored as UTC midnight.
import { addDays } from "../../seller/bills/bill.dates.js";

export const isWorkingDay = (day) => day.getUTCDay() !== 0; // 0 = Sunday

// 0 = the same day
export function addWorkingDays(day, count) {
  let result = day;
  for (let left = count; left > 0; ) {
    result = addDays(result, 1);
    if (isWorkingDay(result)) left -= 1;
  }
  return result;
}
