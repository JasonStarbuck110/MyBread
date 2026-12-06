import { useEffect, useRef, useState } from 'react'
import logo from '../assets/logo.png'
import './login.css'

function EyeIcon({ slashed }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {slashed && <path d="M4 4l16 16" />}
    </svg>
  )
}

function CheckCircle() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <circle className="hint-bg" cx="9" cy="9" r="9" />
      <path d="M5.2 9.3l2.4 2.4 5.2-5.6" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// Google Identity Services renders its own button; the token is then sent to MyBread.
function GoogleSignInButton({ onCredential, onError, isSignup }) {
  const containerRef = useRef(null)
  const credentialRef = useRef(onCredential)
  const errorRef = useRef(onError)
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

  useEffect(() => { credentialRef.current = onCredential }, [onCredential])
  useEffect(() => { errorRef.current = onError }, [onError])

  useEffect(() => {
    if (!clientId) return undefined
    var active = true
    const src = 'https://accounts.google.com/gsi/client'

    let renderedWidth = 0
    const renderGoogle = (onlyIfWidthChanged = false) => {
      if (!active || !containerRef.current || !window.google?.accounts?.id) return
      const available = containerRef.current.parentElement?.clientWidth || 360
      const width = Math.max(200, Math.min(360, Math.floor(available)))
      if (onlyIfWidthChanged && width === renderedWidth) return
      renderedWidth = width
      window.google.accounts.id.initialize({
        client_id: clientId,
        ux_mode: 'popup',
        auto_select: false,
        callback: ({ credential }) => {
          if (!active) return
          if (!credential) {
            errorRef.current('Google did not return a sign-in credential.')
            return
          }
          credentialRef.current(credential)
        }
      })
      containerRef.current.replaceChildren()
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: isSignup ? 'signup_with' : 'signin_with',
        width
      })
    }

    const onLoad = () => renderGoogle()
    const onErrorLoading = () => {
      if (active) errorRef.current('Could not load Google Sign-In. Try again or use your email.')
    }

    var script = document.querySelector('script[data-mybread-google-signin]') ||
      document.querySelector(`script[src="${src}"]`)
    if (!script) {
      script = document.createElement('script')
      script.src = src
      script.async = true
      script.defer = true
      script.dataset.mybreadGoogleSignin = 'true'
      document.head.appendChild(script)
    }

    script.addEventListener('load', onLoad)
    script.addEventListener('error', onErrorLoading)

    if (window.google?.accounts?.id) {
      renderGoogle()
    }

    // Re-render at the new width when the screen is resized or rotated.
    let resizeTimer
    const onResize = () => {
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => renderGoogle(true), 150)
    }
    window.addEventListener('resize', onResize)

    return () => {
      active = false
      clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
      script.removeEventListener('load', onLoad)
      script.removeEventListener('error', onErrorLoading)
    }
  }, [clientId, isSignup])

  if (!clientId) {
    return <p className="form-error">Google sign-in is not configured for this frontend.</p>
  }
  return <div ref={containerRef} className="google-gis-button" />
}

export default function Login({ onLogin, onSignup, onGoogleLogin, initialMode = 'login', onModeChange, onHome }) {
  const [rememberMe, setRememberMe] = useState(false)
  const [resending, setResending] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')
  const [resendMessage, setResendMessage] = useState('')
  const [show, setShow] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [pwLen, setPwLen] = useState(0)
  const [mode, setMode] = useState(initialMode) // 'login', 'signup' or 'forgot'
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const googleSubmittingRef = useRef(false)
  const signup = mode === 'signup'
  const forgot = mode === 'forgot'
  const [resetSentTo, setResetSentTo] = useState('')
  const goTo = (next) => {
    setShow(false)
    setShowConfirm(false)
    setPwLen(0)
    setError('')
    setResetSentTo('')

    if (next !== 'login') setRememberMe(false)

    setMode(next)
    if (next === 'login' || next === 'signup') onModeChange?.(next)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (submitting) return
    const data = new FormData(e.currentTarget)
    const email = data.get('email').trim()

    if (forgot) {
      setError('')
      setSubmitting(true)

      try {
        const response = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email })
        })

        const result = await response.json()
        if (!response.ok) {
          throw new Error(
            result.error || 'Unable to request a password reset.'
          )
        }

        setResetSentTo(email)
      } catch (err) {
        setError(
          err.message || 'Unable to request a password reset.'
        )
      } finally {
        setSubmitting(false)
      }

      return
    }

    const password = data.get('password')
    if (signup && (password.length < 12 || password.length > 128)) {
      setError("Password must be between 12 and 128 characters.")
      return
    }

    if (signup && password !== data.get('confirm')) {
      setError("Passwords don't match.")
      return
    }

    setError('')
    setSubmitting(true)
    try {
      if (signup) {
        await onSignup({ name: data.get('name').trim(), email, password })
        setPendingEmail(email)
        setMode('verification')
      } else {
        await onLogin({email, password, rememberMe})
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const resendVerification = async () => {
    if (!pendingEmail || resending) return

    setResending(true)
    setResendMessage('')

    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: pendingEmail
        })
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(
          data.error || 'Unable to request verification email.'
        )
      }

      setResendMessage(
        data.message ||
        'If your account is awaiting verification, a new link will be sent.'
      )
    } catch (error) {
      setResendMessage(
        error.message || 'Something went wrong. Please try again.'
      )
    } finally {
      setResending(false)
    }
  }

  const handleGoogleCredential = async (credential) => {
    if (submitting || googleSubmittingRef.current) return
    googleSubmittingRef.current = true
    setError('')
    setSubmitting(true)
    try {
      // Pass google creds
      await onGoogleLogin(credential, !signup && rememberMe)
    } catch (err) {
      setError(err.message || 'Google sign-in failed. Please try again.')
    } finally {
      googleSubmittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <div className="mybread-sign-in">
      <section className="brand-story">
        <a
          className="mybread-wordmark"
          href="/"
          aria-label="MyBread home"
          onClick={(e) => {
            if (!onHome || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
            e.preventDefault()
            onHome()
          }}
        >
          MyBread
        </a>
        <p className="brand-promise">
          Learn how{' '}<br />
          <span className="em">money works</span>{' '}<br />
          by practicing{' '}<br />
          with it.
        </p>
        <svg className="stock-arrow" viewBox="0 0 300 345" aria-hidden="true">
          <polyline points="14,335 88,258 126,296 190,196 226,226 250,77" fill="none" stroke="currentColor" strokeWidth="26" strokeLinejoin="miter" strokeMiterlimit="10" />
          <polygon points="262,6 296,86 205,70" fill="currentColor" />
        </svg>
        <div className="duck-stage" aria-hidden="true">
          <div className="wide-orbit" />
          <div className="inner-orbit" />
          <div className="apricot-backing-card" />
          <div className="duck-frame"><img alt="" src={logo} /></div>
          <div className="translucent-paper" />
          <div className="money-token">
            <div className="token-inset-border" />
            <span className="dollar-symbol">$</span>
          </div>
        </div>
      </section>

      <section className={`sign-in-form${signup ? ' is-signup' : ''}`}>
        <form key={mode} onSubmit={submit}>
          {mode === 'verification' ? (
            <>
              <h2 className="sign-in-heading">Verify your<br />email</h2>
              <p className="form-copy">We've sent a verification link to:</p>
              <p className="form-copy"><strong>{pendingEmail}</strong></p>
              <p className="form-copy muted">
                Check your inbox and click the link to activate your MyBread
                account. The link expires in 30 minutes.
              </p>
              <p className="form-copy muted">Didn't receive the email?</p>
              <button type="button" className="text-link" onClick={resendVerification} disabled={resending}>
                {resending ? 'Requesting...' : 'Resend verification email'}
              </button>
              {resendMessage && <p className="form-copy muted" role="status">{resendMessage}</p>}
              <button type="button" className="text-link" onClick={() => goTo('login')}>Back to login</button>
            </>
          ) : forgot ? (
            <>
              <h2 className="sign-in-heading">Forgot your password?</h2>
              {resetSentTo ? (
                <p className="form-copy muted" role="status">
                  If an eligible account exists for {resetSentTo}, a password reset link will be sent. Check your inbox and spam folder.
                </p>
              ) : (
                <>
                  <p className="form-copy muted">No worries. Enter your email and we’ll send you a link to reset your password.</p>
                  <div className="sf-field">
                    <label htmlFor="reset-email">Email</label>
                    <div className="input-wrap">
                      <input id="reset-email" name="email" type="email" autoComplete="email" placeholder="Enter your email" required />
                    </div>
                  </div>
                  {error && <p className="form-error" role="alert">{error}</p>}
                  <button className="sign-in-button" type="submit" disabled={submitting}>
                    {submitting ? 'Requesting...' : 'Send reset link'}
                  </button>
                </>
              )}
              <button type="button" className="text-link" onClick={() => goTo('login')}>Back to log in</button>
            </>
          ) : (
            <>
              <h2 className="sign-in-heading">
                {signup ? <>Create your<br />account</> : <>Log in to your<br />account</>}
              </h2>

              {signup && (
                <div className="sf-field">
                  <label htmlFor="name">Name</label>
                  <div className="input-wrap">
                    <input id="name" name="name" type="text" autoComplete="name" placeholder="Enter your full name" required />
                  </div>
                </div>
              )}

              <div className="sf-field">
                <label htmlFor="email">Email</label>
                <div className="input-wrap">
                  <input id="email" name="email" type="email" autoComplete="email" placeholder="Enter your email" required />
                </div>
              </div>

              <div className="sf-field">
                <label htmlFor="password">Password</label>
                <div className="input-wrap">
                  <input
                    id="password"
                    name="password"
                    type={show ? 'text' : 'password'}
                    className={signup ? undefined : 'dots'}
                    autoComplete={signup ? 'new-password' : 'current-password'}
                    minLength={signup ? 12 : undefined}
                    maxLength={signup ? 128 : undefined}
                    placeholder={signup ? 'Create a password' : '••••••••••••'}
                    onChange={signup ? (e) => setPwLen(e.target.value.length) : undefined}
                    required
                  />
                  <button type="button" className="pw-toggle" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
                    <EyeIcon slashed={show} />
                  </button>
                </div>
                {signup && (
                  <p className={`password-hint${pwLen >= 12 ? ' met' : ''}`}>
                    <CheckCircle />
                    <span>Must be at least 12 characters</span>
                  </p>
                )}
              </div>

              {signup && (
                <div className="sf-field sf-field-last">
                  <label htmlFor="confirm">Confirm password</label>
                  <div className="input-wrap">
                    <input
                      id="confirm"
                      name="confirm"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      onChange={() => setError('')}
                      required
                    />
                    <button type="button" className="pw-toggle" onClick={() => setShowConfirm(!showConfirm)} aria-label={showConfirm ? 'Hide password' : 'Show password'} aria-pressed={showConfirm}>
                      <EyeIcon slashed={showConfirm} />
                    </button>
                  </div>
                </div>
              )}

              {!signup && (
                <div className="form-options">
                  {/* Allow request for 30 day session */}
                  <label className="remember-for-days">
                    <input
                      type="checkbox"
                      name="remember"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Remember for 30 days</span>
                  </label>
                  <button type="button" className="text-link" onClick={() => goTo('forgot')}>Forgot password?</button>
                </div>
              )}

              {error && <p className="form-error" role="alert">{error}</p>}

              <button className="sign-in-button" type="submit" disabled={submitting}>
                {submitting ? (signup ? 'Creating account…' : 'Signing in…') : (signup ? 'Create account' : 'Sign in')}
              </button>

              <div className="google-login-area">
                <GoogleSignInButton
                  onCredential={handleGoogleCredential}
                  onError={setError}
                  isSignup={signup}
                />
              </div>

              <p className="create-account">
                <span className="account-question">{signup ? 'Already have an account?' : "Don't have an account?"}</span>
                <button type="button" className="text-link" onClick={() => goTo(signup ? 'login' : 'signup')}>
                  {signup ? 'Log in' : 'Sign up'}
                </button>
              </p>
            </>
          )}
        </form>
      </section>
    </div>
  )
}