import { useState, useCallback } from 'react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { ProductCard } from './ProductCard'
import { useCatalogProducts } from '../lib/catalog/hooks'
import './SearchPage.css'

const STORAGE_KEY = 'digitalbox_search_history'
const MAX_HISTORY = 5

const QUICK_CHIPS = [
  { label: 'Saya baru buka usaha', search: 'logo stempel nota branding' },
  { label: 'Saya butuh branding', search: 'logo identitas bisnis' },
  { label: 'Saya butuh administrasi', search: 'nota kuitansi kop surat' },
  { label: 'Ditemukan di Google', search: 'Google Bisnis Maps' },
  { label: 'Aplikasi untuk bisnis', search: 'aplikasi website otomatisasi' },
]

export function SearchPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [query, setQuery] = useState(searchParams.get('search') ?? '')
  const [history, setHistory] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) return JSON.parse(raw)
    } catch {
      // abaikan jika localStorage tidak tersedia
    }
    return []
  })
  const [focusedChip, setFocusedChip] = useState<string | null>(null)

  const productsQuery = useCatalogProducts('all', query, query.trim() !== '')

  const saveHistory = useCallback((term: string) => {
    if (!term.trim()) return
    try {
      const next = [term, ...history.filter((h) => h !== term)].slice(0, MAX_HISTORY)
      setHistory(next)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // abaikan
    }
  }, [history])

  const handleSearch = useCallback((term: string) => {
    if (!term.trim()) return
    saveHistory(term)
    navigate(`/cari?search=${encodeURIComponent(term.trim())}`)
  }, [navigate, saveHistory])

  const results = productsQuery.data ?? []
  const isLoading = productsQuery.isLoading

  return (
    <section className="search-page" aria-label="Halaman pencarian">
      <div className="container">
        <nav className="search-breadcrumb" aria-label="Breadcrumb">
          <Link to="/" className="breadcrumb-link">Beranda</Link>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">Pencarian</span>
        </nav>

        <h1 className="search-title">Cari Kebutuhan Usaha Anda</h1>
        <p className="search-subtitle">
          Ketik nama produk atau layanan yang Anda butuhkan, misalnya logo, stempel,
          nota, Google Bisnis, atau aplikasi bisnis.
        </p>

        {/* Quick intent chips (FRONTEND.MD §6 tambahan pilihan cepat) */}
        <div className="quick-chips">
          <p className="chips-label">Tidak tahu cari apa?</p>
          <div className="chips-list" role="list" aria-label="Pilihan cepat pencarian">
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                className={`quick-chip${focusedChip === chip.label ? ' active' : ''}`}
                onClick={() => {
                  setFocusedChip(chip.label)
                  handleSearch(chip.search)
                }}
                onMouseEnter={() => setFocusedChip(chip.label)}
                onMouseLeave={() => setFocusedChip(null)}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Input pencarian utama */}
        <div className="search-input-card">
          <div className="search-wrapper">
            <span className="search-icon" aria-hidden="true">🔍</span>
            <input
              type="search"
              className="search-input"
              placeholder="Cari produk, layanan, atau kategori..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleSearch(query)
                }
              }}
              aria-label="Kata kunci pencarian"
            />
            <button
              type="button"
              className="btn-primary search-btn"
              onClick={() => handleSearch(query)}
              disabled={!query.trim()}
            >
              Cari
            </button>
          </div>
        </div>

        {/* Riwayat pencarian lokal */}
        {history.length > 0 && !query.trim() && (
          <div className="search-history">
            <h3 className="history-title">Pencarian Terbaru</h3>
            <div className="history-list" role="list">
              {history.map((term) => (
                <button
                  key={term}
                  type="button"
                  className="history-item"
                  onClick={() => handleSearch(term)}
                  aria-label={`Cari ulang: ${term}`}
                >
                  <span className="history-icon" aria-hidden="true">🕒</span>
                  <span className="history-term">{term}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Hasil pencarian */}
        {query.trim() && (
          <>
            <div className="search-results-header">
              <h2 className="results-title">
                Hasil untuk <strong>"{query}"</strong>
              </h2>
              <span className="results-count">
                {isLoading ? 'Memuat…' : `${results.length} hasil ditemukan`}
              </span>
            </div>

            {isLoading ? (
              <div className="search-loading" role="status">
                <span className="search-loading-icon" aria-hidden="true">🔄</span>
                <p>Mencari produk yang sesuai…</p>
              </div>
            ) : results.length === 0 ? (
              <div className="search-empty" role="status" aria-live="polite">
                <span className="search-empty-icon" aria-hidden="true">🔍</span>
                <h3>Produk tidak ditemukan</h3>
                <p>Coba gunakan kata kunci lain atau pilih kategori berbeda.</p>
                <button type="button" className="btn-outline" onClick={() => setQuery('')}>
                  Kembali ke awal
                </button>
              </div>
            ) : (
              <div className="search-results-grid" role="list" aria-label="Hasil pencarian produk">
                {results.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
