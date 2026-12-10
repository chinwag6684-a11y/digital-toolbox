import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAdminAuth } from './adminSession'
import { DEMO_ADMIN_CREDENTIALS } from '../../lib/demoAdmin'
import './Admin.css'

export function AdminLogin() {
  const { user, isLoading, login, isLoggingIn } = useAdminAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/admin'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!isLoading && user) {
    return <Navigate to={from} replace />
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    try {
      await login(email, password)
      navigate(from, { replace: true })
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Login gagal. Coba lagi.')
    }
  }

  const fillDemoCredentials = () => {
    setEmail(DEMO_ADMIN_CREDENTIALS.email)
    setPassword(DEMO_ADMIN_CREDENTIALS.password)
    setErrorMessage(null)
  }

  return (
    <div className="admin-login-wrap">
      <div className="admin-login-card">
        <div className="admin-login-head">
          <span className="admin-login-icon" aria-hidden="true">🧰</span>
          <h1 className="admin-login-title">Admin Digital Toolbox</h1>
          <p className="admin-login-subtitle">Fase 4 — Admin Dasar (parsial)</p>
        </div>

        <div className="admin-demo-banner" role="note">
          <strong>Mode DEMO (MSW).</strong> Ini halaman contoh untuk development —
          bukan login backend nyata. Tidak ada session cookie/database asli.
        </div>

        {errorMessage && (
          <div className="admin-error" role="alert">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="admin-field">
            <label htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              className="admin-input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="admin-field">
            <label htmlFor="admin-password">Kata Sandi</label>
            <input
              id="admin-password"
              className="admin-input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn-primary admin-login-submit" disabled={isLoggingIn}>
            {isLoggingIn ? 'Memeriksa…' : 'Masuk Admin (Demo)'}
          </button>
        </form>

        <div className="admin-demo-box">
          <p>
            <strong>Kredensial demo:</strong>
            <br />
            Email: <code>{DEMO_ADMIN_CREDENTIALS.email}</code>
            <br />
            Kata sandi: <code>{DEMO_ADMIN_CREDENTIALS.password}</code>
          </p>
          <button type="button" className="btn-outline admin-demo-fill" onClick={fillDemoCredentials}>
            Isi Kredensial Demo
          </button>
        </div>

        <p className="admin-login-back">
          <Link to="/">← Kembali ke Beranda</Link>
        </p>
      </div>
    </div>
  )
}
