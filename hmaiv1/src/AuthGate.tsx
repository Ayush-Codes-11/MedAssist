import { useState } from 'react'
import { supabase } from './lib/supabaseClient'

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000'

type AuthGateProps = {
  onAuthenticated: () => void
}

type Intent = 'signin' | 'signup'
type Screen = 'pick-intent' | 'pick-method' | 'form-email' | 'form-phone' | 'otp-email' | 'otp-phone'

export default function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [intent,    setIntent]    = useState<Intent>('signin')
  const [screen,   setScreen]    = useState<Screen>('pick-intent')
  const [error,    setError]     = useState('')
  const [info,     setInfo]      = useState('')
  const [loading,  setLoading]   = useState(false)

  const [email,     setEmail]     = useState('')
  const [phone,     setPhone]     = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName,  setLastName]  = useState('')
  const [role,      setRole]      = useState<'patient' | 'doctor'>('patient')
  const [otp,       setOtp]       = useState('')

  const clear = () => { setError(''); setInfo('') }
  const go    = (s: Screen) => { clear(); setScreen(s) }

  const pickIntent = (i: Intent) => { setIntent(i); go('pick-method') }

  const pickMethod = (m: 'google' | 'email' | 'phone') => {
    clear()
    if (m === 'google') { void handleGoogle(); return }
    go(m === 'email' ? 'form-email' : 'form-phone')
  }

  /* ── Google ─────────────────────────────────────────── */
  const handleGoogle = async () => {
    setLoading(true); clear()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) { setError(error.message); setLoading(false) }
    else setInfo('Redirecting to Google…')
  }

  /* ── Send email OTP ─────────────────────────────────── */
  const handleSendEmailOtp = async () => {
    if (!email) { setError('Enter your email first.'); return }
    if (intent === 'signup' && (!firstName || !lastName)) {
      setError('First name and last name are required.'); return
    }
    setLoading(true); clear()
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: intent === 'signup'
        ? { data: { firstName, lastName, role } }
        : undefined,
    })
    setLoading(false)
    if (error) { setError(error.message); return }
    setInfo('OTP sent — check your inbox.')
    go('otp-email')
  }

  /* ── Verify email OTP ───────────────────────────────── */
  const handleVerifyEmailOtp = async () => {
    if (!otp) { setError('Enter the 6-digit code.'); return }
    setLoading(true); clear()
    const { data, error } = await supabase.auth.verifyOtp({ email, token: otp, type: 'email' })
    if (error || !data.session) {
      setError(error?.message || 'Incorrect or expired code.')
      setLoading(false); return
    }
    if (intent === 'signup') {
      try {
        await fetch(`${BACKEND_URL}/api/auth/signup/email-otp`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({ firstName, lastName, email, phone, role, otp, otpType: 'email' }),
        })
      } catch { /* non-fatal */ }
    }
    setLoading(false)
    onAuthenticated()
  }

  /* ── Send phone OTP ─────────────────────────────────── */
  const handleSendPhoneOtp = async () => {
    if (!phone) { setError('Enter your phone number first.'); return }
    if (intent === 'signup' && (!firstName || !lastName)) {
      setError('First name and last name are required.'); return
    }
    setLoading(true); clear()
    const { error } = await supabase.auth.signInWithOtp({ phone })
    setLoading(false)
    if (error) { setError(`Phone OTP error: ${error.message}. Try Email instead.`); return }
    setInfo('SMS sent — check your phone.')
    go('otp-phone')
  }

  /* ── Verify phone OTP ───────────────────────────────── */
  const handleVerifyPhoneOtp = async () => {
    if (!otp) { setError('Enter the 6-digit code.'); return }
    setLoading(true); clear()
    const { data, error } = await supabase.auth.verifyOtp({ phone, token: otp, type: 'sms' })
    if (error || !data.session) {
      setError(error?.message || 'Incorrect or expired code.')
      setLoading(false); return
    }
    if (intent === 'signup') {
      try {
        await fetch(`${BACKEND_URL}/api/auth/signup/phone-otp`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({ firstName, lastName, email, phone, role, otp, otpType: 'sms' }),
        })
      } catch { /* non-fatal */ }
    }
    setLoading(false)
    onAuthenticated()
  }

  /* ── Back button ────────────────────────────────────── */
  const BackBtn = ({ to }: { to: Screen }) => (
    <button className="ag-back" onClick={() => go(to)}>
      <span>←</span> Back
    </button>
  )

  /* ── Signup extra fields ────────────────────────────── */
  const SignupFields = () => (
    <>
      <div className="ag-row-2">
        <div className="ag-field">
          <label>First name</label>
          <input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="Jane" />
        </div>
        <div className="ag-field">
          <label>Last name</label>
          <input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Doe" />
        </div>
      </div>
      <div className="ag-field">
        <label>I am a</label>
        <select value={role} onChange={e => setRole(e.target.value as 'patient' | 'doctor')}>
          <option value="patient">Patient</option>
          <option value="doctor">Doctor</option>
        </select>
      </div>
    </>
  )

  /* ════════════════════════════════════════════════════════
     RENDER
  ════════════════════════════════════════════════════════ */
  return (
    <div className="ag-card">

      {/* Logo */}
      <div className="ag-logo">
        <span className="ag-logo-icon">💊</span>
        <span className="ag-logo-text">MedAssist</span>
      </div>

      {/* Messages */}
      {error && <p className="ag-error">{error}</p>}
      {info  && <p className="ag-info">{info}</p>}

      {/* ── Screen 1: Sign In / Sign Up ── */}
      {screen === 'pick-intent' && (
        <>
          <h2 className="ag-title">Welcome</h2>
          <p className="ag-sub">Medication help for patients and caretakers.</p>
          <div className="ag-intent-grid">
            <button className="ag-intent-btn ag-intent-primary" onClick={() => pickIntent('signin')}>
              <span className="ag-intent-emoji">🔐</span>
              <strong>Sign In</strong>
              <span>Access your account</span>
            </button>
            <button className="ag-intent-btn ag-intent-ghost" onClick={() => pickIntent('signup')}>
              <span className="ag-intent-emoji">✨</span>
              <strong>Sign Up</strong>
              <span>Create a new account</span>
            </button>
          </div>
        </>
      )}

      {/* ── Screen 2: Choose method ── */}
      {screen === 'pick-method' && (
        <>
          <BackBtn to="pick-intent" />
          <h2 className="ag-title">{intent === 'signin' ? 'Sign in with' : 'Sign up with'}</h2>
          <p className="ag-sub">Choose how you'd like to continue.</p>
          <div className="ag-method-list">

            <button className="ag-method-btn" onClick={() => pickMethod('google')}>
              <span className="ag-method-icon">
                <svg width="20" height="20" viewBox="0 0 48 48">
                  <path fill="#4285F4" d="M44.5 20H24v8h11.7C34.2 33.3 29.6 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.5 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20c11 0 19.6-8 19.6-20 0-1.3-.1-2.7-.3-4z"/>
                  <path fill="#34A853" d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.5 29.4 4 24 4c-7.7 0-14.3 4.4-17.7 10.7z"/>
                  <path fill="#FBBC04" d="M24 44c5.4 0 10.1-1.8 13.8-4.9l-6.4-5.2C29.6 35.5 27 36 24 36c-5.6 0-10.2-2.7-11.7-7L6 33.3C9.4 39.6 16.1 44 24 44z"/>
                  <path fill="#EA4335" d="M44.5 20H24v8h11.7c-.8 2.3-2.3 4.3-4.2 5.8l6.4 5.2C42.4 35.3 44.5 30 44.5 24c0-1.3-.1-2.7-.3-4z"/>
                </svg>
              </span>
              <span className="ag-method-text">
                <strong>Continue with Google</strong>
              </span>
              <span className="ag-method-arrow">→</span>
            </button>

            <button className="ag-method-btn" onClick={() => pickMethod('email')}>
              <span className="ag-method-icon ag-method-icon-email">✉️</span>
              <span className="ag-method-text">
                <strong>Continue with Email</strong>
                <small>OTP sent to your inbox</small>
              </span>
              <span className="ag-method-arrow">→</span>
            </button>

            <button className="ag-method-btn" onClick={() => pickMethod('phone')}>
              <span className="ag-method-icon ag-method-icon-phone">📱</span>
              <span className="ag-method-text">
                <strong>Continue with Phone</strong>
                <small>OTP sent by SMS</small>
              </span>
              <span className="ag-method-arrow">→</span>
            </button>

          </div>
        </>
      )}

      {/* ── Screen 3a: Email form ── */}
      {screen === 'form-email' && (
        <>
          <BackBtn to="pick-method" />
          <h2 className="ag-title">{intent === 'signup' ? 'Create account' : 'Sign in'} — Email</h2>
          <div className="ag-form">
            {intent === 'signup' && <SignupFields />}
            <div className="ag-field">
              <label>Email address</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            <button className="ag-submit" onClick={() => void handleSendEmailOtp()} disabled={loading}>
              {loading ? 'Sending…' : 'Send OTP →'}
            </button>
          </div>
        </>
      )}

      {/* ── Screen 3b: Phone form ── */}
      {screen === 'form-phone' && (
        <>
          <BackBtn to="pick-method" />
          <h2 className="ag-title">{intent === 'signup' ? 'Create account' : 'Sign in'} — Phone</h2>
          <div className="ag-form">
            {intent === 'signup' && <SignupFields />}
            <div className="ag-field">
              <label>Phone number</label>
              <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91XXXXXXXXXX" />
              <small className="ag-hint">Include country code — e.g. +91 for India</small>
            </div>
            <button className="ag-submit" onClick={() => void handleSendPhoneOtp()} disabled={loading}>
              {loading ? 'Sending…' : 'Send OTP →'}
            </button>
          </div>
        </>
      )}

      {/* ── Screen 4a: Email OTP verify ── */}
      {screen === 'otp-email' && (
        <>
          <BackBtn to="form-email" />
          <h2 className="ag-title">Check your inbox</h2>
          <p className="ag-sub">We sent a 6-digit code to <strong>{email}</strong></p>
          <div className="ag-form">
            <div className="ag-field">
              <label>6-digit code</label>
              <input
                className="ag-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="• • • • • •"
              />
            </div>
            <button className="ag-submit" onClick={() => void handleVerifyEmailOtp()} disabled={loading}>
              {loading ? 'Verifying…' : 'Verify & Continue →'}
            </button>
            <button className="ag-resend" onClick={() => { setOtp(''); void handleSendEmailOtp() }}>
              Didn't get it? Resend code
            </button>
          </div>
        </>
      )}

      {/* ── Screen 4b: Phone OTP verify ── */}
      {screen === 'otp-phone' && (
        <>
          <BackBtn to="form-phone" />
          <h2 className="ag-title">Check your phone</h2>
          <p className="ag-sub">We sent a 6-digit code to <strong>{phone}</strong></p>
          <div className="ag-form">
            <div className="ag-field">
              <label>6-digit code</label>
              <input
                className="ag-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="• • • • • •"
              />
            </div>
            <button className="ag-submit" onClick={() => void handleVerifyPhoneOtp()} disabled={loading}>
              {loading ? 'Verifying…' : 'Verify & Continue →'}
            </button>
            <button className="ag-resend" onClick={() => { setOtp(''); void handleSendPhoneOtp() }}>
              Didn't get it? Resend code
            </button>
          </div>
        </>
      )}

      <p className="ag-footer">🔒 Secured by Supabase · Your data is encrypted and private.</p>
    </div>
  )
}
