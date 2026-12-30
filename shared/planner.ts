export const areas = [
  {
    label: "Health",
    title: "Health & physical",
    plans: ["Workout", "Meal", "Sleep"],
  },
  {
    label: "Mind",
    title: "Mental & spiritual",
    plans: ["Focus", "Quiet time", "Reflection"],
  },
  {
    label: "Academics",
    title: "Academics & skills",
    plans: ["DSA", "Semester 2", "Communication"],
  },
  {
    label: "Finance",
    title: "Financial & soft skills",
    plans: ["Editing", "Payment", "Outreach", "Soft skills"],
  },
];
export type Goal = {
  id: string;
  title: string;
  area: number;
  plan: string;
  date: string;
  time: string;
  days: number[];
  notes: string;
  client?: string;
  minutes?: number;
  done: string[];
  until?: string;
};
export type Planner = {
  name: string;
  goals: Goal[];
  avatar?: string;
  theme?: string;
  sections?: { area: number; name: string }[];
};
export function iso(d = new Date()) {
  return [
    d.getFullYear(),
    ...[d.getMonth() + 1, d.getDate()].map((v) => String(v).padStart(2, "0")),
  ].join("-");
}
export const asDate = (day: string) => new Date(day + "T12:00:00");
export function move(day: string, delta: number) {
  const d = asDate(day);
  d.setDate(d.getDate() + delta);
  return iso(d);
}
export function monthDays(day: string) {
  const d = asDate(day);
  d.setMonth(d.getMonth() + 1, 0);
  return Array.from(
    { length: d.getDate() },
    (_, i) => day.slice(0, 8) + String(i + 1).padStart(2, "0"),
  );
}
export function due(g: Goal, day: string) {
  return g.days.length
    ? g.date <= day &&
        (!g.until || day < g.until) &&
        g.days.includes(asDate(day).getDay())
    : g.date === day;
}
export function newGoal(area: number, date: string, daily: boolean): Goal {
  return {
    id: crypto.randomUUID(),
    title: "",
    area,
    plan: areas[area].plans[0],
    date,
    time: "",
    days: daily ? [0, 1, 2, 3, 4, 5, 6] : [],
    notes: "",
    done: [],
  };
}

// Split a recurring schedule around one removed date. "until" is exclusive.
export function removeGoal(
  plan: Planner,
  id: string,
  day: string,
  oneDay: boolean,
): Planner {
  const goals = plan.goals.flatMap((g) => {
    if (g.id !== id) return [g];
    if (!g.days.length) return [];
    if (oneDay && !due(g, day)) return [g];
    const parts: Goal[] = [];
    if (g.date < day)
      parts.push({ ...g, until: day, done: g.done.filter((d) => d < day) });
    const next = move(day, 1);
    if (oneDay && (!g.until || next < g.until))
      parts.push({
        ...g,
        id: crypto.randomUUID(),
        date: next,
        done: g.done.filter((d) => d > day),
      });
    return parts;
  });
  return { ...plan, goals };
}
export function sample(day: string): Planner {
  const goals = [
    "DSA practice",
    "Morning walk",
    "Quiet time",
    "Review lecture notes",
    "Client edit",
  ].map((title, i) => {
    const g = newGoal([2, 0, 1, 2, 3][i], i < 3 ? move(day, -5) : day, i < 3);
    return {
      ...g,
      title,
      plan: i === 3 ? "Semester 2" : g.plan,
      time: ["", "", "", "14:00", "17:00"][i],
      done:
        i < 3
          ? Array.from({ length: 6 }, (_, j) => move(day, -j)).filter((_, j) =>
              j === 0 ? i !== 0 : (i + j) % 4 !== 0,
            )
          : i === 3
            ? [day]
            : [],
    };
  });
  return { name: "Ascender", goals };
}

export function sections(p: Planner, a: number) {
  return Array.from(
    new Set([
      ...areas[a].plans,
      ...(p.sections ?? []).filter((s) => s.area === a).map((s) => s.name),
      ...p.goals.filter((g) => g.area === a).map((g) => g.plan),
    ]),
  );
}
export function weekOf(d: string) {
  return move(d, -asDate(d).getDay());
}
export function history(goals: Goal[], today: string) {
  const totals = new Map<
    string,
    { daily: number; tasks: number; planned: number }
  >();
  for (const g of goals) {
    const done = new Set(g.done);
    for (
      let d = g.date;
      d <= today && (!g.until || d < g.until);
      d = move(d, 1)
    ) {
      if (g.days.length && !g.days.includes(asDate(d).getDay())) continue;
      for (const key of [
        d,
        d.slice(0, 7),
        d.slice(0, 7) + "/" + weekOf(d),
        "all",
      ]) {
        const n = totals.get(key) ?? { daily: 0, tasks: 0, planned: 0 };
        n.planned++;
        if (done.has(d)) n[g.days.length ? "daily" : "tasks"]++;
        totals.set(key, n);
      }
      if (!g.days.length) break;
    }
  }
  return totals;
}
