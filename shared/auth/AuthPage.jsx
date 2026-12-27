import { useState } from 'react'
import { ArrowRight, Compass, LockKeyhole, Mail, Phone, UserRound } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { loginUser, registerUser } from './auth.api.js'
import { useAuthStore } from './authStore.js'
import './auth.css'

export default function AuthPage({ mode = 'login', homePath = '/dashboard' }) {
  const registering = mode === 'register'
  const navigate = useNavigate()
  const location = useLocation()
  const token = useAuthStore((state) => state.token)
  const setSession = useAuthStore((state) => state.setSession)
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [registered, setRegistered] = useState(false)

  if (token) return <Navigate to={homePath} replace />

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (registering) {
        await registerUser({ name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), password: form.password })
        setRegistered(true)
      } else {
        const session = await loginUser({ email: form.email.trim(), password: form.password })
        setSession(session)
        const destination = location.state?.from?.pathname
        navigate(destination?.startsWith('/') && !destination.startsWith('//') ? destination : homePath, { replace: true })
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || (registering ? 'Registration could not be completed.' : 'Email or password was not accepted.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <Link to={homePath} className="auth-brand"><span><Compass size={19} /></span>TrekSync</Link>
        <p className="auth-eyebrow">YOUR NEXT ADVENTURE, TOGETHER</p>
        <h1 id="auth-title">{registering ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-intro">{registering ? 'Join your travel community and keep every plan in sync.' : 'Sign in to see your groups, trips, and notifications.'}</p>
        {registered && <p className="auth-feedback" role="status">Account created. Sign in to continue.</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <form className="auth-form" onSubmit={submit}>
          {registering && <label><span>Name</span><span className="auth-input"><UserRound size={17} /><input autoComplete="name" value={form.name} onChange={update('name')} required maxLength={100} /></span></label>}
          <label><span>Email</span><span className="auth-input"><Mail size={17} /><input type="email" autoComplete="email" value={form.email} onChange={update('email')} required /></span></label>
          {registering && <label><span>Phone</span><span className="auth-input"><Phone size={17} /><input type="tel" autoComplete="tel" value={form.phone} onChange={update('phone')} required /></span></label>}
          <label><span>Password</span><span className="auth-input"><LockKeyhole size={17} /><input type="password" autoComplete={registering ? 'new-password' : 'current-password'} value={form.password} onChange={update('password')} required minLength={8} /></span></label>
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? (registering ? 'Creating account…' : 'Signing in…') : (registering ? 'Create account' : 'Sign in')}
            {!busy && <ArrowRight size={17} />}
          </button>
        </form>
        <p className="auth-switch">
          {registering ? 'Already have an account?' : 'New to TrekSync?'}{' '}
          <Link to={registering ? '/login' : '/register'}>{registering ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </section>
    </main>
  )
}
