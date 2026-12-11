import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAdminAuth } from './adminSession'
import './Admin.css'

export function AdminLayout() {
  const { user, mode, logout } = useAdminAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="admin-shell">
      {mode === 'demo' && (
        <div className="admin-demo-banner admin-demo-banner-top" role="note">
          <strong>MODE DEMO (MSW)</strong> — data contoh untuk development. Bukan backend/database
          nyata. Integrasi Supabase diuji setelah project tersedia.
        </div>
      )}

      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <Link to="/admin" className="admin-brand">
            <span aria-hidden="true">🧰</span> Admin Toolbox
          </Link>
          <nav className="admin-nav" aria-label="Navigasi admin">
            <NavLink
              to="/admin"
              end
              className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}
            >
              Dashboard
            </NavLink>
            <NavLink
              to="/admin/produk"
              className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}
            >
              Produk
            </NavLink>
            <NavLink
              to="/admin/kategori"
              className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}
            >
              Kategori
            </NavLink>
            <NavLink
              to="/admin/inquiry"
              className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}
            >
              Permintaan
            </NavLink>
            <Link to="/" className="admin-nav-link">
              Beranda
            </Link>
          </nav>
          <span className="admin-user-chip" aria-label={`Login sebagai ${user?.email ?? ''}`}>
            {user?.email}
          </span>
          <button type="button" className="btn-outline admin-logout-btn" onClick={handleLogout}>
            Keluar
          </button>
        </div>
      </header>

      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  )
}
