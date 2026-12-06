import VerifyEmail from './shared/VerifyEmail'
import { useEffect, useState } from 'react'
import './shared/shared.css'
import Login from './shared/Login'
import Landing from './shared/Landing'
import StudentApp from './student/StudentApp'
import TeacherApp from './teacher/TeacherApp'
import ResetPassword from './shared/ResetPassword'

async function parseApiResponse(response, fallbackMessage) {
  const body = await response.text()
  var data
  try {
    data = body ? JSON.parse(body) : {}
  } catch {
    throw new Error(`${fallbackMessage} (HTTP ${response.status}: invalid server response)`)
  }
  if (!response.ok) {
    throw new Error(data.error || `${fallbackMessage} (HTTP ${response.status})`)
  }
  return data
}

// Prevent duplicate refresh requests
var refreshInFlight = null

async function refreshRememberedSession() {
  if (!refreshInFlight) {
    refreshInFlight = fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'same-origin'
    })
      .then(async (response) => {
        // No saved session exists or the cookie has expired.
        if (response.status === 401) {
          return null
        }

        return parseApiResponse(
          response,
          'Unable to restore remembered session.'
        )
      })
      .finally(() => {
        refreshInFlight = null
      })
  }

  return refreshInFlight
}


// Check if access token expires within 10 min
function tokenExpiresSoon(token) {
  try {
    const payload = token.split('.')[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/')

    const decoded = JSON.parse(atob(payload))
    if (typeof decoded.exp !== 'number') {
      return true
    }

    const expiresAt = decoded.exp * 1000
    const tenMinutes = 10 * 60 * 1000

    return expiresAt - Date.now() <= tenMinutes
  } catch {
    return true
  }
}

// Which public screen a signed-out visitor sees for a given path
function publicViewFor(pathname) {
  if (pathname === '/login' || pathname === '/join-class') return 'login'
  if (pathname === '/signup') return 'signup'
  return 'landing'
}

export default function App() {
  const [publicView, setPublicView] = useState(() => publicViewFor(window.location.pathname))
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [checkingAuth, setCheckingAuth] = useState(true)

  // Renew remembered session before access token
  useEffect(() => {
    // Ordinary logins are not automatically renewed
    if (!user || !token || sessionStorage.getItem('mybread_remembered') !== '1') return undefined

    var cancelled = false

    const renewIfNeeded = async () => {
      if (cancelled || !tokenExpiresSoon(token)) {
        return
      }

      try {
        const data = await refreshRememberedSession()
        if (cancelled) return

        if (!data) {
          sessionStorage.removeItem('mybread_remembered')
          return
        }

        // Remembered session expired or was revoked
        if (!data?.token || !data?.user) {
          sessionStorage.removeItem('mybread_token')
          sessionStorage.removeItem('mybread_remembered')

          setUser(null)
          setToken(null)
          return
        }

        // Store replacement token
        sessionStorage.setItem('mybread_token', data.token)

        setToken(data.token)
        setUser(data.user)
      } catch (error) {
        console.warn('Unable to renew remembered session:', error)
      }
    }

    // Check every minute
    const interval = window.setInterval(() => {
      void renewIfNeeded()
    }, 60 * 1000)

    // Check when returning to background tab
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void renewIfNeeded()
      }
    }

    document.addEventListener(
      'visibilitychange',
      onVisibilityChange
    )

    // Check if existing token is about to expire
    void renewIfNeeded()

    return () => {
      cancelled = true
      window.clearInterval(interval)

      document.removeEventListener(
        'visibilitychange',
        onVisibilityChange
      )
    }
  }, [user, token])

  // Keep the public screen in step with the browser's back and forward buttons
  useEffect(() => {
    const onPopState = () => setPublicView(publicViewFor(window.location.pathname))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // Once signed in, drop /login or /signup from the address bar
  useEffect(() => {
    if (user && (window.location.pathname === '/login' || window.location.pathname === '/signup')) {
      window.history.replaceState(null, '', '/')
    }
  }, [user])

  const navigatePublic = (path, { replace = false } = {}) => {
    if (path !== window.location.pathname) {
      window.history[replace ? 'replaceState' : 'pushState'](null, '', path)
    }
    setPublicView(publicViewFor(path))
    if (!replace) window.scrollTo(0, 0)
  }

  useEffect(() => {
    var cancelled = false

    async function restoreSession() {
      const savedToken = sessionStorage.getItem('mybread_token')

      // Try normal access token for tab
      if (savedToken) {
        try {
          const response = await fetch('/api/auth/me', {
            headers: {
              Authorization: `Bearer ${savedToken}`
            }
          })

          const data = await parseApiResponse(
            response,
            'Session expired.'
          )

          if (!cancelled) {
            setToken(savedToken)
            setUser(data.user)
            setCheckingAuth(false)
          }

          return
        } catch {
          // Expired/invalid access tokens cannot be reused
          sessionStorage.removeItem('mybread_token')
        }
      }

      // Try remembered cookie if no usable access token
      try {
        const data = await refreshRememberedSession()
        if (cancelled || !data) {
          return
        }

        if (!data.token || !data.user) {
          throw new Error('Invalid session restoration response.')
        }

        sessionStorage.setItem('mybread_token', data.token) // Save restored access token
        sessionStorage.setItem('mybread_remembered', '1') // Mark as remembered session

        setToken(data.token)
        setUser(data.user)
      } catch (error) {
        console.warn('Unable to restore remembered session:', error)
      } finally {
        if (!cancelled) {
          setCheckingAuth(false)
        }
      }
    }

    restoreSession()

    return () => {
      cancelled = true
    }
  }, [])

  const handleLogin = async ({ email, password, rememberMe = false }) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ email, password, rememberMe })
    })

    const data = await parseApiResponse(response, 'Login failed. Please try again.')
    if (!data.token || !data.user) {
      throw new Error('The server returned an invalid login response.')
    }

    if (rememberMe) {
      sessionStorage.setItem('mybread_remembered', '1')
    } else {
      sessionStorage.removeItem('mybread_remembered')
    }

    sessionStorage.setItem('mybread_token', data.token)
    setToken(data.token)
    setUser(data.user)
  }

  const handleGoogleLogin = async (credential, rememberMe = false) => {
    const response = await fetch('/api/auth/google', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential, rememberMe })
    })

    const data = await parseApiResponse(response, 'Google sign-in failed. Please try again.')
    if (!data.token || !data.user) {
      throw new Error('The server returned an invalid Google login response.')
    }

    if (rememberMe) {
      sessionStorage.setItem('mybread_remembered', '1')
    } else {
      sessionStorage.removeItem('mybread_remembered')
    }

    sessionStorage.setItem('mybread_token', data.token)
    setToken(data.token)
    setUser(data.user)
  }

  const handleSignup = async ({ name, email, password }) => {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, role: 'student' })
    })
    const data = await response.json()
    if (!response.ok) {
      throw new Error(data.error || 'Registration failed. Please try again.')
    }

    return data;
  }

  //Revoke session remembered/access token
  const logout = async () => {
    try {
      // Revoke remembered token
      if (refreshInFlight) {
        await refreshInFlight.catch(() => null)
      }

      // Revoke remembered session.
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin'
      })

      if (!response.ok) {
        throw new Error('Unable to revoke the current session.')
      }

      // Discard short lived access tokens
      sessionStorage.removeItem('mybread_token')
      sessionStorage.removeItem('mybread_remembered')

      // Clear authentication info
      setUser(null)
      setToken(null)
    } catch (error) {
      console.error('Logout failed:', error)
      window.alert(
        'Could not complete logout. Check your connection and try again.'
      )
    }
  }

  if (window.location.pathname === '/verify-email') {
    return <VerifyEmail />
  }

  if (window.location.pathname === '/reset-password') {
    return <ResetPassword />
  }

  if (checkingAuth) {
    return <p className="app-loading" role="status">Signing you in…</p>
  }
  if (!user) {
    if (publicView === 'landing') {
      return <Landing onNavigate={navigatePublic} />
    }

    const onJoinPage = window.location.pathname === '/join-class'
    return (
      <Login
        key={publicView}
        initialMode={publicView}
        onLogin={handleLogin}
        onSignup={handleSignup}
        onGoogleLogin={handleGoogleLogin}
        onModeChange={onJoinPage ? undefined : (mode) => navigatePublic(`/${mode}`, { replace: true })}
        onHome={() => navigatePublic('/')}
      />
    )
  }
  if (user.role === 'teacher') {
    return <TeacherApp user={user} token={token} onLogout={logout} />
  }

  const joinCode = window.location.pathname === '/join-class' ? (new URLSearchParams(window.location.search).get('code') || '').trim().toUpperCase() : ''
  const initialJoinCode = /^[A-F0-9]{8}$/.test(joinCode) ? joinCode : ''

  return (
    <StudentApp
      user={user}
      token={token}
      onLogout={logout}
      initialJoinCode={initialJoinCode}
    />
  )
}