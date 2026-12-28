import { test } from "node:test";
import assert from "node:assert/strict";
import {
  personalPlan,
  initialImport,
  readSignup,
  rememberSignup,
} from "./sample.ts";
import { newGoal, sample } from "../../shared/planner.ts";

const day = "2026-12-28";
const original = sample(day);
const session = { day, original };

test("signup saves edits, sections, profile and new tasks without artificial history", () => {
  const task = {
    ...newGoal(0, day, false),
    title: "Sleep",
    plan: "Sleep",
    time: "21:00",
    notes: "Remember",
    done: [day],
  };
  const plan = {
    ...original,
    avatar: "moon",
    theme: "Twilight",
    sections: [{ area: 0, name: "Personal" }],
    goals: [
      { ...original.goals[0], done: [...original.goals[0].done, day] },
      ...original.goals.slice(1),
      task,
    ],
  };
  const saved = personalPlan(session, plan, "Ada");
  assert.equal(saved.name, "Ada");
  assert.equal(saved.avatar, "moon");
  assert.equal(saved.theme, "Twilight");
  assert.deepEqual(saved.sections, plan.sections);
  assert.equal(saved.goals.length, 2);
  assert.deepEqual(saved.goals[1], task);
  assert.deepEqual(saved.goals[0].done, [day]);
  assert.equal(saved.goals[0].date, day);
  assert.equal(original.goals.length, 5);
  assert.deepEqual(personalPlan(session, original, "Ada").goals, []);
});
test("deleting an example or stopping a sample routine leaves no placeholders", () => {
  const plan = {
    ...original,
    goals: [{ ...original.goals[0], until: day }, ...original.goals.slice(2)],
  };
  assert.deepEqual(personalPlan(session, plan, "Ada").goals, []);
});
test("retry is limited to the newly registered account's empty planner", () => {
  const empty = { revision: 0, planner: null };
  const draft = { owner: "new", planner: { name: "Ada", goals: [] } };
  assert.equal(initialImport(draft, "new", empty), draft.planner);
  assert.equal(initialImport(draft, "someone-else", empty), null);
  assert.equal(
    initialImport(draft, "new", { revision: 1, planner: original }),
    null,
  );
  assert.equal(initialImport(null, "new", empty), null);
  const memory = new Map();
  globalThis.sessionStorage = {
    getItem: (k) => memory.get(k),
    setItem: (k, v) => memory.set(k, v),
    removeItem: (k) => memory.delete(k),
  };
  rememberSignup(draft);
  assert.deepEqual(readSignup(), draft);
  rememberSignup(null);
  assert.equal(readSignup(), null);
});
