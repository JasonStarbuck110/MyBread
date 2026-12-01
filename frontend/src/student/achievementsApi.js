export async function fetchAchievements(token) {
  const response = await fetch('/api/achievements', {
    headers: {
      Authorization: `Bearer ${token}`
    },
    cache: 'no-store'
  })

  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.error || 'Could not load achievements.')
  }
  return data
}
