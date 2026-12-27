import { useState, useEffect } from "react";
import { Timer, Pause, Play, RotateCcw } from "lucide-react";
export function FocusTimer({
  title,
  minutes,
}: {
  title: string;
  minutes: number;
}) {
  const [end, setEnd] = useState(0),
    [left, remaining] = useState(minutes * 60),
    [started, start] = useState(false);
  useEffect(() => {
    if (!end) return;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      remaining(seconds);
      if (!seconds) setEnd(0);
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [end]);
  function reset() {
    setEnd(0);
    remaining(minutes * 60);
    start(false);
  }
  const label = end ? "Pause" : started ? "Resume" : "Start";
  return (
    <div className="timer">
      {left > 0 ? (
        <button
          aria-label={label + " timer for " + title}
          onClick={() => {
            start(true);
            setEnd(end ? 0 : Date.now() + left * 1000);
          }}
        >
          {end ? (
            <Pause size={16} />
          ) : started ? (
            <Play size={16} />
          ) : (
            <Timer size={18} />
          )}
          {started && (
            <small>
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </small>
          )}
        </button>
      ) : (
        <small role="status">Time’s up</small>
      )}
      {started && !end && (
        <button aria-label="Reset timer" onClick={reset}>
          <RotateCcw size={15} />
        </button>
      )}
    </div>
  );
}
