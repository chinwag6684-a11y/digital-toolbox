import { useState, useMemo } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { CategoryFilter } from './components/CategoryFilter';
import { ProductGrid } from './components/ProductGrid';
import { ProductDetail } from './components/ProductDetail';
import { ApiStatusIndicator } from './components/ApiStatusIndicator';
import { AdminAuthProvider, RequireAdmin } from './components/admin/AdminAuth';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminLayout } from './components/admin/AdminLayout';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AdminProducts } from './components/admin/AdminProducts';
import { CATEGORIES, type ProductCategory, getProductsByCategory } from './data/products';
import './App.css';

const CURRENT_YEAR = new Date().getFullYear();

function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();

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
          <button className="btn-primary" disabled>Masuk</button>
          <button className="btn-outline" disabled>Daftar</button>
        </div>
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
          <h1 id="hero-title" className="hero-title">Solusi Digital untuk Kebutuhan Bisnis Anda</h1>
          <p className="hero-subtitle">
            Temukan produk dan layanan digital untuk mendukung produktivitas
            dan pertumbuhan bisnis Anda dengan kualitas terjamin.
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
            <button type="submit" className="btn-primary btn-lg">Cari Produk</button>
          </form>
          <div className="hero-stats" aria-label="Statistik produk">
            <div className="stat">
              <span className="stat-value">Ebook</span>
              <span className="stat-label">Panduan &amp; template</span>
            </div>
            <div className="stat">
              <span className="stat-value">Desain</span>
              <span className="stat-label">Undangan &amp; materi visual</span>
            </div>
            <div className="stat">
              <span className="stat-value">Web &amp; App</span>
              <span className="stat-label">Solusi untuk bisnis</span>
            </div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-badge" aria-label="Terpercaya">🏆 Terpercaya</div>
          <div className="hero-card">
            <div className="card-icon" aria-hidden="true">💼</div>
            <div className="card-title">Digital Toolbox</div>
            <div className="card-desc">Semua kebutuhan digital Anda di satu tempat</div>
          </div>
        </div>
      </div>
    </section>
  );
}

function CatalogPage() {
  const { category } = useParams<{ category?: string }>();
  const categoryFromUrl: ProductCategory =
    category && CATEGORIES.some((c) => c.id === category)
      ? (category as ProductCategory)
      : 'all';
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ProductCategory>(categoryFromUrl);
  const [prevCategoryFromUrl, setPrevCategoryFromUrl] = useState(categoryFromUrl);

  // Pola React "adjust state during render": sinkronkan state lokal saat
  // parameter URL berubah (navigasi antar /kategori/*), tanpa effect.
  if (categoryFromUrl !== prevCategoryFromUrl) {
    setPrevCategoryFromUrl(categoryFromUrl);
    setActiveCategory(categoryFromUrl);
    setSearchQuery('');
  }

  const filteredProducts = useMemo(() => {
    let products = getProductsByCategory(activeCategory);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      products = products.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.longDescription.toLowerCase().includes(q) ||
        p.tags.some(t => t.toLowerCase().includes(q))
      );
    }
    return products;
  }, [activeCategory, searchQuery]);

  const handleCategoryChange = (cat: ProductCategory) => {
    setActiveCategory(cat);
    setSearchQuery('');
  };

  const activeCategoryObj = CATEGORIES.find(c => c.id === activeCategory);
  const emptyMessage = activeCategory === 'all'
    ? 'Belum ada produk tersedia'
    : `Tidak ada produk di kategori "${activeCategoryObj?.name}"`;
  const emptyDescription = activeCategory === 'all'
    ? 'Produk akan segera hadir. Silakan cek kembali nanti.'
    : 'Kategori ini belum memiliki produk aktif. Silakan pilih kategori lain.';

  return (
    <section id="katalog" className="catalog" aria-labelledby="catalog-title">
      <CategoryFilter
        activeCategory={activeCategory}
        onCategoryChange={handleCategoryChange}
      />
      <div className="container">
        <div className="section-header">
          <div className="section-header-flex">
            <div>
              <h2 id="catalog-title" className="section-title">Katalog Produk</h2>
              <p className="section-subtitle">
                Pilih produk terbaik untuk kebutuhan digital bisnis Anda
              </p>
            </div>
            <div className="catalog-count">{filteredProducts.length} produk ditemukan</div>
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

        <ProductGrid
          products={filteredProducts}
          emptyMessage={emptyMessage}
          emptyDescription={emptyDescription}
        />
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
      <Footer />
    </>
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
              <li>Proses pesanan dan pembayaran yang jelas</li>
              <li>File digital tersedia setelah pembayaran disetujui</li>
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
              <span className="about-icon" aria-hidden="true">🔒</span>
              <h3>Status Transparan</h3>
              <p>Pantau proses pesanan dan status pembayaran dengan jelas.</p>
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
              <li><a href="#tentang">Tentang Kami</a></li>
              <li><Link to="/admin/login">Admin (Demo)</Link></li>
              <li><a href="#">Karir</a></li>
              <li><a href="#">Kontak</a></li>
              <li><a href="#">Pusat Bantuan</a></li>
            </ul>
          </div>
          <div className="footer-links">
            <h4 className="footer-heading">Hukum</h4>
            <ul>
              <li><a href="#">Kebijakan Privasi</a></li>
              <li><a href="#">Syarat &amp; Ketentuan</a></li>
              <li><a href="#">Cookies</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; {CURRENT_YEAR} Digital Toolbox. Hak cipta dilindungi undang-undang.</p>
          <div className="footer-social">
            <a href="#" aria-label="Instagram">📷</a>
            <a href="#" aria-label="Twitter/X">🐦</a>
            <a href="#" aria-label="LinkedIn">💼</a>
          </div>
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
        <Link to="/admin/login" className="btn-outline">Admin (Demo)</Link>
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
          <Route path="/produk/:id" element={<ProductDetail />} />
          <Route
            path="/admin/login"
            element={
              <AdminAuthProvider>
                <AdminLogin />
              </AdminAuthProvider>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminAuthProvider>
                <RequireAdmin>
                  <AdminLayout />
                </RequireAdmin>
              </AdminAuthProvider>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="produk" element={<AdminProducts />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        <ApiStatusIndicator />
      </div>
    </BrowserRouter>
  );
}

export default App;