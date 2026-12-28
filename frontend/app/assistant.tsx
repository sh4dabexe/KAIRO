import { useState, useRef, useEffect } from "react";
import {
  Settings2,
  Sparkles,
  ArrowUpRight,
  LoaderCircle,
  CalendarCheck,
  TriangleAlert,
  Check,
  ChevronDown,
  LockKeyhole,
} from "lucide-react";
import { Planner } from "@kairo/shared/planner";
import {
  preview,
  proposals,
  quickSchedule,
  schedulingOnly,
} from "@kairo/shared/proposal";
import { request } from "../lib/cloud";
import { Keys } from "./profile";
export function Assistant({
  plan,
  today,
  revision,
  apply,
  busy,
}: {
  plan: Planner;
  today: string;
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
    "Sleep today at 9 pm",
    "Practice DSA for 30 minutes every weekday at 8 am",
    "Schedule a morning walk tomorrow at 7 am",
  ];
  const review = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (result) review.current?.focus();
  }, [result]);
  function update(value: string) {
    type(value);
    report("");
    set(undefined);
  }
  async function processPrompt(prompt: string) {
    if (waiting || busy || !prompt.trim()) return;
    wait(true);
    report("");
    set(undefined);
    try {
      const local = quickSchedule(prompt, today);
      const data =
        local ??
        (await request("/assistant", {
          prompt,
          today,
          revision,
          zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          now: new Date().toTimeString().slice(0, 5),
        }));
      const checked = proposals.safeParse(data);
      if (!checked.success)
        throw Error("This schedule couldn’t be read. Try one task at a time.");
      const draft = preview(plan, checked.data, today);
      set({ ...draft, revision });
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Check your connection and try again.";
      report(message);
      if (/connect your gemini key|invalid api key/i.test(message))
        toggle(true);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h2 className="assistantHeading">
        <Sparkles size={22} />
        Ask Kairo
      </h2>
      <p className="promptHint">
        Schedule a task or move one to a new time. You’ll review the changes
        first.
      </p>
      {!result ? (
        <>
          <form
            aria-busy={waiting}
            onSubmit={(e) => {
              e.preventDefault();
              processPrompt(text);
            }}
          >
            <textarea
              rows={3}
              ref={field}
              aria-label="Your request"
              autoCapitalize="sentences"
              value={text}
              onChange={(e) => update(e.target.value)}
              placeholder="What do you want to do, and when?"
              required
              maxLength={3000}
              disabled={waiting}
            />
            <button
              className="primary"
              disabled={waiting || busy || !text.trim()}
            >
              {waiting ? (
                <LoaderCircle className="spinner" size={19} />
              ) : (
                <CalendarCheck size={19} />
              )}
              <span aria-live="polite">
                {waiting ? "Preparing schedule…" : "Review schedule"}
              </span>
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
          {!waiting && (
            <div className="suggestions">
              <strong>Try an example</strong>
              {examples.map((ex) => (
                <button
                  className="example"
                  key={ex}
                  onClick={() => {
                    update(ex);
                    field.current?.focus();
                  }}
                >
                  {ex}
                  <ArrowUpRight size={16} />
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div tabIndex={-1} ref={review} className="review">
          <strong>
            {result.changes.length
              ? "Proposed changes"
              : result.message || schedulingOnly}
          </strong>
          <p className="quote">{text}</p>
          {result.changes.map((change, i) => {
            const [title, ...details] = change.split(" · ");
            return (
              <div className="surface proposed" key={i}>
                <CalendarCheck size={20} />
                <div>
                  <strong>{title}</strong>
                  <p>{details.join(" · ")}</p>
                </div>
              </div>
            );
          })}
          {result.warnings.map((v) => (
            <p role="alert" key={v}>
              <TriangleAlert size={16} /> {v}
            </p>
          ))}
          {result.revision !== revision && (
            <p role="alert">Your plan changed. Review the request again.</p>
          )}
          <div className="split">
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                set(undefined);
                requestAnimationFrame(() => field.current?.focus());
              }}
            >
              Edit request
            </button>
            {!!result.changes.length && result.revision === revision && (
              <button
                className="primary"
                disabled={busy}
                onClick={() => apply(result.next)}
              >
                <Check size={17} />
                {busy ? "Saving…" : "Apply changes"}
              </button>
            )}
          </div>
        </div>
      )}
      <div className="assistantFoot">
        <button
          className="settings"
          aria-expanded={show}
          onClick={() => toggle(!show)}
        >
          <Settings2 size={17} />
          Gemini settings <ChevronDown size={17} />
        </button>
        {show && <Keys />}
        <small>
          <LockKeyhole size={14} />
          {
            "Simple schedules stay on this device until applied. For other requests Gemini sees your prompt, sections, active titles and schedules. Photos and saved notes stay private."
          }
        </small>
      </div>
    </>
  );
}
