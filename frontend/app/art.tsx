export function Brand() {
  return (
    <strong className="brand" aria-label="KAIRO">
      <svg viewBox="0 0 42 32" width="39" fill="currentColor" aria-hidden>
        <path d="M8 1H19L11 31H0ZM30 1H42L24 16L35 31H22L13 17Z" />
      </svg>
      <span>airo</span>
    </strong>
  );
}
export function Art({ area }: { area: number }) {
  const color = [
    ["#ffe1aa", "#f58463"],
    ["#ffbaca", "#eb5e84"],
    ["#ffedae", "#8bc3ff"],
    ["#fff3b5", "#ff9a38"],
  ][area];
  return (
    <svg className="art" viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id={"a" + area} x2="0" y2="1">
          <stop stopColor={color[0]} />
          <stop offset="1" stopColor={color[1]} />
        </linearGradient>
      </defs>
      <g fill={"url(#a" + area + ")"}>
        {area === 0 ? (
          <>
            <rect x="1" y="17" width="38" height="6" rx="3" />
            {[5, 11, 25, 31].map((x) => (
              <rect
                key={x}
                x={x}
                y={x === 11 || x === 25 ? 7 : 11}
                width="5"
                height={x === 11 || x === 25 ? 26 : 18}
                rx="2"
                stroke="#703948"
                strokeWidth=".55"
              />
            ))}
          </>
        ) : area === 1 ? (
          <>
            {[-62, 62, -31, 31, 0].map((r) => (
              <path
                key={r}
                transform={"rotate(" + r + " 20 32)"}
                d="M20 33Q6 20 20 5Q34 20 20 33"
                stroke="#a5436d"
                strokeWidth=".7"
              />
            ))}
          </>
        ) : area === 2 ? (
          <>
            <path d="M3 10Q11 6 20 11Q29 6 37 10V32Q29 29 20 34Q11 29 3 32Z" />
            <path
              d="M6 12Q14 10 19 14V30Q12 26 6 28ZM34 12Q26 10 21 14V30Q28 26 34 28Z"
              fill="#203953"
            />
          </>
        ) : (
          <>
            <path
              d="M5 17V12L28 5V16"
              fill="none"
              stroke="#ffe6a0"
              strokeWidth="3"
            />
            <rect x="4" y="12" width="32" height="22" rx="5" />
            <rect x="7" y="15" width="26" height="16" rx="3" fill="#203953" />
            <rect x="23" y="20" width="15" height="7" rx="3" />
            <circle cx="27" cy="23.5" r="1.5" fill="#624433" />
          </>
        )}
      </g>
    </svg>
  );
}
