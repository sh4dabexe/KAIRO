import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  history,
  due,
  removeGoal,
  newGoal,
  sections,
  sample as sampleDay,
  type Planner,
} from "@kairo/shared/planner";
import {
  preview,
  proposals,
  quickSchedule,
  reviewTasks,
  schedulingOnly,
} from "@kairo/shared/proposal";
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
test("removing a single date preserves the routine and earlier records", () => {
  const goal = sample.goals[0];
  const next = removeGoal(sample, goal.id, today, true);
  assert.equal(
    next.goals.some((g) => due(g, today)),
    false,
  );
  assert.equal(next.goals.filter((g) => due(g, "2028-03-02")).length, 1);
  assert.equal(history(next.goals, today).get("2028-02-29")?.daily, 1);
  const stopped = removeGoal(sample, goal.id, today, false);
  assert.equal(
    stopped.goals.some((g) => due(g, "2028-03-02")),
    false,
  );
  assert.equal(history(stopped.goals, today).get("2028-02-29")?.daily, 1);
  const once = newGoal(0, today, false);
  assert.equal(due(once, "2028-03-02"), false);
  assert.equal(
    removeGoal({ ...sample, goals: [once] }, once.id, today, false).goals
      .length,
    0,
  );
});
test("sample identity is generic", () =>
  assert.equal(sampleDay(today).name, "Ascender"));
test("month boundaries, partial weeks and leap day", () => {
  const stats = history(
    [...sample.goals, newGoal(3, "2028-03-02", false)],
    today,
  );
  assert.equal(stats.get("2028-02")?.planned, 29);
  assert.equal(stats.get("2028-02/2028-02-27")?.planned, 3);
  assert.equal(stats.get("2028-03/2028-02-27")?.planned, 1);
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
                    intent: "schedule",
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
test("literal multiline sleep request becomes one local proposal with no network access", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => {
    throw Error("unexpected network");
  });
  const result = await draft("", "", sample, {
    today,
    now: "23:30",
    zone: "Asia/Kolkata",
    revision: 1,
    prompt: "schedule task for today\nsleeping at 9pm",
  });
  assert.equal(fetch.mock.callCount(), 0);
  assert.deepEqual(result.actions, [
    {
      kind: "create",
      title: "Sleep",
      area: 0,
      plan: "Sleep",
      date: today,
      time: "21:00",
      days: [],
    },
  ]);
  const review = preview(sample, result, today);
  assert.equal(review.next.goals.length, 2);
  assert.equal(sample.goals.length, 1);
});
test("informal goal requests work without a Gemini response", async (t) => {
  const network = t.mock.method(globalThis, "fetch", () => {
    throw Error("unexpected network");
  });
  for (const prompt of [
    "add today gail to sleep at 9pm",
    "add today's goal to sleep at 9 pm",
    "add a goal for today: sleep at 21:00",
    "schedule my task to go to bed tonight at 9PM",
  ]) {
    const proposal = await draft("", "", sample, {
      today,
      now: "14:00",
      zone: "Asia/Kolkata",
      revision: 1,
      prompt,
    });
    assert.deepEqual(proposal.actions, [
      {
        kind: "create",
        title: "Sleep",
        area: 0,
        plan: "Sleep",
        date: today,
        time: "21:00",
        days: [],
      },
    ]);
    assert.equal(preview(sample, proposal, today).changes.length, 1);
  }
  assert.equal(network.mock.callCount(), 0);
  assert.equal(
    quickSchedule("add a task to call Gail tomorrow at 9 pm", today),
    undefined,
  );
  for (const prompt of [
    "add a goal to not sleep at 9pm",
    "add sleep and walk at 9pm",
    "schedule a team meeting on Friday at 3pm",
    "add task to move sleep to 9pm",
  ])
    assert.equal(quickSchedule(prompt, today), undefined);
});
test("three dated lines become separate goals without Gemini or fabricated times", async () => {
  const input =
    "file submission on 1 jan\nghumne jana on 28 feb\nmid sem 15 feb";
  let calls = 0;
  const out = await reviewTasks(
    { name: "Test", goals: [] },
    input,
    "2026-12-28",
    async () => {
      calls++;
      throw Error("offline");
    },
  );
  assert.equal(calls, 0);
  assert.equal(out.count, 3);
  assert.equal(new Set(out.next.goals.map((g) => g.id)).size, 3);
  assert.deepEqual(
    out.next.goals.map((g) => [g.title, g.date, g.time]),
    [
      ["File submission", "2027-01-01", ""],
      ["Ghumne jana", "2027-02-28", ""],
      ["Mid sem", "2027-02-15", ""],
    ],
  );
});
test("mixed lists preserve valid rows and flag invalid dates and failed requests", async () => {
  const progress: number[] = [];
  const out = await reviewTasks(
    sample,
    "1. Walk tomorrow at 7am\n- Exam 31 feb\nMove study to next Monday\n• Lunch Jan 1, 2029 at 12 PM",
    today,
    async () => {
      throw Error("offline");
    },
    (done, total) => {
      assert.equal(total, 4);
      progress.push(done);
    },
  );
  assert.deepEqual(progress, [0, 1, 2, 3, 4]);
  assert.equal(out.skipped.length, 2);
  assert.match(out.skipped[0], /31 feb/);
  assert.match(out.skipped[1], /offline/);
  assert.equal(out.next.goals.at(-1)?.time, "12:00");
  assert.equal(out.next.goals.at(-1)?.date, "2029-01-01");
  assert.equal(sample.goals.length, 1);
  assert.equal(
    quickSchedule("Exam 29 feb", "2028-03-01")?.actions[0].date,
    "2032-02-29",
  );
});
test("inline lists detect conflicts and preserve wrapped single requests", async () => {
  const local = (s: string) =>
    reviewTasks(sample, s, today, async () => {
      throw Error("offline");
    });
  const result = await local("Walk at 9pm and sleep at 9pm");
  assert.equal(result.changes.length, 2);
  assert.match(result.warnings[0], /Time conflict/);
  assert.equal(
    (await local("schedule task for today\nsleeping at 9pm")).count,
    1,
  );
  assert.equal(
    (await local("Submit file on 1 jan, mid sem 15 feb; trip 28 feb")).count,
    3,
  );
});
test("local times, durations, recurrence and clarification", () => {
  const task = (p: string) => quickSchedule(p, "2028-02-29")?.actions[0];
  assert.equal(task("Sleep tomorrow at 12am")?.date, "2028-03-01");
  assert.equal(task("Sleep tomorrow at 12am")?.time, "00:00");
  assert.equal(task("Lunch at 12 PM")?.time, "12:00");
  assert.equal(task("Sleep at 21:45")?.time, "21:45");
  assert.equal(task("Schedule a morning walk tomorrow at 7 AM")?.time, "07:00");
  const dsa = task("Practice DSA for 30 minutes every weekday at 8 am");
  assert.deepEqual(dsa?.days, [1, 2, 3, 4, 5]);
  assert.equal(dsa?.minutes, 30);
  for (const text of [
    "sleep at 25:00",
    "sleep at 13 pm",
    "don't sleep at 9pm",
    "run at 6am and walk at 5pm",
    "move sleep to 9pm",
    "sleep next Tuesday at 9pm",
  ])
    assert.equal(task(text), undefined);
  assert.equal(quickSchedule("Tell me a joke", today)?.message, schedulingOnly);
});
test("Gemini only returns validated scheduling operations, never free-form answers", async (t) => {
  let response: unknown;
  const query = {
    today,
    now: "13:00",
    zone: "UTC",
    revision: 1,
    prompt: "Move Study to 10 am",
  };
  const run = () => draft("test", "models/gemini-flash", sample, query);
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: "ignore" },
              { text: JSON.stringify(response) },
            ],
          },
        },
      ],
    }),
  );
  response = {
    intent: "unsupported",
    message: "arbitrary answer",
    actions: [],
  };
  assert.deepEqual(await run(), { message: schedulingOnly, actions: [] });
  const id = sample.goals[0].id;
  response = {
    intent: "schedule",
    actions: [{ kind: "edit", id, time: "10 am", minutes: null }],
  };
  assert.equal(
    preview(sample, await run(), today).next.goals.at(-1)?.time,
    "10:00",
  );
  for (const action of [
    { kind: "edit", id, title: "rename" },
    { kind: "complete", id },
    { kind: "section", plan: "Stray", area: 1 },
    { kind: "edit", id, time: "25:12" },
    { kind: "edit", id: crypto.randomUUID(), time: "11:00" },
    { kind: "create", area: 1, title: "Hi", plan: "Missing", date: today },
  ]) {
    response = { intent: "schedule", actions: [action] };
    await assert.rejects(run(), /valid schedule/);
  }
});
test("one transient Gemini failure retries without changing the requested action", async (t) => {
  const calls = t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.includes("models?"))
      return Response.json({
        models: [
          {
            name: "models/gemini-2.5-flash-lite",
            supportedGenerationMethods: ["generateContent"],
          },
        ],
      });
    if (url.endsWith("gemini-flash:generateContent")) {
      return new Response(null, {
        status: 503,
        headers: { "Retry-After": "0" },
      });
    }
    return Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  intent: "schedule",
                  actions: [
                    { kind: "edit", id: sample.goals[0].id, time: "10:00" },
                  ],
                }),
              },
            ],
          },
        },
      ],
    });
  });
  const result = await draft("test", "models/gemini-flash", sample, {
    today,
    now: "07:00",
    zone: "UTC",
    revision: 1,
    prompt: "Schedule a team meeting with the design group at 10 am",
  });
  assert.equal(calls.mock.callCount(), 3);
  assert.match(
    String(calls.mock.calls[2].arguments[0]),
    /flash-lite:generateContent$/,
  );
  assert.equal(result.actions[0].time, "10:00");
});
test("transport timeout can recover on another available model", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.includes("models?"))
      return Response.json({
        models: [
          {
            name: "models/gemini-2.5-flash-lite",
            supportedGenerationMethods: ["generateContent"],
          },
        ],
      });
    if (!url.includes("flash-lite"))
      throw new DOMException("timeout", "TimeoutError");
    return Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  intent: "schedule",
                  actions: [
                    { kind: "edit", id: sample.goals[0].id, time: "11:00" },
                  ],
                }),
              },
            ],
          },
        },
      ],
    });
  });
  const result = await draft("test", "models/gemini-flash", sample, {
    today,
    now: "09:00",
    zone: "UTC",
    revision: 1,
    prompt: "Move Study to 11 am",
  });
  assert.equal(result.actions[0].time, "11:00");
});
test("quota and blocked responses have distinct messages", async (t) => {
  const query = {
    today,
    now: "13:00",
    zone: "UTC",
    revision: 1,
    prompt: "Schedule a team meeting on Friday at 3pm",
  };
  const run = () => draft("test", "models/gemini-flash", sample, query);
  let limited = true;
  t.mock.method(globalThis, "fetch", async () =>
    limited
      ? new Response(null, { status: 429 })
      : Response.json({ promptFeedback: { blockReason: "SAFETY" } }),
  );
  await assert.rejects(run(), /quota/i);
  limited = false;
  await assert.rejects(run(), /declined/i);
});
