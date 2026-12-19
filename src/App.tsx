import { useState, useMemo, lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate, useParams, useSearchParams, Navigate } from 'react-router-dom';
import { CategoryFilter } from './components/CategoryFilter';
import { ProductGrid } from './components/ProductGrid';
import { ProductDetail } from './components/ProductDetail';
import { PublicInvitation } from './components/PublicInvitation';
import { ErrorState } from './components/ErrorBoundary';
import { InquiryDialog } from './components/InquiryDialog';
import { InquiryForm } from './components/InquiryForm';
import { SearchPage } from './components/SearchPage';
import { PaketPage } from './components/PaketPage';
import { FaqPage } from './components/FaqPage';
import { CaraPemesananPage } from './components/CaraPemesananPage';
import { KontakPage } from './components/KontakPage';
import { KebijakanPage } from './components/KebijakanPage';
import { SemuaKategoriPage } from './components/SemuaKategoriPage';
import { TestimonialsSection } from './components/Testimonials';
import { CustomerShowcase } from './components/CustomerShowcase';
import { ChatWidget } from './components/ChatWidget';
import { AdminAuthProvider, RequireAdmin } from './components/admin/AdminAuth';
import { OrderConfirmation } from './components/OrderConfirmation';
import { OrderTracking } from './components/OrderTracking';
import { UnifiedCheckout } from './components/UnifiedCheckout';
import { useCatalogCategories, useCatalogProducts } from './lib/catalog/hooks';
import './App.css';

import {
  type Product,
  type ProductCategory,
  CATEGORY_GROUPS,
  getGroupCategories,
  isConsultationProduct,
} from './data/products';

// Admin diaktifkan untuk development (demo MSW) dan production (REST API MySQL backend).
const DEMO_ADMIN_ENABLED = import.meta.env.DEV;
const ADMIN_ENABLED = true;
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
const AdminCategories = ADMIN_ENABLED
  ? lazy(() => import('./components/admin/AdminCategories').then((m) => ({ default: m.AdminCategories })))
  : null;
const AdminFormTemplates = ADMIN_ENABLED
  ? lazy(() => import('./components/admin/AdminFormTemplates').then((m) => ({ default: m.AdminFormTemplates })))
  : null;
const AdminOrderan = ADMIN_ENABLED
  ? lazy(() => import('./components/admin/AdminOrderan').then((m) => ({ default: m.AdminOrderan })))
  : null;
const AdminPengaturan = ADMIN_ENABLED
  ? lazy(() => import('./components/admin/AdminPengaturan').then((m) => ({ default: m.AdminPengaturan })))
  : null;

const CURRENT_YEAR = new Date().getFullYear();

function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  const scrollToSection = (id: string) => {
    setMenuOpen(false);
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
        <Link to="/" className="nav-brand" aria-label="DigitalBox - Beranda">
          <span className="brand-icon" aria-hidden="true">🧰</span>
          <span className="brand-name">DigitalBox</span>
        </Link>
        <button
          type="button"
          className="nav-toggle"
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span aria-hidden="true">{menuOpen ? '✕' : '☰'}</span>
        </button>
        <div id="primary-navigation" className={`nav-links${menuOpen ? ' open' : ''}`} role="menubar">
          <a href="#" className="nav-link" role="menuitem" onClick={(e) => { e.preventDefault(); scrollToSection('home'); }}>Beranda</a>
          <a href="#" className="nav-link" role="menuitem" onClick={(e) => { e.preventDefault(); scrollToSection('kategori'); }}>Kategori</a>
          <Link to="/katalog" className="nav-link" role="menuitem">Katalog</Link>
          <Link to="/paket" className="nav-link" role="menuitem">Paket &amp; Bundling</Link>
          <a href="#" className="nav-link" role="menuitem" onClick={(e) => { e.preventDefault(); scrollToSection('konsultasi'); }}>Konsultasi</a>
          <Link to="/cara-pemesanan" className="nav-link" role="menuitem">Cara Pemesanan</Link>
          <Link to="/order/track" className="nav-link" role="menuitem">Lacak Pesanan</Link>
          <a href="#" className="nav-link" role="menuitem" onClick={(e) => { e.preventDefault(); scrollToSection('tentang'); }}>Tentang Kami</a>
          <Link to="/faq" className="nav-link" role="menuitem">FAQ</Link>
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
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 8;
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc' | 'popular'>('default');
  const [openProduct, setOpenProduct] = useState<Product | null>(null);

  const categoriesQuery = useCatalogCategories();
  const productsQuery = useCatalogProducts(activeCategory);

  if (categoryFromUrl !== prevCategoryFromUrl) {
    setPrevCategoryFromUrl(categoryFromUrl);
    setActiveCategory(categoryFromUrl);
    setSearchQuery(searchFromUrl);
    setPage(1);
  }
  if (searchFromUrl !== prevSearchFromUrl) {
    setPrevSearchFromUrl(searchFromUrl);
    setSearchQuery(searchFromUrl);
    setPage(1);
  }

  const allProducts = useMemo(() => {
    const products = productsQuery.data ?? [];
    let filtered = products.filter((p) => {
      // Group/category filter
      if (activeCategory !== 'all') {
        const groupCats = getGroupCategories(activeCategory);
        const categoryMatch = groupCats.includes(p.category as ProductCategory) || p.category === activeCategory;
        if (!categoryMatch) return false;
      }
      return true;
    });
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      filtered = filtered.filter((p) =>
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.longDescription.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    // Sorting
    if (sortBy === 'price_asc') {
      filtered = [...filtered].sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
    } else if (sortBy === 'price_desc') {
      filtered = [...filtered].sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    } else if (sortBy === 'popular') {
      filtered = [...filtered].sort((a, b) => (b.reviewCount ?? 0) - (a.reviewCount ?? 0));
    }
    return filtered;
  }, [productsQuery.data, searchQuery, sortBy, activeCategory]);

  const totalPages = Math.max(1, Math.ceil(allProducts.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const paginatedProducts = allProducts.slice(start, start + PAGE_SIZE);

  const handleCategoryChange = (cat: string) => {
    setActiveCategory(cat);
    setSearchQuery('');
    setPage(1);
  };

  const categories = categoriesQuery.data ?? CATEGORY_GROUPS as { id: string; name: string; icon: string }[];
  const activeCategoryObj = categories.find((c) => c.id === activeCategory);
  const groupInfo = CATEGORY_GROUPS.find((g) => g.id === activeCategory);
  const emptyMessage = activeCategory === 'all'
    ? 'Belum ada produk tersedia'
    : `Tidak ada produk di "${groupInfo?.name ?? activeCategoryObj?.name ?? activeCategory}"`;
  const emptyDescription = activeCategory === 'all'
    ? 'Produk akan segera hadir. Silakan cek kembali nanti.'
    : 'Kategori ini belum memiliki produk aktif. Silakan pilih kategori lain.';

  return (
    <>
      <section id="katalog" className="catalog" aria-labelledby="catalog-title">
      {categoriesQuery.isLoading ? (
        <div className="container" style={{ textAlign: 'center', padding: '3rem 0' }}>
          <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }} aria-hidden="true">🔄</span>
          <p style={{ color: '#718078' }}>{'Memuat kategori…'}</p>
        </div>
      ) : (
        <>
          <CategoryFilter
            categories={categories}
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
                <div className="catalog-count">
                  {productsQuery.isLoading ? 'Memuat produk…' : `${allProducts.length} produk ditemukan`}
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
              <div className="catalog-filters">
                <select
                  className="catalog-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  aria-label="Urutkan produk"
                >
                  <option value="default">Urutan default</option>
                  <option value="price_asc">Harga terendah</option>
                  <option value="price_desc">Harga tertinggi</option>
                  <option value="popular">Populer</option>
                </select>
              </div>
              {searchQuery && (
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                >
                  Hapus filter
                </button>
              )}
            </div>

            {productsQuery.isLoading ? (
              <div className="container" style={{ textAlign: 'center', padding: '3rem 0' }}>
                <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }} aria-hidden="true">📦</span>
                <p style={{ color: '#718078' }}>{'Memuat produk…'}</p>
              </div>
            ) : productsQuery.isError ? (
              <ErrorState
                title="Gagal Memuat Katalog"
                message={productsQuery.error instanceof Error ? productsQuery.error.message : 'Terjadi kesalahan.'}
                onRetry={() => void productsQuery.refetch()}
              />
            ) : paginatedProducts.length === 0 ? (
              <div className="empty-state" role="status" aria-live="polite">
                <span className="empty-icon" aria-hidden="true">🔍</span>
                <h3>{emptyMessage}</h3>
                <p>{emptyDescription}</p>
              </div>
            ) : (
              <>
                <ProductGrid
                  products={paginatedProducts}
                  emptyMessage={emptyMessage}
                  emptyDescription={emptyDescription}
                  onOrder={(product) => {
                    setOpenProduct(product);
                  }}
                />
                {totalPages > 1 && (
                  <div className="container" style={{ marginTop: '0.5rem' }}>
                    <div className="pagination">
                      <button
                        type="button"
                        className="pagination-btn"
                        disabled={currentPage === 1}
                        onClick={() => setPage(currentPage - 1)}
                        aria-label="Halaman sebelumnya"
                      >
                        Sebelumnya
                      </button>
                      <span className="pagination-dots">
                        {currentPage} / {totalPages}
                      </span>
                      <button
                        type="button"
                        className="pagination-btn"
                        disabled={currentPage === totalPages}
                        onClick={() => setPage(currentPage + 1)}
                        aria-label="Halaman berikutnya"
                      >
                        Berikutnya
                      </button>
                    </div>
                  </div>
                )}
              </>
            )
          }
        </div>
        </>
      )}
    </section>
    
    {openProduct && (
      <InquiryDialog
        open={true}
        onClose={() => setOpenProduct(null)}
        title={isConsultationProduct(openProduct) ? `Minta Konsultasi: ${openProduct.name}` : `Pesan: ${openProduct.name}`}
      >
        <UnifiedCheckout product={openProduct} />
      </InquiryDialog>
    )}
  </>
  );
}

function HomePage() {
  const navigate = useNavigate();

  const handleSearch = (q: string) => {
    navigate(`/katalog?search=${encodeURIComponent(q)}`);
  };

  return (
    <>
      <Hero onSearch={handleSearch} />
      <CatalogPage />
      <AboutSection />
      <TestimonialsSection />
      <CustomerShowcase />
      <CaraPemesananSection />
      <ConsultationSection />
    </>
  );
}

function CaraPemesananSection() {
  return (
    <section id="cara-pemesanan" className="cara-pemesanan-section" aria-label="Cara Pemesanan">
      <div className="container">
        <div className="cara-pemesanan-header">
          <h2 className="cara-pemesanan-title">Cara Pemesanan di DigitalBox</h2>
          <p className="cara-pemesanan-subtitle">
            Pilih produk yang Anda butuhkan, bayar atau konsultasi, lalu terima hasilnya.
          </p>
        </div>
        <div className="cara-pemesanan-steps">
          <div className="cara-step">
            <div className="cara-step-number">1</div>
            <div className="cara-step-icon" aria-hidden="true">🔍</div>
            <h3 className="cara-step-title">Pilih Produk</h3>
            <p className="cara-step-desc">Telusuri katalog, filter menurut harga atau jenis, lalu klik produk untuk melihat detail lengkap.</p>
          </div>
          <div className="cara-step">
            <div className="cara-step-number">2</div>
            <div className="cara-step-icon" aria-hidden="true">💳</div>
            <h3 className="cara-step-title">Bayar atau Konsultasi</h3>
            <p className="cara-step-desc">Produk instan: bayar langsung via QRIS/VA/e-wallet. Jasa custom: klik "Minta Konsultasi" untuk discus kebutuhan.</p>
          </div>
          <div className="cara-step">
            <div className="cara-step-number">3</div>
            <div className="cara-step-icon" aria-hidden="true">📥</div>
            <h3 className="cara-step-title">Terima Hasil</h3>
            <p className="cara-step-desc">Unduhan digital dikirim via email/WhatsApp. Hasil jasa diserahkan sesuai estimasi waktu yang berlaku.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function ConsultationSection() {
  const [contactOpen, setContactOpen] = useState(false);

  return (
    <section id="konsultasi" className="consultation-section" aria-label="Konsultasi">
      <div className="consultation-container">
        <div className="consultation-card">
          <div className="consultation-badge">
            <span aria-hidden="true">💬</span>
            Konsultasi Gratis
          </div>
          <h2 className="consultation-title">Pertanyaan atau butuh bantuan memilih?</h2>
          <p className="consultation-desc">
            Buka formulir konsultasi di bawah — tim kami akan menghubungi Anda kembali.
            Untuk produk tertentu, gunakan tombol Pesan Sekarang atau Minta Konsultasi pada kartu produk.
          </p>
          <button
            type="button"
            className="consultation-btn"
            aria-haspopup="dialog"
            onClick={() => setContactOpen(true)}
          >
            💬 Buka Formulir Konsultasi
          </button>
          <InquiryDialog
            open={contactOpen}
            onClose={() => setContactOpen(false)}
            title="Konsultasi DigitalBox"
          >
            <InquiryForm
              mode="general"
              title="Konsultasi"
              description="Ceritakan kebutuhan bisnis Anda — tim kami akan menghubungi Anda untuk membahas solusi yang tepat."
            />
          </InquiryDialog>
        </div>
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
            <h2 id="about-title" className="section-title">Mengapa Memilih DigitalBox?</h2>
            <p className="about-desc">
              DigitalBox hadir untuk menyediakan produk dan layanan digital bagi bisnis.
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
              <p>Setiap produk menjelaskan langkah, revisi, &amp; penyerahan hasil.</p>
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
            <span className="brand-name">DigitalBox</span>
            <p className="footer-desc">
              Ebook, desain, website, aplikasi, otomatisasi AI, analisis, &amp; Support Bisnis UMKM untuk kebutuhan bisnis Anda.
            </p>
          </div>
          <div className="footer-links">
            <h4 className="footer-heading">Perusahaan</h4>
            <ul>
              <li><Link to="/">Tentang Kami</Link></li>
              <li><Link to="/paket">Paket &amp; Bundling</Link></li>
              <li><Link to="/#konsultasi">Konsultasi</Link></li>
              <li><Link to="/kontak">Kontak Kami</Link></li>
              {DEMO_ADMIN_ENABLED && (
                <li><Link to="/admin/login">Admin (Demo)</Link></li>
              )}
            </ul>
          </div>
          <div className="footer-links">
            <h4 className="footer-heading">Bantuan</h4>
            <ul>
              <li><Link to="/order/track">Lacak Pesanan</Link></li>
              <li><Link to="/cara-pemesanan">Cara Pemesanan</Link></li>
              <li><Link to="/faq">FAQ</Link></li>
              <li><Link to="/kebijakan">Kebijakan</Link></li>
              <li><Link to="/semua-kategori">Semua Kategori</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; {CURRENT_YEAR} DigitalBox. Hak cipta dilindungi undang-undang.</p>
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

function OrderanRedirect() {
  const location = useLocation();
  return <Navigate to={`/admin/orderan${location.search}`} replace />;
}

function AppRouter() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <div className="app">
        {!isAdmin && <Navbar />}
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/cari" element={<SearchPage />} />
          <Route path="/katalog" element={<CatalogPage />} />
          <Route path="/kategori/:category" element={<CatalogPage />} />
          <Route path="/produk/:slug" element={<ProductDetail />} />
          <Route path="/undangan/:slug" element={<PublicInvitation />} />
          <Route path="/order/confirmation" element={<OrderConfirmation />} />
          <Route path="/order/track" element={<OrderTracking />} />
          <Route path="/paket" element={<PaketPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/cara-pemesanan" element={<CaraPemesananPage />} />
          <Route path="/kontak" element={<KontakPage />} />
          <Route path="/kebijakan" element={<KebijakanPage />} />
          <Route path="/semua-kategori" element={<SemuaKategoriPage />} />
          {AdminLogin && AdminLayout && AdminDashboard && AdminProducts && AdminCategories && [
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
              <Route path="orderan" element={AdminOrderan ? <AdminOrderan /> : <OrderanRedirect />} />
              <Route path="inquiry" element={<OrderanRedirect />} />
              <Route path="order" element={<OrderanRedirect />} />
              {AdminPengaturan && <Route path="pengaturan" element={<AdminPengaturan />} />}
              {AdminFormTemplates && <Route path="template-form" element={<AdminFormTemplates />} />}
            </Route>,
          ]}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        {!isAdmin && <Footer />}
        {!isAdmin && <ChatWidget />}
      </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRouter />
    </BrowserRouter>
  );
}

export default App;
