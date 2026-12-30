import { useRef, useState, type PointerEvent } from "react";
import { Clock3, Minus, Plus } from "lucide-react";

const pad = (n: number) => String(n).padStart(2, "0");
export function ClockField({
  value,
  change,
}: {
  value: string;
  change: (time: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [hour, H] = useState(0),
    [minute, M] = useState(0),
    [minutes, mode] = useState(false);
  const h = Number(value.slice(0, 2));
  const angle = minutes ? minute * 6 : (hour % 12) * 30;
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    start: number;
    tick: number;
    moved: boolean;
  } | null>(null);
  function rotate(e: PointerEvent<HTMLDivElement>) {
    const grip = drag.current;
    if (!grip || grip.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 4)
      grip.moved = true;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2;
    if (Math.hypot(x, y) < rect.width * 0.1) return;
    const steps = minutes ? 60 : 12;
    const tick =
      !grip.moved && grip.tick >= 0
        ? grip.tick * (minutes ? 5 : 1)
        : Math.round((Math.atan2(x, -y) / (2 * Math.PI) + 1) * steps) % steps;
    if (minutes) M(tick);
    else H((h) => h - (h % 12) + tick);
    return true;
  }
  function save(time: string) {
    dialog.current?.close();
    change(time);
  }
  return (
    <div className="clockField">
      <span>Time</span>
      <button
        type="button"
        className="timeValue"
        aria-haspopup="dialog"
        aria-label={"Time, " + (value || "optional")}
        onClick={() => {
          H(value ? h : new Date().getHours());
          M(value ? Number(value.slice(3)) : 0);
          mode(false);
          dialog.current?.showModal();
        }}
      >
        {value
          ? pad(h % 12 || 12) + value.slice(2) + (h >= 12 ? " PM" : " AM")
          : "Optional"}{" "}
        <Clock3 size={18} />
      </button>
      <dialog
        ref={dialog}
        className="clockSheet"
        aria-label="Choose time"
        onCancel={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="clockBody">
          <div className="clockRead">
            <button
              type="button"
              aria-label="Hours"
              aria-pressed={!minutes}
              onClick={() => mode(false)}
            >
              {pad(hour % 12 || 12)}
            </button>
            :
            <button
              type="button"
              aria-label="Minutes"
              aria-pressed={minutes}
              onClick={() => mode(true)}
            >
              {pad(minute)}
            </button>
            {["AM", "PM"].map((p, i) => (
              <button
                type="button"
                key={p}
                aria-pressed={Math.floor(hour / 12) === i}
                onClick={() => H((hour % 12) + i * 12)}
              >
                {p}
              </button>
            ))}
          </div>
          <div
            className="dial"
            role="group"
            aria-label={minutes ? "Select minutes" : "Select hour"}
            onPointerDown={(e) => {
              if (e.button !== 0 || drag.current) return;
              const button = (e.target as HTMLElement).closest("button");
              drag.current = {
                id: e.pointerId,
                x: e.clientX,
                y: e.clientY,
                start: minutes ? minute : hour,
                tick: Number(button?.dataset.tick ?? -1),
                moved: false,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
              rotate(e);
            }}
            onPointerMove={rotate}
            onPointerUp={(e) => {
              if (drag.current?.id !== e.pointerId) return;
              const picked = rotate(e);
              drag.current = null;
              if (picked && !minutes) mode(true);
            }}
            onLostPointerCapture={(e) => {
              if (drag.current?.id === e.pointerId) {
                (minutes ? M : H)(drag.current.start);
                drag.current = null;
              }
            }}
          >
            <i
              className={minutes && minute % 5 ? "precise" : ""}
              style={{ transform: "rotate(" + angle + "deg)" }}
            />
            {Array.from({ length: 12 }, (_, i) => {
              const n = minutes ? i * 5 : i || 12;
              return (
                <button
                  key={i}
                  data-tick={i}
                  type="button"
                  aria-label={n + (minutes ? " minutes" : " o’clock")}
                  aria-pressed={minutes ? minute === n : hour % 12 === i}
                  style={{
                    left: 50 + 41 * Math.sin((i * Math.PI) / 6) + "%",
                    top: 50 - 41 * Math.cos((i * Math.PI) / 6) + "%",
                  }}
                  onClick={(event) => {
                    if (event.detail > 0) return;
                    if (minutes) M(n);
                    else {
                      H(hour - (hour % 12) + i);
                      mode(true);
                    }
                  }}
                >
                  {minutes ? pad(n) : n}
                </button>
              );
            })}
          </div>
          <div className="clockStep">
            <button
              type="button"
              aria-label="Decrease one minute"
              onClick={() => {
                M((minute + 59) % 60);
                mode(true);
              }}
            >
              <Minus size={17} />
            </button>
            <span>{minutes ? "Drag for minutes" : "Drag for hours"}</span>
            <button
              type="button"
              aria-label="Increase one minute"
              onClick={() => {
                M((minute + 1) % 60);
                mode(true);
              }}
            >
              <Plus size={17} />
            </button>
          </div>
          <div className="clockActions">
            <button type="button" onClick={() => save("")}>
              Clear
            </button>
            <button type="button" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => save(pad(hour) + ":" + pad(minute))}
            >
              Set time
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
