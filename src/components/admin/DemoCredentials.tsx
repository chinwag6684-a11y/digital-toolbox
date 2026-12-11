import { DEMO_ADMIN_CREDENTIALS } from '../../lib/demoAdmin'

/**
 * Komponen ini hanya dimuat di development (lihat AdminLogin.tsx).
 * Rollup mengeliminasi chunk ini pada build produksi sehingga string
 * kredensial demo tidak masuk dist/ (TC-19).
 */
export function DemoCredentials({
  onFill,
}: {
  onFill: (email: string, password: string) => void
}) {
  return (
    <div className="admin-demo-box">
      <p>
        <strong>Kredensial demo:</strong>
        <br />
        Email: <code>{DEMO_ADMIN_CREDENTIALS.email}</code>
        <br />
        Kata sandi: <code>{DEMO_ADMIN_CREDENTIALS.password}</code>
      </p>
      <button
        type="button"
        className="btn-outline admin-demo-fill"
        onClick={() => onFill(DEMO_ADMIN_CREDENTIALS.email, DEMO_ADMIN_CREDENTIALS.password)}
      >
        Isi Kredensial Demo
      </button>
    </div>
  )
}
