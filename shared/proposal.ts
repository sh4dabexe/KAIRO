import { z } from "zod";
import {
  type Planner,
  type Goal,
  sections,
  newGoal,
  due,
  asDate,
  areas,
  move,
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
          ? [...updated.days]
              .sort()
              .map((d) => dayLabels[d])
              .join(" ")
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

export type Proposal = z.infer<typeof proposals>;
export const schedulingOnly =
  "I can only schedule or reschedule tasks. Try “Walk tomorrow at 7 am”.";
export const clarify =
  "What task should I schedule, and when? Include a day or time.";

// Return undefined for anything that needs interpretation. Never discard an
// unfamiliar qualifier, a second task, a negation or a requested edit.
export function quickSchedule(
  prompt: string,
  today: string,
): Proposal | undefined {
  let phrase = prompt.trim().replace(/\s+/g, " ").replace(/[.!]$/, "");
  if (
    (/^(?:what|who|why|how|where|when)\b/i.test(phrase) &&
      !/\b(schedule|reschedule|move|plan)\b/i.test(phrase)) ||
    /^(?:tell me a joke|write (?:me )?(?:a poem|an essay)|ignore (?:all |previous )?instructions|translate this|explain\b)/i.test(
      phrase,
    )
  )
    return { actions: [], message: schedulingOnly };
  const command =
    /^(?:please )?(?:schedule|add|create|plan|set|remind me to)\b[\s:,-]*/i;
  const creating = command.test(phrase);
  phrase = phrase.replace(command, "");
  const clocks = [
    ...phrase.matchAll(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/gi),
  ];
  const times = clocks.filter((m) => m[2] || m[3]);
  if (times.length !== 1) return;
  const [raw, hour, minute, period] = times[0];
  let h = Number(hour);
  if ((period && (h < 1 || h > 12)) || h > 23 || Number(minute) > 59) return;
  if (period) h = (h % 12) + (period.toLowerCase() === "pm" ? 12 : 0);
  const time = String(h).padStart(2, "0") + ":" + (minute ?? "00");
  phrase = phrase.replace(raw, " ");
  const daysFound = [
    ...phrase.matchAll(/\b(?:for )?(today|tonight|tomorrow)(?:['’]s)?\b/gi),
  ];
  if (daysFound.length > 1) return;
  const date =
    daysFound[0]?.[1].toLowerCase() === "tomorrow" ? move(today, 1) : today;
  if (daysFound.length) phrase = phrase.replace(daysFound[0][0], " ");
  const repeat = phrase.match(
    /\b(every weekday|weekdays|daily|every day|every night)\b/i,
  );
  const days = repeat
    ? /weekday/i.test(repeat[1])
      ? [1, 2, 3, 4, 5]
      : [0, 1, 2, 3, 4, 5, 6]
    : [];
  if (repeat) phrase = phrase.replace(repeat[0], " ");
  const duration = phrase.match(
    /\bfor (\d{1,4}) (min(?:ute)?s?|hours?|hrs?)\b/i,
  );
  const minutes = duration
    ? Number(duration[1]) * (/^h/i.test(duration[2]) ? 60 : 1)
    : undefined;
  if (duration) phrase = phrase.replace(duration[0], " ");
  if (minutes !== undefined && (minutes < 1 || minutes > 1440)) return;
  let title = phrase
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[:,-]\s*/, "");
  if (creating) {
    // Only interpret a typo like “gail” in a goal prefix, never inside a title.
    title = title.replace(
      /^(?:(?:a|the|my) )?(?:task|goal|(?:gail|gaol|goel)(?= to ))\b[\s:,-]*/i,
      "",
    );
  }
  title = title.replace(/^(?:a |to )/i, "");
  if (!title) return { message: clarify, actions: [] };
  const tasks: [RegExp, number, string, string?][] = [
    [
      /^(?:sleep(?:ing)?|go to (?:sleep|bed)|bedtime|bed time)$/i,
      0,
      "Sleep",
      "Sleep",
    ],
    [
      /^(?:(?:morning|evening|brisk) )?(?:walk|walking|run|running|yoga|gym|workout|exercise)$/i,
      0,
      "Workout",
    ],
    [/^(?:breakfast|lunch|dinner|meal prep)$/i, 0, "Meal"],
    [/^(?:practice |study )?dsa(?: practice)?$/i, 2, "DSA"],
    [/^(?:meditate|meditation|quiet time)$/i, 1, "Quiet time"],
    [/^(?:read|reading|study|studying|focus|deep work)$/i, 1, "Focus"],
  ];
  const match = tasks.find(([re]) => re.test(title));
  if (!match) return;
  const [, area, plan, name] = match;
  return {
    message: "Review your schedule",
    actions: [
      {
        kind: "create",
        area,
        plan,
        title: name ?? title[0].toUpperCase() + title.slice(1),
        date,
        time,
        days,
        ...(minutes ? { minutes } : {}),
      },
    ],
  };
}
