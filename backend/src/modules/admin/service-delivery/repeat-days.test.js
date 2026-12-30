import { describe, expect, it } from "vitest";
import { dueDay, nextDay } from "./repeat-days.js";

const day = (text) => new Date(`${text}T00:00:00Z`);
const text = (value) => value && value.toISOString().slice(0, 10);
const schedule = (data) => ({ repeat: "DAILY", weekDays: [], monthDay: null, startDate: day("2027-01-01"), endDate: null, checkedOn: null, ...data });

// 1 January 2027 is a Friday
describe("dueDay", () => {
  it.each([
    ["daily on a working day", {}, "2027-01-02", "2027-01-02"],
    ["nothing before the start date", {}, "2026-12-31", null],
    ["weekly on its day", { repeat: "WEEKLY", weekDays: [1, 5] }, "2027-01-04", "2027-01-04"],
    ["weekly between its days", { repeat: "WEEKLY", weekDays: [1], checkedOn: day("2027-01-04") }, "2027-01-06", null],
    ["weekly, days before the start don't count", { repeat: "WEEKLY", weekDays: [4] }, "2027-01-02", null],
    ["monthly", { repeat: "MONTHLY", monthDay: 5, checkedOn: day("2027-01-04") }, "2027-01-05", "2027-01-05"],
    ["day 31 in February (a Sunday) comes on Monday", { repeat: "MONTHLY", monthDay: 31, checkedOn: day("2027-02-27") }, "2027-03-01", "2027-02-28"],
    ["day 31 in April", { repeat: "MONTHLY", monthDay: 31, checkedOn: day("2027-04-29") }, "2027-04-30", "2027-04-30"],
    ["a missed weekly day is caught up", { repeat: "WEEKLY", weekDays: [1], checkedOn: day("2027-01-02") }, "2027-01-06", "2027-01-04"],
    ["several missed days give only the latest", { checkedOn: day("2027-01-04") }, "2027-01-09", "2027-01-09"],
    ["an already checked day gives nothing", { checkedOn: day("2027-01-09") }, "2027-01-09", null],
  ])("%s", (_name, data, today, expected) => {
    expect(text(dueDay(schedule(data), day(today)))).toBe(expected);
  });
});

describe("nextDay", () => {
  it.each([
    ["the start date first", {}, "2027-01-01"],
    ["skips Sunday", { checkedOn: day("2027-01-02") }, "2027-01-04"],
    ["monthly on a Sunday moves to Monday", { repeat: "MONTHLY", monthDay: 31, checkedOn: day("2027-01-30") }, "2027-02-01"],
    ["weekly", { repeat: "WEEKLY", weekDays: [2], checkedOn: day("2027-01-05") }, "2027-01-12"],
    ["null after the end", { checkedOn: day("2027-01-05"), endDate: day("2027-01-05") }, null],
  ])("%s", (_name, data, expected) => {
    expect(text(nextDay(schedule(data)))).toBe(expected);
  });
});
