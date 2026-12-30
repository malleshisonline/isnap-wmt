// Works out which tasks a purchased service needs. The preview and the real generation both
// use it, so they always agree. It only calculates; it never touches the database.
import { addWorkingDays } from "./working-days.js";

// The parts of the seller's service this task is for. null = the whole service.
function targetsOf(definition, item) {
  if (definition.scope === "PER_SERVICE") return [null];
  const limit = new Set(definition.marketplaces.map((m) => m.marketplaceId));
  return item.marketplaces.filter((m) => !limit.size || limit.has(m.marketplaceId));
}

// item: the purchased service with its marketplaces. definitions: the template's active tasks.
export function planTasks({ item, definitions, startDate, endDate }) {
  const plan = { tasks: [], schedules: [], skipped: [] };

  for (const definition of definitions) {
    const targets = targetsOf(definition, item);
    if (!targets.length) plan.skipped.push(definition.title); // none of its marketplaces were bought

    for (const target of targets) {
      const copy = {
        definitionId: definition.id,
        orderItemMarketplaceId: target?.id ?? null,
        generationKey: [item.id, definition.id, target?.id ?? "service"].join(":"),
        title: definition.title,
        instructions: definition.instructions,
        priority: definition.priority,
        sortOrder: definition.sortOrder,
        startDate,
      };
      if (definition.repeat === "NONE") {
        plan.tasks.push({ ...copy, dueDate: addWorkingDays(startDate, definition.dueDays) });
      } else {
        const { dueDays, repeat, weekDays, monthDay } = definition;
        plan.schedules.push({ ...copy, dueDays, repeat, weekDays, monthDay, endDate });
      }
    }
  }
  return plan;
}
