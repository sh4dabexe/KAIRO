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
import { reviewTasks } from "@kairo/shared/proposal";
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
    Awaited<ReturnType<typeof reviewTasks>> & { revision: number }
  >();
  const [progress, track] = useState({ processed: 0, total: 0 });

  const examples = [
    "Submit assignment on 1 Jan\nWalk tomorrow at 7 am\nMid sem 15 Feb",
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
      const draft = await reviewTasks(
        plan,
        prompt,
        today,
        (line) =>
          request("/assistant", {
            prompt: line,
            today,
            revision,
            zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            now: new Date().toTimeString().slice(0, 5),
          }),
        (processed, total) => track({ processed, total }),
      );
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
        Add or move tasks, one per line. Include a date or time for each. You’ll
        review each change before saving.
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
              rows={4}
              ref={field}
              aria-label="Your request"
              autoCapitalize="sentences"
              value={text}
              onChange={(e) => update(e.target.value)}
              placeholder={
                "File submission on 1 Jan\nGhumne jana on 28 Feb\nMid sem 15 Feb"
              }
              required
              maxLength={3000}
              disabled={waiting}
            />
            <button
              className="primary"
              aria-busy={waiting}
              disabled={waiting || busy || !text.trim()}
            >
              {waiting ? (
                <LoaderCircle className="spinner" size={19} />
              ) : (
                <CalendarCheck size={19} />
              )}
              <span aria-live="polite">
                {waiting
                  ? progress.total > 1
                    ? `Reviewed ${progress.processed} of ${progress.total}`
                    : "Preparing schedule…"
                  : "Review schedule"}
              </span>
              {waiting && progress.total > 1 && (
                <progress
                  aria-label="Tasks reviewed"
                  value={progress.processed}
                  max={progress.total}
                />
              )}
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
            {result.total > 1
              ? result.count + " of " + result.total + " requests ready"
              : "Proposed changes"}
          </strong>
          {result.total === 1 && <p className="quote">{text}</p>}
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
          {result.skipped.length > 0 && (
            <strong>Needs attention · Won’t be saved</strong>
          )}
          {result.skipped.map((v, i) => (
            <p role="alert" key={i}>
              {v}
            </p>
          ))}
          {result.warnings.map((v, i) => (
            <p role="alert" key={i}>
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
                aria-busy={busy}
                disabled={busy}
                onClick={() => apply(result.next)}
              >
                <Check size={17} />
                {busy
                  ? "Saving…"
                  : result.skipped.length
                    ? "Apply ready only"
                    : "Apply changes"}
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
