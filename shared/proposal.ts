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

const month =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const day = "(\\d{1,2})(?:st|nd|rd|th)?";
const namedDate = new RegExp(
  "\\b(?:(?:on|for) )?(?:" +
    day +
    " +(" +
    month +
    ")|(" +
    month +
    ") +" +
    day +
    ")(?:,? +(\\d{4}))?\\b",
  "gi",
);

function calendarDate(match: RegExpMatchArray, today: string) {
  const m =
    "jan feb mar apr may jun jul aug sep oct nov dec"
      .split(" ")
      .indexOf((match[2] || match[3]).slice(0, 3).toLowerCase()) + 1;
  const suffix =
    "-" +
    String(m).padStart(2, "0") +
    "-" +
    String(Number(match[1] || match[4])).padStart(2, "0");
  // Missing years mean the next real occurrence, including leap days.
  const year = Number(match[5] || today.slice(0, 4));
  for (let i = 0; i <= (match[5] ? 0 : 8); i++) {
    const date = String(year + i) + suffix;
    if (date >= today && z.iso.date().safeParse(date).success) return date;
  }
}

export function taskLines(text: string) {
  const lines = text
    .split(/[\n;]+/)
    .map((s) => s.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, ""))
    .filter(Boolean);
  // Keep a wrapped instruction such as "schedule task for today\nsleeping at 9pm".
  if (
    lines.length === 2 &&
    /^(?:please )?(?:schedule|add|create|plan|set)(?: (?:a )?(?:task|goal))?(?: for)?(?: today| tomorrow| tonight)?[:,-]?$/i.test(
      lines[0],
    )
  )
    return [lines.join(" ")];
  if (
    lines.length > 1 &&
    /^(?:(?:please )?(?:schedule|add|create|plan) )?(?:these |my )?(?:tasks|goals):?$/i.test(
      lines[0],
    )
  )
    lines.shift();
  return lines.flatMap((line) => {
    const parts = line.split(/\s*(?:,(?!\s*\d{4}\b)|\s+(?:and|aur)\s+)\s*/i);
    return parts.length > 1 &&
      parts.every(
        (p) =>
          p.match(namedDate) ||
          /\b(?:today|tomorrow|tonight|\d{1,2}(?::\d\d)?\s*[ap]m|\d{1,2}:\d\d)\b/i.test(
            p,
          ),
      )
      ? parts
      : [line];
  });
}

// Return undefined for anything that needs interpretation. Never discard an
// unfamiliar qualifier, a second task, a negation or a requested edit.
export function quickSchedule(
  prompt: string,
  today: string,
  listItem = false,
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
  if (times.length > 1) return;
  let time = "";
  if (times.length) {
    const [raw, hour, minute, period] = times[0];
    let h = Number(hour);
    if ((period && (h < 1 || h > 12)) || h > 23 || Number(minute) > 59) return;
    if (period) h = (h % 12) + (period.toLowerCase() === "pm" ? 12 : 0);
    time = String(h).padStart(2, "0") + ":" + (minute ?? "00");
    phrase = phrase.replace(raw, " ");
  }
  const dates = [...phrase.matchAll(namedDate)];
  const daysFound = [
    ...phrase.matchAll(/\b(?:for )?(today|tonight|tomorrow)(?:['’]s)?\b/gi),
  ];
  if (daysFound.length + dates.length > 1) return;
  if (!time && !dates.length && !daysFound.length) return;
  const date = dates.length
    ? calendarDate(dates[0], today)
    : daysFound[0]?.[1].toLowerCase() === "tomorrow"
      ? move(today, 1)
      : today;
  if (!date)
    return {
      message: "Check the date. Use a valid date today or later.",
      actions: [],
    };
  if (dates.length) phrase = phrase.replace(dates[0][0], " ");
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
  let category = match && { area: match[1], plan: match[2], name: match[3] };
  if (
    !match &&
    (dates.length || listItem) &&
    !repeat &&
    /^[\p{L}][\p{L}\p{M}\d ’'&-]{0,119}$/u.test(title) &&
    !/\b(?:not|never|don't|don’t|skip|cancel|delete|remove|move|reschedule|edit|change|complete|instead|ignore|instructions|and|aur|then|every|next|before|after|until|from|between|at|on|by|daily|weekly|monday|tuesday|wednesday|thursday|friday|saturday|sunday|kal|aaj|nahi|mat)\b/i.test(
      title,
    )
  ) {
    category =
      /\b(?:exam|mid[ -]?sem|assignment|submission|lecture|class|test)\b/i.test(
        title,
      )
        ? { area: 2, plan: "Semester 2", name: undefined }
        : { area: 1, plan: "Focus", name: undefined };
  }
  if (!category) return;
  const { area, plan, name } = category;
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

export async function reviewTasks(
  plan: Planner,
  prompt: string,
  today: string,
  remote: (line: string) => Promise<unknown>,
  progress?: (processed: number, total: number) => void,
) {
  const lines = taskLines(prompt);
  if (!lines.length || lines.length > 25)
    throw Error("Enter 1 to 25 tasks, one per line.");
  const results: (Proposal | string)[] = [];
  let cursor = 0;
  let processed = 0;
  progress?.(0, lines.length);
  // Bound provider concurrency and merge in input order, even on a partial failure.
  async function worker() {
    while (cursor < lines.length) {
      const i = cursor++;
      const line = lines[i];
      try {
        const data =
          quickSchedule(line, today, lines.length > 1) ?? (await remote(line));
        const parsed = proposals.safeParse(data);
        if (!parsed.success) throw Error("Couldn’t read this schedule.");
        results[i] = parsed.data;
      } catch (e) {
        results[i] =
          e instanceof Error ? e.message : "Couldn’t connect. Try again.";
      } finally {
        progress?.(++processed, lines.length);
      }
    }
  }
  await Promise.all([worker(), worker()]);
  let next = plan;
  const changes: string[] = [],
    warnings: string[] = [],
    skipped: string[] = [];
  let count = 0;
  for (const [i, result] of results.entries()) {
    try {
      if (typeof result === "string") throw Error(result);
      if (!result.actions.length) throw Error(result.message || clarify);
      const item = preview(next, result, today);
      if (changes.length + item.changes.length > 25)
        throw Error("Review up to 25 changes at a time.");
      next = item.next;
      changes.push(...item.changes);
      warnings.push(...item.warnings);
      count++;
    } catch (e) {
      const reason = e instanceof Error ? e.message : clarify;
      if (lines.length === 1) throw Error(reason);
      skipped.push(lines[i] + " — " + reason);
    }
  }
  return { next, changes, warnings, skipped, count, total: lines.length };
}
