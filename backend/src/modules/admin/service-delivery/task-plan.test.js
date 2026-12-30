import { describe, expect, it } from "vitest";
import { planTasks } from "./task-plan.js";
import { addWorkingDays } from "./working-days.js";

const day = (text) => new Date(`${text}T00:00:00Z`);
const item = {
  id: "item",
  marketplaces: [{ id: "i-fk", marketplaceId: "fk" }, { id: "i-az", marketplaceId: "az" }, { id: "i-jm", marketplaceId: "jm" }],
};
const definition = (id, data) => ({
  id, title: id, instructions: null, priority: "HIGH", dueDays: 1, scope: "PER_SERVICE", repeat: "NONE",
  weekDays: [], monthDay: null, sortOrder: 0, marketplaces: [], ...data,
});
const plan = (definitions, data) =>
  planTasks({ item, definitions, startDate: day("2027-01-01"), endDate: null, ...data });

describe("addWorkingDays", () => {
  it.each([
    ["2027-01-01", 0, "2027-01-01"], // Friday, same day
    ["2027-01-01", 1, "2027-01-02"], // Saturday is a working day
    ["2027-01-01", 2, "2027-01-04"], // Sunday is skipped
    ["2027-01-01", 14, "2027-01-18"], // two Sundays
  ])("%s + %i = %s", (start, count, end) => {
    expect(addWorkingDays(day(start), count)).toEqual(day(end));
  });
});

describe("planTasks", () => {
  it("creates common tasks once and marketplace tasks once per marketplace", () => {
    const common = ["c1", "c2"].map((id) => definition(id));
    const each = ["m1", "m2", "m3", "m4", "m5"].map((id) => definition(id, { scope: "PER_MARKETPLACE" }));
    const { tasks } = plan([...common, ...each]);
    expect(tasks).toHaveLength(17); // 2 + 5 x 3
    expect(new Set(tasks.map((t) => t.generationKey)).size).toBe(17);
    expect(tasks.filter((t) => t.definitionId === "m1").map((t) => t.orderItemMarketplaceId)).toEqual(["i-fk", "i-az", "i-jm"]);
  });

  it("respects a marketplace limit and reports tasks that don't apply", () => {
    const limited = (id, ...ids) =>
      definition(id, { scope: "PER_MARKETPLACE", marketplaces: ids.map((marketplaceId) => ({ marketplaceId })) });
    const { tasks, skipped } = plan([limited("registry", "az", "other"), limited("noon", "other")]);
    expect(tasks.map((t) => t.generationKey)).toEqual(["item:registry:i-az"]);
    expect(skipped).toEqual(["noon"]);
  });

  it("turns repeating tasks into schedules, not tasks", () => {
    const endDate = day("2027-12-31");
    const { tasks, schedules } = plan(
      [definition("weekly", { repeat: "WEEKLY", weekDays: [1, 5], scope: "PER_MARKETPLACE" })], { endDate });
    expect(tasks).toEqual([]);
    expect(schedules).toHaveLength(3);
    expect(schedules[0]).toMatchObject({ repeat: "WEEKLY", weekDays: [1, 5], dueDays: 1, endDate });
  });

  it("ignores how many SKUs were bought", () => {
    const withSkus = { ...item, marketplaces: item.marketplaces.map((m) => ({ ...m, skuCount: 5000 })) };
    expect(plan([definition("list", { scope: "PER_MARKETPLACE" })], { item: withSkus }).tasks).toHaveLength(3);
  });
});
