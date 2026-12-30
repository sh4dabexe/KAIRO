import { useRef, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { asDate, iso, monthDays } from "@kairo/shared/planner";

export function DateField({
  label,
  value,
  today,
  disabled,
  change,
}: {
  label: string;
  value: string;
  today: string;
  disabled: boolean;
  change: (date: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState(value || today);
  const [open, setOpen] = useState(false);
  const date = asDate(page);
  const text = value
    ? asDate(value).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Choose date";
  function shift(n: number) {
    const next = asDate(page);
    next.setDate(1);
    next.setMonth(next.getMonth() + n);
    if (next.getFullYear() >= 1000 && next.getFullYear() <= 9999)
      setPage(iso(next));
  }
  function choose(day: string) {
    dialog.current?.close();
    change(day);
  }
  return (
    <div className="clockField dateField">
      <span>{label}</span>
      <button
        type="button"
        className="timeValue"
        aria-haspopup="dialog"
        disabled={disabled}
        aria-label={label + ", " + text}
        onClick={() => {
          setPage(value || today);
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        {text}
        <CalendarDays size={17} />
      </button>
      <dialog
        className="clockSheet dateSheet"
        ref={dialog}
        aria-label={"Choose " + label.toLowerCase()}
        onClose={() => setOpen(false)}
        onCancel={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        {open && (
          <div className="dateBody">
            <div className="dateHead">
              <button
                type="button"
                aria-label="Previous year"
                onClick={() => shift(-12)}
              >
                <ChevronsLeft size={18} />
              </button>
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shift(-1)}
              >
                <ChevronLeft size={20} />
              </button>
              <strong aria-live="polite">
                {date.toLocaleDateString("en", {
                  month: "short",
                  year: "numeric",
                })}
              </strong>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => shift(1)}
              >
                <ChevronRight size={20} />
              </button>
              <button
                type="button"
                aria-label="Next year"
                onClick={() => shift(12)}
              >
                <ChevronsRight size={18} />
              </button>
            </div>
            <div className="grid">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
                <small key={day}>{day}</small>
              ))}
              {monthDays(page).map((d, i) => (
                <button
                  type="button"
                  key={d}
                  className={value === d ? "chosen" : ""}
                  aria-label={asDate(d).toLocaleDateString("en-GB", {
                    dateStyle: "full",
                  })}
                  aria-pressed={d === value}
                  aria-current={d === today ? "date" : undefined}
                  style={{
                    gridColumnStart:
                      i === 0 ? asDate(d).getDay() + 1 : undefined,
                  }}
                  onClick={() => choose(d)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="clockActions">
              <button type="button" onClick={() => choose("")}>
                Clear
              </button>
              <button type="button" onClick={() => dialog.current?.close()}>
                Cancel
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => choose(today)}
              >
                Today
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
