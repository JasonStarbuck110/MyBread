import { useEffect, useState } from 'react'
import { fetchAchievements } from '../achievementsApi'
import Icon from '../../shared/icons'

export default function Achievements({ token }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    const loadAchievements = async () => {
      try {
        const result = await fetchAchievements(token)
        if (!Array.isArray(result.achievements)) {
          throw new Error('Invalid achievements response')
        }
        if (!cancelled) setData(result)
      } catch (requestError) {
        if (!cancelled) setError(requestError.message)
      }
    }

    loadAchievements()

    return () => {
      cancelled = true
    }
  }, [token])

  const achievements = data?.achievements ?? []

  return (
    <>
      <header className="page-head">
        <h1>Achievements</h1>
        <p>
          {data
            ? `${data.earnedCount} of ${data.totalCount} earned`
            : error ? 'Achievements could not load.' : 'Loading achievements…'}
        </p>
      </header>
      {error && <p role="alert" className="alert">{error}</p>}
      {!error && data && achievements.length === 0 && (
        <p className="empty">No achievements are available yet.</p>
      )}
      {!error && achievements.length > 0 && (
        <div className="badges">
          {achievements.map((achievement) => (
            <div key={achievement.id} className={achievement.earned ? 'badge earned' : 'badge'}>
              <div className="badge-dot" aria-hidden="true">
                <Icon name={achievement.earned ? 'badge' : 'lock'} size={20} />
              </div>
              <strong>{achievement.name}</strong>
              <span className="muted">{achievement.description}</span>
              {!achievement.earned && achievement.progress > 0 && achievement.requirementValue > 0 && (
                <div className="badge-progress" aria-hidden="true">
                  <span style={{ width: `${Math.min(100, (achievement.progress / achievement.requirementValue) * 100)}%` }} />
                </div>
              )}
              <div className="badge-foot">
                <span>
                  {achievement.earned
                    ? 'Earned'
                    : achievement.progress > 0
                      ? `${achievement.progress} of ${achievement.requirementValue}`
                      : 'Not started'}
                </span>
                {achievement.bonusExp > 0 && <span className="reward">+{achievement.bonusExp} XP</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}