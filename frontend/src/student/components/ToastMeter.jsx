import { useId } from 'react'

// A slice of bread that toasts from the bottom up as XP accrues toward the next level.
const SLICE = 'M24 116c-6 0-9-3-9-9l2-47C7 54 4 45 4 35 4 15 20 6 38 6c10 0 17 4 22 10 5-6 12-10 22-10 18 0 34 9 34 29 0 10-3 19-13 25l2 47c0 6-3 9-9 9Z'
const PORES = [[38, 44, 2.2], [56, 36, 1.6], [80, 48, 2], [44, 70, 1.8], [72, 76, 2.4], [52, 96, 1.6], [86, 98, 2], [30, 92, 1.4]]

export default function ToastMeter({ level, xp, xpCurrent, xpNext, isMaxLevel }) {
  const id = useId().replaceAll(':', '')
  const pct = isMaxLevel ? 1 : Math.min(1, Math.max(0, (xp - xpCurrent) / (xpNext - xpCurrent)))
  const top = 6, bottom = 116
  const fillHeight = (bottom - top) * pct
  const label = isMaxLevel
    ? `Level ${level}, maximum level reached at ${xp} XP`
    : `Level ${level}. ${xp - xpCurrent} of ${xpNext - xpCurrent} XP toward level ${level + 1}.`

  return (
    <figure className="toast-meter" role="img" aria-label={label}>
      <svg viewBox="0 0 120 122" aria-hidden="true">
        <defs>
          <clipPath id={`slice-${id}`}><path d={SLICE} /></clipPath>
          <linearGradient id={`toast-${id}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#c9782f" />
            <stop offset="1" stopColor="#f2b04a" />
          </linearGradient>
        </defs>
        <path d={SLICE} fill="#fff6f0" />
        <g clipPath={`url(#slice-${id})`}>
          <rect
            className="toast-fill"
            x="0"
            y={bottom - fillHeight}
            width="120"
            height={fillHeight}
            fill={`url(#toast-${id})`}
            style={{ transformOrigin: `60px ${bottom}px` }}
          />
          {PORES.map(([cx, cy, r], i) => (
            <ellipse key={i} cx={cx} cy={cy} rx={r * 1.4} ry={r} fill="#8a4b2a" opacity="0.12" />
          ))}
        </g>
        <path d={SLICE} fill="none" stroke="#8a4b2a" strokeWidth="5" strokeLinejoin="round" />
      </svg>
      <figcaption className="toast-meter-text" aria-hidden="true">
        <span className="toast-meter-level">{level}</span>
        <span className="toast-meter-sub">level</span>
      </figcaption>
    </figure>
  )
}
