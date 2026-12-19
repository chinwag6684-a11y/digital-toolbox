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
          nyata. Backend produksi memakai Cloudflare Worker + D1.
        </div>
      )}

      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <Link to="/admin" className="admin-brand">
            <span aria-hidden="true">🧰</span> Admin DigitalBox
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
              to="/admin/orderan"
              className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}
            >
              Orderan
            </NavLink>
            <NavLink
              to="/admin/template-form"
              className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}
            >
              Template &amp; Harga
            </NavLink>
            <NavLink
              to="/admin/pengaturan"
              className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}
            >
              Pengaturan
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
