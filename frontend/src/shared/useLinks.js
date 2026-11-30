import { useEffect, useState } from 'react'

export function useLinks(token) {
  const [result, setResult] = useState({
    token: null,
    links: [],
    error: ''
  })

  // Load links whenever session changes
  useEffect(() => {
    if (!token) return

    const controller = new AbortController()

    async function loadLinks() {
      try {
        const response = await fetch('/api/links', {
          headers: {
            Authorization: `Bearer ${token}`
          },
          signal: controller.signal
        })

        const data = await response.json()
        if (!response.ok) {
          throw new Error(data.error || 'Could not load links.')
        }

        if (!Array.isArray(data.links)) {
          throw new Error('Invalid links response.')
        }

        if (!controller.signal.aborted) {
          setResult({
            token,
            links: data.links,
            error: ''
          })
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setResult({
            token,
            links: [],
            error: err.message
          })
        }
      }
    }

    loadLinks()

    // Cancel pending requests if session changes/ends
    return () => controller.abort()
  }, [token])

  // Hide data from previous session
  const current = token && result.token === token ? result : { links: [], error: '' }
  const links = current.links
  const error = current.error
  const loading = Boolean(token) && result.token !== token

  // Teachers can create links
  async function addLink({ title, url }) {
    const response = await fetch('/api/links', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ title, url })
    })

    const data = await response.json()
    if (!response.ok) {
      throw new Error(data.error || 'Could not add link.')
    }

    setResult(previous => {
      if (previous.token !== token) return previous

      return {
        ...previous,
        links: [data.link, ...previous.links]
      }
    })

    return data.link
  }

  // Teacher can remove link
  async function removeLink(id) {
    const response = await fetch(
      `/api/links/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    )

    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.error || 'Could not remove link.')
    }

    setResult(previous => {
      if (previous.token !== token) return previous

      return {
        ...previous,
        links: previous.links.filter(link => link.id !== id)
      }
    })
  }

  return [links, addLink, removeLink, error, loading]
}

// Distinguish YouTube videos from regular links
export const linkKind = (url) => /youtube\.com|youtu\.be/i.test(url) ? 'Video' : 'Website'