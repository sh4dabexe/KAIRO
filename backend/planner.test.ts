import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { history, newGoal, sections, type Planner } from "@kairo/shared/planner";
import { preview, proposals } from "@kairo/shared/proposal";
import { seal, openKey, chooseModel, draft } from "./gemini";

const today = "2028-03-01";
const sample: Planner = {
  name: "Test",
  goals: [
    {
      ...newGoal(2, "2028-02-01", true),
      title: "Study",
      time: "08:00",
      done: ["2028-02-29", today],
    },
  ],
};
test("month boundaries, partial weeks and leap day", () => {
  const stats = history(
    [...sample.goals, newGoal(3, "2028-03-02", false)],
    today,
  );
  assert.equal(stats.get("2028-02")?.planned, 29);
  assert.equal(stats.get("2028-02/2028-02-28")?.planned, 2);
  assert.equal(stats.get("2028-03/2028-02-28")?.planned, 1);
  assert.equal(stats.get("all")?.daily, 2);
  assert.equal(stats.get("all")?.planned, 30);
  assert.equal(stats.has("2028-03-02"), false);
});
test("review preserves input and isolates custom sections, flags conflict", () => {
  const q = preview(
    sample,
    proposals.parse({
      message: "Plan",
      actions: [
        { kind: "section", area: 0, plan: "Running" },
        {
          kind: "create",
          area: 0,
          plan: "Running",
          title: "Run",
          time: "08:00",
          date: today,
        },
      ],
    }),
    today,
  );
  assert.equal(q.warnings.length, 1);
  assert.equal(sample.goals.length, 1);
  assert(sections(q.next, 0).includes("Running"));
  assert(!sections(q.next, 1).includes("Running"));
  assert.throws(() =>
    preview(
      sample,
      { message: "", actions: [{ kind: "complete", id: crypto.randomUUID() }] },
      today,
    ),
  );
});
test("routine edits keep closed days", () => {
  const r = preview(
    sample,
    {
      message: "",
      actions: [{ kind: "edit", id: sample.goals[0].id, time: "09:00" }],
    },
    today,
  );
  assert.equal(r.next.goals.length, 2);
  assert.equal(history(r.next.goals, today).get("all")?.daily, 2);
});
test("credentials bound to correct account", () => {
  process.env.KAIRO_KEY = randomBytes(32).toString("base64");
  const key = randomBytes(32).toString("hex"),
    cipher = seal(key, "one");
  assert(!cipher.includes(key));
  assert.equal(openKey(cipher, "one"), key);
  assert.throws(() => openKey(cipher, "two"));
});
test("Gemini HTTP contract with synthetic responses, key and notes excluded from prompt", async (t) => {
  const testKey = "only-test-key";
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      if (url.includes("models?"))
        return Response.json({
          models: [
            {
              name: "models/gemini-2.5-flash",
              supportedGenerationMethods: ["generateContent"],
            },
          ],
        });
      const body = String(options.body);
      assert(!body.includes(testKey));
      assert(!body.includes("private-note"));
      assert(body.includes("responseJsonSchema"));
      return Response.json({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    message: "ok",
                    actions: [
                      {
                        kind: "create",
                        area: 2,
                        plan: "DSA",
                        title: "Practice",
                        date: today,
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      });
    },
  );
  const model = await chooseModel(testKey);
  const result = await draft(
    testKey,
    model,
    { ...sample, goals: [{ ...sample.goals[0], notes: "private-note" }] },
    { today, zone: "UTC", now: "07:00", prompt: "Practice DSA", revision: 1 },
  );
  assert.equal(preview(sample, result, today).next.goals.length, 2);
});
