import { useState, lazy, Suspense, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAdminAuth } from './adminSession'
import './Admin.css'

// Hanya tersedia di development; build produksi mengeliminasi chunk ini
// beserta kredensial demo (TC-19).
const DemoCredentials = import.meta.env.DEV
  ? lazy(() => import('./DemoCredentials').then((m) => ({ default: m.DemoCredentials })))
  : null

export function AdminLogin() {
  const { user, mode, isLoading, login, isLoggingIn } = useAdminAuth()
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

  return (
    <div className="admin-login-wrap">
      <div className="admin-login-card">
        <div className="admin-login-head">
          <span className="admin-login-icon" aria-hidden="true">🧰</span>
          <h1 className="admin-login-title">Admin Digital Toolbox</h1>
          <p className="admin-login-subtitle">Masuk untuk mengelola katalog dan permintaan.</p>
        </div>

        {mode === 'demo' && (
          <div className="admin-demo-banner" role="note">
            <strong>Mode DEMO (MSW).</strong> Ini login contoh untuk development —
            bukan autentikasi nyata dan tidak tersedia di build produksi.
          </div>
        )}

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
            {isLoggingIn ? 'Memeriksa…' : 'Masuk Admin'}
          </button>
        </form>

        {mode === 'demo' && DemoCredentials && (
          <Suspense fallback={null}>
            <DemoCredentials
              onFill={(demoEmail, demoPassword) => {
                setEmail(demoEmail)
                setPassword(demoPassword)
                setErrorMessage(null)
              }}
            />
          </Suspense>
        )}

        <p className="admin-login-back">
          <Link to="/">← Kembali ke Beranda</Link>
        </p>
      </div>
    </div>
  )
}
