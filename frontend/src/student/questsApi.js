async function request(path, token, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${token}`
    }
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || 'Could not load daily quests.')
  }
  return data
}

export function fetchDailyQuests(token) {
  return request('/api/quests', token, { cache: 'no-store' })
}

export function recordLessonReview(token, lessonId, sectionIndex) {
  return request('/api/quests/lesson-review', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lessonId, sectionIndex })
  })
}

export function claimDailyQuest(token, questId, dayKey) {
    return request(
        `/api/quests/claim/${encodeURIComponent(questId)}`,
        token,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ dayKey })
        }
    )
}