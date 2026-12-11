import { useState, useMemo, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CategoryFilter } from './components/CategoryFilter';
import { ProductGrid } from './components/ProductGrid';
import { ProductDetail } from './components/ProductDetail';
import { ApiStatusIndicator } from './components/ApiStatusIndicator';
import { InquiryForm } from './components/InquiryForm';
import { InquiryDialog } from './components/InquiryDialog';
import { CategoryFilterSkeleton, ProductGridSkeleton } from './components/Skeleton';
import { ErrorState } from './components/ErrorBoundary';
import { AdminAuthProvider, RequireAdmin } from './components/admin/AdminAuth';
import { useCatalogCategories, useCatalogProducts } from './lib/catalog/hooks';
import { isSupabaseConfigured } from './lib/env';
import './App.css';

// Admin demo (MSW) hanya untuk development lokal. Definisi lazy di dalam
// kondisi membuat Rollup mengeliminasi chunk demo (termasuk kredensial demo)
// dari build produksi — lihat AUDIT_REPORT.md S-1 / TC-19.
// Admin nyata (Supabase Auth) didaftarkan di production bila env Supabase ada.
const DEMO_ADMIN_ENABLED = import.meta.env.DEV;
const ADMIN_ENABLED = DEMO_ADMIN_ENABLED || isSupabaseConfigured();
const AdminLogin = ADMIN_ENABLED
  ? lazy(() => import('./components/admin/AdminLogin').then((m) => ({ default: m.AdminLogin })))
  : null;
const AdminLayout = ADMIN_ENABLED
  ? lazy(() => import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })))
  : null;
const AdminDashboard = ADMIN_ENABLED
  ? lazy(() => import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })))
  : null;
const AdminProducts = ADMIN_ENABLED
  ? lazy(() => import('./components/admin/AdminProducts').then((m) => ({ default: m.AdminProducts })))
  : null;
const AdminInquiries = ADMIN_ENABLED
  ? lazy(() => import('./components/admin/AdminInquiries').then((m) => ({ default: m.AdminInquiries })))
  : null;
const AdminCategories = ADMIN_ENABLED
  ? lazy(() => import('./components/admin/AdminCategories').then((m) => ({ default: m.AdminCategories })))
  : null;

const CURRENT_YEAR = new Date().getFullYear();

function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [contactOpen, setContactOpen] = useState(false);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    } else if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  };

  return (
    <nav className="navbar" role="navigation" aria-label="Navigasi utama">
      <div className="container">
        <Link to="/" className="nav-brand" aria-label="Digital Toolbox - Beranda">
          <span className="brand-icon" aria-hidden="true">🧰</span>
          <span className="brand-name">Digital Toolbox</span>
        </Link>
        <div className="nav-links" role="menubar">
          <a href="#" className="nav-link" role="menuitem" onClick={(e) => { e.preventDefault(); scrollToSection('home'); }}>Beranda</a>
          <a href="#" className="nav-link" role="menuitem" onClick={(e) => { e.preventDefault(); scrollToSection('kategori'); }}>Kategori</a>
          <a href="#" className="nav-link" role="menuitem" onClick={(e) => { e.preventDefault(); scrollToSection('katalog'); }}>Katalog</a>
          <a href="#" className="nav-link" role="menuitem" onClick={(e) => { e.preventDefault(); scrollToSection('tentang'); }}>Tentang</a>
        </div>
        <div className="nav-actions">
          <button
            type="button"
            className="btn-primary"
            aria-haspopup="dialog"
            onClick={() => setContactOpen(true)}
          >
            Hubungi Kami
          </button>
        </div>
        <InquiryDialog open={contactOpen} onClose={() => setContactOpen(false)} title="Hubungi Kami">
          <InquiryForm
            mode="general"
            title="Hubungi Kami"
            description="Punya pertanyaan umum atau butuh bantuan memilih? Kirim pesan di sini. Untuk produk tertentu, gunakan tombol Pesan Sekarang atau Minta Konsultasi pada kartu atau halaman produknya."
          />
        </InquiryDialog>
      </div>
    </nav>
  );
}

function Hero({ onSearch }: { onSearch: (q: string) => void }) {
  const [searchQuery, setSearchQuery] = useState('');

  const _handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(searchQuery);
  };

  return (
    <section id="home" className="hero" aria-labelledby="hero-title">
      <div className="container">
        <div className="hero-content">
          <p className="hero-eyebrow">Katalog produk &amp; jasa digital</p>
          <h1 id="hero-title" className="hero-title">Solusi Digital untuk Kebutuhan Bisnis Anda</h1>
          <p className="hero-subtitle">
            Pilih produk siap pakai atau jasa digital dengan harga jelas dalam Rupiah.
            Temukan yang sesuai, lalu lihat detail dan alur pemesanannya.
          </p>
          <form onSubmit={_handleSearch} className="hero-search" role="search" aria-label="Cari produk">
            <div className="search-wrapper">
              <span className="search-icon" aria-hidden="true">🔍</span>
              <input
                type="search"
                className="search-input"
                placeholder="Cari produk, layanan, atau kategori..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Kata kunci pencarian"
              />
            </div>
            <button type="submit" className="btn-primary">Cari Produk</button>
          </form>
          <div className="hero-highlights" aria-label="Kategori populer">
            <Link to="/kategori/ebook">Ebook &amp; template</Link>
            <Link to="/kategori/undangan-desain">Desain &amp; undangan</Link>
            <Link to="/kategori/website">Website &amp; aplikasi</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function CatalogPage() {
  const { category } = useParams<{ category?: string }>();
  const categoryFromUrl = category ?? 'all';
  const [searchParams] = useSearchParams();
  const searchFromUrl = searchParams.get('search') ?? '';
  const [searchQuery, setSearchQuery] = useState(searchFromUrl);
  const [activeCategory, setActiveCategory] = useState<string>(categoryFromUrl);
  const [prevCategoryFromUrl, setPrevCategoryFromUrl] = useState(categoryFromUrl);
  const [prevSearchFromUrl, setPrevSearchFromUrl] = useState(searchFromUrl);

  const categoriesQuery = useCatalogCategories();
  const productsQuery = useCatalogProducts(activeCategory);

  // Pola React "adjust state during render": sinkronkan state lokal saat
  // parameter URL berubah (navigasi antar /kategori/* atau ?search=...), tanpa effect.
  if (categoryFromUrl !== prevCategoryFromUrl) {
    setPrevCategoryFromUrl(categoryFromUrl);
    setActiveCategory(categoryFromUrl);
    setSearchQuery(searchFromUrl);
  }
  if (searchFromUrl !== prevSearchFromUrl) {
    setPrevSearchFromUrl(searchFromUrl);
    setSearchQuery(searchFromUrl);
  }

  const filteredProducts = useMemo(() => {
    const products = productsQuery.data ?? [];
    if (!searchQuery.trim()) return products;
    const q = searchQuery.toLowerCase().trim();
    return products.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.shortDescription.toLowerCase().includes(q) ||
      p.longDescription.toLowerCase().includes(q) ||
      p.tags.some(t => t.toLowerCase().includes(q))
    );
  }, [productsQuery.data, searchQuery]);

  const handleCategoryChange = (cat: string) => {
    setActiveCategory(cat);
    setSearchQuery('');
  };

  const categories = categoriesQuery.data ?? [{ id: 'all', name: 'Semua', icon: '📦' }];
  const activeCategoryObj = categories.find(c => c.id === activeCategory);
  const emptyMessage = activeCategory === 'all'
    ? 'Belum ada produk tersedia'
    : `Tidak ada produk di kategori "${activeCategoryObj?.name ?? activeCategory}"`;
  const emptyDescription = activeCategory === 'all'
    ? 'Produk akan segera hadir. Silakan cek kembali nanti.'
    : 'Kategori ini belum memiliki produk aktif. Silakan pilih kategori lain.';

  return (
    <section id="katalog" className="catalog" aria-labelledby="catalog-title">
      {categoriesQuery.isLoading ? (
        <CategoryFilterSkeleton />
      ) : (
        <CategoryFilter
          categories={categories}
          activeCategory={activeCategory}
          onCategoryChange={handleCategoryChange}
        />
      )}
      <div className="container">
        <div className="section-header">
          <div className="section-header-flex">
            <div>
              <h2 id="catalog-title" className="section-title">Katalog Produk</h2>
              <p className="section-subtitle">
                Pilih produk terbaik untuk kebutuhan digital bisnis Anda
              </p>
            </div>
            <div className="catalog-count">
              {productsQuery.isLoading ? 'Memuat produk…' : `${filteredProducts.length} produk ditemukan`}
            </div>
          </div>
        </div>

        <div className="search-bar" role="search" aria-label="Filter katalog">
          <div className="search-wrapper">
            <span className="search-icon" aria-hidden="true">🔍</span>
            <input
              type="search"
              className="search-input"
              placeholder="Cari dalam katalog..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Kata kunci pencarian katalog"
            />
          </div>
          {searchQuery && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
            >
              Hapus filter
            </button>
          )}
        </div>

        {productsQuery.isLoading ? (
          <ProductGridSkeleton count={6} />
        ) : productsQuery.isError ? (
          <ErrorState
            title="Gagal Memuat Katalog"
            message={productsQuery.error instanceof Error ? productsQuery.error.message : 'Terjadi kesalahan.'}
            onRetry={() => void productsQuery.refetch()}
          />
        ) : (
          <ProductGrid
            products={filteredProducts}
            emptyMessage={emptyMessage}
            emptyDescription={emptyDescription}
          />
        )}
      </div>
    </section>
  );
}

function HomePage() {
  const navigate = useNavigate();

  const handleSearch = (q: string) => {
    navigate(`/katalog?search=${encodeURIComponent(q)}`);
  };

  return (
    <>
      <Navbar />
      <Hero onSearch={handleSearch} />
      <CatalogPage />
      <AboutSection />
      <ContactSection />
      <Footer />
    </>
  );
}

function ContactSection() {
  const [contactOpen, setContactOpen] = useState(false);

  return (
    <section id="kontak" className="inquiry-section" aria-label="Hubungi kami">
      <div className="container">
        <div className="inquiry-card">
          <h2 className="inquiry-title">Hubungi Kami</h2>
          <p className="inquiry-description">
            Punya pertanyaan umum atau belum menemukan produk yang cocok? Buka formulirnya — tim kami akan menghubungi Anda kembali.
          </p>
          <button
            type="button"
            className="btn-primary btn-lg"
            aria-haspopup="dialog"
            onClick={() => setContactOpen(true)}
          >
            💬 Buka Formulir Konsultasi
          </button>
        </div>
        <InquiryDialog open={contactOpen} onClose={() => setContactOpen(false)} title="Hubungi Kami">
          <InquiryForm
            mode="general"
            title="Hubungi Kami"
            description="Punya pertanyaan umum atau butuh bantuan memilih? Kirim pesan di sini. Untuk produk tertentu, gunakan tombol Pesan Sekarang atau Minta Konsultasi pada kartu atau halaman produknya."
          />
        </InquiryDialog>
      </div>
    </section>
  );
}

function AboutSection() {
  return (
    <section id="tentang" className="about" aria-labelledby="about-title">
      <div className="container">
        <div className="about-content">
          <div className="about-text">
            <h2 id="about-title" className="section-title">Mengapa Memilih Digital Toolbox?</h2>
            <p className="about-desc">
              Digital Toolbox hadir untuk menyediakan produk dan layanan digital bagi bisnis.
              Dari ebook dan desain undangan hingga jasa pembuatan website dan aplikasi sederhana,
              pilih solusi yang sesuai dengan kebutuhan Anda.
            </p>
            <ul className="about-features">
              <li>Produk digital dan layanan dalam satu katalog</li>
              <li>Pilihan untuk kebutuhan usaha yang beragam</li>
              <li>Harga dan paket dijelaskan terbuka di setiap produk</li>
              <li>Kirim pertanyaan atau minta penawaran — tim kami yang menghubungi Anda</li>
              <li>Alur pemesanan disesuaikan jenis produk (unduh instan, desain kustom, implementasi, konsultasi)</li>
              <li>Semua produk contoh ditandai DEMO — bukan transaksi nyata</li>
            </ul>
          </div>
          <div className="about-visual">
            <div className="about-card">
              <span className="about-icon" aria-hidden="true">🚀</span>
              <h3>Cepat &amp; Mudah</h3>
              <p>Temukan produk digital dan layanan sesuai kebutuhan Anda.</p>
            </div>
            <div className="about-card">
              <span className="about-icon" aria-hidden="true">💬</span>
              <h3>Tindak Lanjut Jelas</h3>
              <p>Ajukan pertanyaan lewat formulir dan terima nomor referensi untuk tindak lanjut.</p>
            </div>
            <div className="about-card">
              <span className="about-icon" aria-hidden="true">🎯</span>
              <h3>Alur yang Jelas</h3>
              <p>Setiap produk menjelaskan langkah, revisi, & penyerahan hasil.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer" role="contentinfo">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <span className="brand-icon" aria-hidden="true">🧰</span>
            <span className="brand-name">Digital Toolbox</span>
            <p className="footer-desc">
              Ebook, desain, website, aplikasi, otomatisasi AI, analisis, & Google Bisnis untuk kebutuhan bisnis Anda.
            </p>
          </div>
          <div className="footer-links">
            <h4 className="footer-heading">Produk</h4>
            <ul>
              <li><Link to="/kategori/ebook">Ebook</Link></li>
              <li><Link to="/kategori/undangan-desain">Undangan &amp; Desain</Link></li>
              <li><Link to="/kategori/website">Website</Link></li>
              <li><Link to="/kategori/aplikasi">Aplikasi</Link></li>
              <li><Link to="/kategori/presentasi-slide">Presentasi &amp; Slide</Link></li>
              <li><Link to="/kategori/prompt-ai-tools">Prompt &amp; AI Tools</Link></li>
              <li><Link to="/kategori/konten-medsos">Konten &amp; Medsos</Link></li>
              <li><Link to="/kategori/dokumen-legalitas">Dokumen &amp; Legalitas</Link></li>
              <li><Link to="/kategori/identitas-mockup">Identitas &amp; Mockup</Link></li>
              <li><Link to="/kategori/ai-automation">AI Automation</Link></li>
              <li><Link to="/kategori/analisis-strategi">Analisis &amp; Strategi</Link></li>
              <li><Link to="/kategori/google-bisnis-maps">Google Bisnis &amp; Maps</Link></li>
            </ul>
          </div>
          <div className="footer-links">
            <h4 className="footer-heading">Perusahaan</h4>
            <ul>
              <li><Link to="/">Tentang Kami</Link></li>
              <li><Link to="/#kontak">Hubungi Kami</Link></li>
              {DEMO_ADMIN_ENABLED && (
                <li><Link to="/admin/login">Admin (Demo)</Link></li>
              )}
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; {CURRENT_YEAR} Digital Toolbox. Hak cipta dilindungi undang-undang.</p>
        </div>
      </div>
    </footer>
  );
}

function NotFoundPage() {
  return (
    <main className="empty-state" role="main">
      <span className="empty-icon" aria-hidden="true">🧭</span>
      <h1>404 — Halaman Tidak Ditemukan</h1>
      <p>Alamat yang Anda buka tidak tersedia.</p>
      <div className="error-actions">
        <Link to="/" className="btn-primary">Ke Beranda</Link>
        <Link to="/katalog" className="btn-outline">Lihat Katalog</Link>
        {DEMO_ADMIN_ENABLED && (
          <Link to="/admin/login" className="btn-outline">Admin (Demo)</Link>
        )}
      </div>
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/katalog" element={<CatalogPage />} />
          <Route path="/kategori/:category" element={<CatalogPage />} />
          <Route path="/produk/:slug" element={<ProductDetail />} />
          {AdminLogin && AdminLayout && AdminDashboard && AdminProducts && AdminInquiries && AdminCategories && [
            <Route
              key="admin-login"
              path="/admin/login"
              element={
                <Suspense fallback={<div className="admin-loading" role="status">Memuat…</div>}>
                  <AdminAuthProvider>
                    <AdminLogin />
                  </AdminAuthProvider>
                </Suspense>
              }
            />,
            <Route
              key="admin"
              path="/admin"
              element={
                <Suspense fallback={<div className="admin-loading" role="status">Memuat…</div>}>
                  <AdminAuthProvider>
                    <RequireAdmin>
                      <AdminLayout />
                    </RequireAdmin>
                  </AdminAuthProvider>
                </Suspense>
              }
            >
              <Route index element={<AdminDashboard />} />
              <Route path="produk" element={<AdminProducts />} />
              <Route path="kategori" element={<AdminCategories />} />
              <Route path="inquiry" element={<AdminInquiries />} />
            </Route>,
          ]}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <ApiStatusIndicator />
      </div>
    </BrowserRouter>
  );
}

export default App;