import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  type Goal,
  history,
  weekOf,
  move,
  asDate,
  monthDays,
} from "@kairo/shared/planner";
const short = (d: string) =>
  asDate(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export function Progress({
  goals,
  today,
  go,
}: {
  goals: Goal[];
  today: string;
  go: (d: string) => void;
}) {
  const [offset, set] = useState(0);
  const totals = useMemo(() => history(goals, today), [goals, today]);
  const get = (key: string) => {
    const n = totals.get(key) ?? { planned: 0, daily: 0, tasks: 0 };
    return { ...n, done: n.daily + n.tasks };
  };
  const all = get("all"),
    start = move(weekOf(today), offset * 7),
    dates = Array.from({ length: 7 }, (_, i) => move(start, i)),
    counts = dates.map(get);
  const max = Math.max(...counts.map((n) => n.planned), 1);
  const months = Array.from(totals.keys())
    .filter((k) => k.length === 7)
    .sort()
    .reverse();
  const sum = counts.reduce((s, n) => s + n.done, 0);
  return (
    <>
      <section className="surface">
        <small>All time</small>
        <h2 className="big">{all.done} completed</h2>
        <div className="split">
          <div>
            <strong>{all.daily}</strong> daily goals
          </div>
          <div>
            <strong>{all.tasks}</strong> scheduled
          </div>
        </div>
      </section>
      <section className="surface">
        <div className="line">
          <button aria-label="Previous week" onClick={() => set(offset - 1)}>
            <ChevronLeft />
          </button>
          <strong>
            {short(start)} – {short(dates[6])} · {dates[6].slice(0, 4)}
          </strong>
          <button
            aria-label="Next week"
            disabled={!offset}
            onClick={() => set(offset + 1)}
          >
            <ChevronRight />
          </button>
        </div>
        <h2>
          {sum} of {counts.reduce((s, n) => s + n.planned, 0)} done
        </h2>
        <div className="bars">
          {dates.map((d, i) => {
            const n = counts[i];
            return (
              <button
                key={d}
                disabled={d > today}
                aria-label={short(d) + " " + n.done + " of " + n.planned}
                onClick={() => go(d)}
              >
                <small>{d > today ? "–" : n.done + "/" + n.planned}</small>
                <i style={{ height: Math.max(3, (100 * n.planned) / max) }}>
                  <b
                    style={{ height: (100 * n.done) / (n.planned || 1) + "%" }}
                  />
                </i>
                {["M", "T", "W", "T", "F", "S", "S"][i]}
              </button>
            );
          })}
        </div>
        <small>
          Completed / planned through today. Tap a bar to review a day.
        </small>
      </section>
      <section>
        <h2>Monthly records</h2>
        {!months.length && <p>Your first scheduled day will appear here.</p>}
        {months.map((m) => {
          const n = get(m);
          return (
            <details key={m} className="surface">
              <summary>
                {asDate(m + "-01").toLocaleDateString("en", {
                  month: "long",
                  year: "numeric",
                })}
                <strong>
                  {n.done} / {n.planned}
                </strong>
              </summary>
              <p>
                {n.daily} daily goals · {n.tasks} scheduled tasks completed
              </p>
              {Array.from(totals.keys())
                .filter((k) => k.startsWith(m + "/"))
                .sort()
                .map((k) => {
                  const week = k.slice(8),
                    s = get(k),
                    last = move(week, 6);
                  return (
                    <button
                      className="line"
                      key={k}
                      onClick={() =>
                        set(
                          Math.round(
                            (Date.parse(week) - Date.parse(weekOf(today))) /
                              604800000,
                          ),
                        )
                      }
                    >
                      {short(week < m + "-01" ? m + "-01" : week)} –{" "}
                      {short(
                        [last, today, monthDays(m + "-01").at(-1)!].sort()[0],
                      )}
                      <strong>
                        {s.done}/{s.planned}
                      </strong>
                    </button>
                  );
                })}
            </details>
          );
        })}
      </section>
    </>
  );
}
