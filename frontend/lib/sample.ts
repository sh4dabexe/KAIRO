import type { Planner } from "@kairo/shared/planner";

export type SampleSession = { original: Planner; day: string };

// Compare by ID, not title. A new task may have the same name as an example.
export function personalPlan(
  sample: SampleSession,
  plan: Planner,
  name: string,
): Planner {
  const seed = new Map(sample.original.goals.map((g) => [g.id, g]));
  const goals = plan.goals.flatMap((g) => {
    const initial = seed.get(g.id);
    if (!initial) return [g];
    if (JSON.stringify(initial) === JSON.stringify(g)) return [];
    // Example completions and the five days of fabricated streak history
    // must not count toward the new user's progress.
    const done = g.done.filter((d) => !initial.done.includes(d));
    if (g.until && !done.length) return [];
    const date =
      g.days.length && g.date === initial.date
        ? [sample.day, ...done].sort()[0]
        : g.date;
    return [{ ...g, date, done }];
  });
  return { ...plan, name, goals };
}

export type SignupDraft = { owner: string; planner: Planner };
const storageKey = "kairo:pending-signup";

// Keep only an account-bound transfer in this tab until the server confirms
// the first save. A normal sample session never writes to browser storage.
export function rememberSignup(draft: SignupDraft | null) {
  try {
    if (draft) sessionStorage.setItem(storageKey, JSON.stringify(draft));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // The component also keeps the draft in memory if storage is disabled.
  }
}

export function readSignup(): SignupDraft | null {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
  } catch {
    return null;
  }
}

export function initialImport(
  draft: SignupDraft | null,
  owner: string,
  saved: { revision: number; planner: Planner | null },
) {
  if (
    !draft ||
    draft.owner !== owner ||
    saved.revision !== 0 ||
    saved.planner !== null
  )
    return null;
  return draft.planner;
}
