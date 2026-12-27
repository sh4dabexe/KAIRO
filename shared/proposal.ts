import { z } from "zod";
import {
  type Planner,
  type Goal,
  sections,
  newGoal,
  due,
  asDate,
  areas,
} from "./planner";
export const proposals = z.object({
  message: z.string().max(1500),
  actions: z
    .array(
      z.object({
        kind: z.enum(["section", "create", "edit", "complete"]),
        id: z.uuid().optional(),
        title: z.string().trim().min(1).max(120).optional(),
        area: z.number().int().min(0).max(3).optional(),
        plan: z.string().trim().min(1).max(48).optional(),
        date: z.iso.date().optional(),
        time: z
          .string()
          .regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/)
          .optional(),
        days: z.array(z.number().int().min(0).max(6)).max(7).optional(),
        minutes: z.number().int().min(1).max(1440).optional(),
        client: z.string().max(80).optional(),
        notes: z.string().max(1200).optional(),
      }),
    )
    .max(25),
});
const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function preview(
  plan: Planner,
  proposal: z.infer<typeof proposals>,
  today: string,
) {
  const next: Planner = {
    ...plan,
    goals: [...plan.goals],
    sections: [...(plan.sections ?? [])],
  };
  const changes: string[] = [],
    warnings = new Set<string>();
  const fail = () => {
    throw Error(
      "This draft has an unknown section, goal or date. Include the goal name and date and try again.",
    );
  };
  for (const a of proposal.actions) {
    const { kind, id, ...fields } = a;
    if (kind === "section") {
      if (a.area === undefined || !a.plan) return fail();
      if (
        !sections(next, a.area).some(
          (p) => p.toLowerCase() === a.plan!.toLowerCase(),
        )
      ) {
        next.sections!.push({ area: a.area, name: a.plan });
        changes.push("New section · " + areas[a.area].label + " / " + a.plan);
      }
      continue;
    }
    const idx = next.goals.findIndex((g) => g.id === id && !g.until);
    const prior = next.goals[idx];
    if (kind === "complete") {
      const date = a.date ?? today;
      if (!prior || date > today || !due(prior, date)) return fail();
      if (!prior.done.includes(date)) {
        next.goals[idx] = { ...prior, done: [...prior.done, date] };
        changes.push("Complete · " + prior.title + " · " + date);
      }
      continue;
    }
    if (
      kind === "create" &&
      (!a.title || a.area === undefined || !a.plan || !a.date)
    )
      return fail();
    if (
      kind === "edit" &&
      (!prior || (!prior.days.length && prior.done.length))
    )
      return fail();
    const updated: Goal = {
      ...(kind === "create" ? newGoal(a.area!, today, false) : prior),
      ...fields,
    };
    const match = sections(next, updated.area).find(
      (s) => s.toLowerCase() === updated.plan.toLowerCase(),
    );
    if (!match) return fail();
    updated.plan = match;
    updated.days = [...new Set(updated.days)];
    if (kind === "edit" && prior.days.length && prior.date < today) {
      next.goals[idx] = {
        ...prior,
        until: today,
        done: prior.done.filter((d) => d < today),
      };
      updated.id = crypto.randomUUID();
      updated.date = a.date && a.date !== prior.date ? a.date : today;
      updated.done = prior.done.filter(
        (d) => d >= updated.date && due(updated, d),
      );
    } else if (kind === "edit") next.goals.splice(idx, 1);
    if (updated.date < today) return fail();
    const start = (s: string) =>
      Number(s.slice(0, 2)) * 60 + Number(s.slice(-2));
    for (const g of next.goals) {
      if (g.until) continue;
      const overlaps =
        g.days.length && updated.days.length
          ? updated.days.some((d) => g.days.includes(d))
          : g.days.length
            ? due(g, updated.date)
            : due(updated, g.date);
      if (!overlaps) continue;
      if (g.title.toLowerCase() === updated.title.toLowerCase())
        warnings.add("Possible duplicate · " + g.title);
      if (
        g.time &&
        updated.time &&
        start(g.time) < start(updated.time) + (updated.minutes || 1) &&
        start(updated.time) < start(g.time) + (g.minutes || 1)
      )
        warnings.add("Time conflict · " + g.title + " at " + g.time);
    }
    next.goals.push(updated);
    changes.push(
      [
        kind === "edit"
          ? "Edit " + prior.title + " → " + updated.title
          : "Add " + updated.title,
        areas[updated.area].label + " / " + updated.plan,
        updated.date,
        updated.time,
        updated.days.length
          ? updated.days.map((d) => dayLabels[d]).join(" ")
          : "Once",
        updated.minutes && updated.minutes + " min",
        updated.client,
        a.notes,
      ]
        .filter(Boolean)
        .join(" · "),
    );
  }
  return { next, changes, warnings: [...warnings], message: proposal.message };
}
