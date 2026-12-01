export default function LevelRing({ level, xp, xpCurrent, xpNext, isMaxLevel }) {
  const r = 52
  const c = 2 * Math.PI * r
  const pct = isMaxLevel
    ? 1
    : Math.min(1, Math.max(0, (xp - xpCurrent) / (xpNext - xpCurrent)))
  const label = isMaxLevel
    ? `Level ${level}, maximum level reached at ${xp} XP`
    : `Level ${level}, ${xp} of ${xpNext} XP`
  return (
    <div className="ring" role="img" aria-label={label}>
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r={r} className="ring-track" />
        <circle
          cx="60" cy="60" r={r}
          className="ring-fill"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <div className="ring-text">
        <span className="ring-level">{level}</span>
        <span className="ring-sub">level</span>
      </div>
    </div>
  )
}