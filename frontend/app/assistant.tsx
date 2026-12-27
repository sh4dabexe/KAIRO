import { useState } from "react";
import { Settings2, Sparkles } from "lucide-react";
import { Planner, move } from "@kairo/shared/planner";
import { preview, proposals } from "@kairo/shared/proposal";
import { request } from "../lib/cloud";
import { Keys } from "./profile";
export function Assistant({
  plan,
  today,
  demo,
  revision,
  apply,
  busy,
}: {
  plan: Planner;
  today: string;
  demo: boolean;
  revision: number;
  apply: (p: Planner) => void;
  busy: boolean;
}) {
  const [text, type] = useState(""),
    [show, toggle] = useState(false),
    [waiting, wait] = useState(false),
    [error, report] = useState("");
  const [result, set] = useState<
    ReturnType<typeof preview> & { revision: number }
  >();
  const examples = [
    "Practice DSA for 30 minutes every weekday at 8 AM",
    "Schedule a morning walk tomorrow at 7 AM",
  ];
  async function processPrompt(prompt: string) {
    wait(true);
    report("");
    set(undefined);
    try {
      if (demo && !examples.includes(prompt))
        throw Error(
          "Choose a sample below, or log in to use your own Gemini key.",
        );
      const data = demo
        ? {
            message: "Sample proposal",
            actions: [
              prompt === examples[0]
                ? {
                    kind: "create",
                    area: 2,
                    plan: "DSA",
                    title: "Practice DSA",
                    date: today,
                    time: "08:00",
                    minutes: 30,
                    days: [1, 2, 3, 4, 5],
                  }
                : {
                    kind: "create",
                    area: 0,
                    plan: "Workout",
                    title: "Morning walk",
                    date: move(today, 1),
                    time: "07:00",
                    days: [],
                  },
            ],
          }
        : await request("/assistant", {
            prompt,
            today,
            revision,
            zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            now: new Date().toTimeString().slice(0, 5),
          });
      set({ ...preview(plan, proposals.parse(data), today), revision });
    } catch (e) {
      report((e as Error).message);
      if ((e as Error).message.includes("key")) toggle(true);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h2>Ask Kairo</h2>
      <button className="settings" onClick={() => toggle(!show)}>
        <Settings2 size={18} /> Gemini settings
      </button>
      {show && <Keys demo={demo} />}
      <p>
        {demo
          ? "Try a sample request to preview how planning works."
          : "Gemini receives your request, sections, active goal titles, clients, schedules and recent completions. Private notes and photos stay out."}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          processPrompt(text);
        }}
      >
        <textarea
          rows={3}
          aria-label="Your request"
          value={text}
          onChange={(e) => {
            type(e.target.value);
            set(undefined);
          }}
          placeholder="What should I plan or change?"
          required
          maxLength={3000}
          disabled={waiting}
        />
        <button className="primary" disabled={waiting || busy || !text.trim()}>
          <Sparkles size={18} />
          {waiting ? "Preparing…" : "Review request"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {!result &&
        examples.map((ex) => (
          <button
            key={ex}
            disabled={waiting}
            className="item"
            onClick={() => type(ex)}
          >
            {ex}
          </button>
        ))}
      {result && (
        <>
          <p>{result.message}</p>
          {result.changes.map((v, i) => (
            <div className="surface" key={i}>
              {v}
            </div>
          ))}
          {result.warnings.map((v) => (
            <p className="danger" key={v}>
              {v}
            </p>
          ))}
          {result.revision !== revision ? (
            <p role="alert">
              Your planner changed. Review again before applying.
            </p>
          ) : (
            !!result.changes.length && (
              <div className="split">
                <button className="secondary" onClick={() => set(undefined)}>
                  Cancel
                </button>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => apply(result.next)}
                >
                  Apply changes
                </button>
              </div>
            )
          )}
        </>
      )}
    </>
  );
}
