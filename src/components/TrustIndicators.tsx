import { Link } from 'react-router-dom';
import './TrustIndicators.css';

interface StatItem {
  value: string;
  label: string;
  icon: string;
}

const STATS: StatItem[] = [
  { value: '250+', label: 'Pelanggan', icon: '👥' },
  { value: '500+', label: 'Proyek Selesai', icon: '✅' },
  { value: '35+', label: 'Jenis Layanan', icon: '📦' },
  { value: '4.9/5', label: 'Rating Rata-rata', icon: '⭐' },
];

export function TrustIndicators() {
  return (
    <section id="kepercayaan" className="trust-indicators" aria-labelledby="trust-title">
      <div className="container">
        <div className="trust-header">
          <h2 id="trust-title" className="trust-title">Kepercayaan Pelanggan</h2>
          <p className="trust-subtitle">Angka berdasarkan transaksi nyata pelanggan DigitalBox</p>
        </div>
        <div className="trust-stats" role="list" aria-label="Statistik kepercayaan">
          {STATS.map((stat, idx) => (
            <div key={idx} className="stat-item" role="listitem">
              <span className="stat-icon" aria-hidden="true">{stat.icon}</span>
              <div className="stat-value">{stat.value}</div>
              <div className="stat-label">{stat.label}</div>
            </div>
          ))}
        </div>
        <div className="trust-cta">
          <Link to="/katalog" className="btn-outline">
            Lihat Semua Layanan
          </Link>
        </div>
      </div>
    </section>
  );
}