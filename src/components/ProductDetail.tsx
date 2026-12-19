import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  formatRupiah,
  getCategoryLabel,
  getOrderFlowDescription,
  getOrderFlowLabel,
  getOrderFlowSteps,
  getProductPriceLabel,
  getProductSlug,
  isConsultationProduct,
  type Product,
  type ProductPlan,
} from '../data/products';
import { useCatalogProduct, useCatalogProducts } from '../lib/catalog/hooks';
import { ProductDetailSkeleton } from './Skeleton';
import { ErrorState } from './ErrorBoundary';
import { InquiryDialog } from './InquiryDialog';
import { UnifiedCheckout } from './UnifiedCheckout';
import { ProductCard } from './ProductCard';
import './ProductDetail.css';

type TabName = 'ringkasan' | 'alur' | 'detail';

const KULINER_BRAND_IDENTITY_ID = 'kuliner-brand-1';
const KULINER_BRAND_IDENTITY_SLUG = 'paket-brand-identity-usaha-kuliner-desain-cetak';

function isKulinerBrandIdentity(product: Product | null): boolean {
  if (!product) return false;
  return product.id === KULINER_BRAND_IDENTITY_ID || getProductSlug(product) === KULINER_BRAND_IDENTITY_SLUG;
}

export function ProductDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [activeTab, setActiveTabState] = useState<TabName>('ringkasan');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedProcurement, setSelectedProcurement] = useState<string>('');
  const productQuery = useCatalogProduct(slug ?? '');
  const product = productQuery.data ?? null;
  const relatedQuery = useCatalogProducts(product?.category ?? 'all', '', Boolean(product));

  if (productQuery.isLoading) {
    return <ProductDetailSkeleton />;
  }

  if (productQuery.isError) {
    return (
      <div className="product-detail-not-found">
        <div className="container">
          <ErrorState
            title="Gagal Memuat Produk"
            message={productQuery.error instanceof Error ? productQuery.error.message : 'Terjadi kesalahan.'}
            onRetry={() => void productQuery.refetch()}
          />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="product-detail-not-found">
        <div className="container">
          <div className="not-found-content">
            <span className="not-found-icon" aria-hidden="true">🔍</span>
            <h2>Produk tidak ditemukan</h2>
            <p>Produk yang Anda cari tidak tersedia atau sudah tidak aktif.</p>
            <Link to="/katalog" className="btn-primary">
              Kembali ke Katalog
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const hasDiscount = Boolean(product.originalPrice && product.originalPrice > product.price);

  const flowSteps = getOrderFlowSteps(product.orderFlow);
  const flowDescription = getOrderFlowDescription(product.orderFlow);
  const flowLabel = getOrderFlowLabel(product.orderFlow);
  const categoryLabel = product.categoryName ?? getCategoryLabel(product.category);
  const needsConsultation = isConsultationProduct(product);
  const related = (relatedQuery.data ?? [])
    .filter((item) => getProductSlug(item) !== getProductSlug(product))
    .slice(0, 4);

  const isKulinerProduct = isKulinerBrandIdentity(product);

  if (isKulinerProduct) {
    return renderKulinerBrandIdentity(
      product,
      related,
      dialogOpen,
      setDialogOpen,
      selectedProcurement,
      setSelectedProcurement
    );
  }

  return renderStandardProductDetail(
    product,
    related,
    hasDiscount,
    flowSteps,
    flowDescription,
    flowLabel,
    categoryLabel,
    needsConsultation,
    activeTab,
    setActiveTabState,
    dialogOpen,
    setDialogOpen
  );
}

function renderKulinerBrandIdentity(
  product: Product,
  related: Product[],
  dialogOpen: boolean,
  setDialogOpen: (open: boolean) => void,
  selectedProcurement: string,
  setSelectedProcurement: (value: string) => void
) {
  const procurementOptions = [
    { id: 'desain-cetak', label: 'Desain + Cetak/Produksi', desc: 'Desain dan produksi barang fisik dalam satu paket lengkap' },
    { id: 'desain-saja', label: 'Desain Saja', desc: 'File desain digital (vektor, siap cetak) tanpa produksi fisik' },
    { id: 'cetak-saja', label: 'Cetak/Produksi Saja', desc: 'Produksi barang fisik dari file desain yang sudah Anda miliki' },
    { id: 'konsultasi', label: 'Konsultasi', desc: 'Diskusikan kebutuhan terlebih dahulu sebelum menentukan paket' },
  ];

  return (
    <div className="product-detail product-detail-kuliner">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <div className="container">
          <ol className="breadcrumb-list">
            <li><Link to="/">Beranda</Link></li>
            <li><Link to="/katalog">Katalog</Link></li>
            <li><Link to={`/kategori/${product.category}`}>{product.categoryName ?? getCategoryLabel(product.category)}</Link></li>
            <li aria-current="page">{product.name}</li>
          </ol>
        </div>
      </nav>

      <section className="product-detail-header" aria-labelledby="product-title">
        <div className="container">
          <div className="product-info-full-kuliner">
            <span className="product-category">{product.categoryName ?? getCategoryLabel(product.category)}</span>
            <h1 id="product-title" className="product-title-detail">{product.name}</h1>

            <div className="product-badges">
              <span className="product-badge">Branding Kuliner</span>
              {product.estimatedText ? (
                <span className="product-badge">⏱️ {product.estimatedText}</span>
              ) : product.estimatedDays > 0 ? (
                <span className="product-badge">⏱️ Estimasi: {product.estimatedDays} hari kerja</span>
              ) : null}
            </div>

            <p className="product-desc-detail-kuliner">
              Paket lengkap untuk membangun identitas dan kebutuhan usaha kuliner, mulai dari logo, kemasan, perlengkapan promosi, hingga sistem digital. Membantu bisnis tampil lebih profesional, mudah ditemukan, dan siap berkembang.
            </p>

            <div className="product-scope" aria-label="Cakupan paket">
              <h2 className="product-scope-title">Apa Saja yang Termasuk?</h2>
              <div className="scope-grid">
                <ScopeCard
                  icon="🏷️"
                  title="A. Identitas Brand"
                  items={[
                    'Logo dan identitas usaha',
                    'Setup WhatsApp Business',
                    'Google Business Profile dan Google Maps',
                    'QR WhatsApp dan QR Maps',
                    'Kartu nama digital',
                  ]}
                />
                <ScopeCard
                  icon="📦"
                  title="B. Kemasan Produk"
                  items={[
                    'Box, pouch, botol, cup, jar, lunch box',
                    'Stiker logo dan label produk',
                    'Segel kemasan dan kartu ucapan',
                  ]}
                />
                <ScopeCard
                  icon="📢"
                  title="C. Promosi & Marketing"
                  items={[
                    'Banner, menu, daftar harga, brosur, voucher',
                    'Setup Instagram dan Facebook',
                    'Template desain dan konten promosi',
                  ]}
                />
                <ScopeCard
                  icon="👕"
                  title="D. Perlengkapan Usaha"
                  items={[
                    'Seragam dan apron',
                    'Nota dan stempel',
                    'Label produksi dan kedaluwarsa',
                    'Kartu member dan perlengkapan lainnya',
                  ]}
                />
                <ScopeCard
                  icon="💻"
                  title="E. Sistem Digital"
                  items={[
                    'Website dan katalog online',
                    'Sistem pemesanan dan toko online',
                    'Aplikasi kasir dan manajemen stok',
                    'Sistem catering dan food cost',
                    'Laporan usaha dan otomatisasi WhatsApp',
                  ]}
                />
              </div>
            </div>

            <div className="product-procurement" aria-label="Pilihan pengadaan">
              <h2 className="product-procurement-title">Pilih Kebutuhan Layanan</h2>
              <div className="procurement-grid">
                {procurementOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`procurement-card ${selectedProcurement === opt.id ? 'selected' : ''}`}
                    onClick={() => setSelectedProcurement(opt.id)}
                  >
                    <div className="procurement-icon">✦</div>
                    <h3>{opt.label}</h3>
                    <p>{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="product-price-kuliner">
              <div className="price-notice">
                <h3>Harga Menyesuaikan Kebutuhan</h3>
                <p>Setiap usaha memiliki kebutuhan dan spesifikasi berbeda. Konsultasikan kebutuhan Anda untuk mendapatkan estimasi biaya dan penawaran yang sesuai.</p>
                <p className="price-note">Biaya produksi dihitung berdasarkan jenis produk, jumlah, ukuran, bahan, dan lokasi pengiriman.</p>
              </div>
            </div>

            <div className="product-actions-kuliner">
              <button
                type="button"
                className="btn-primary btn-lg btn-kuliner-cta"
                onClick={() => setDialogOpen(true)}
                disabled={!selectedProcurement}
              >
                {selectedProcurement ? 'Konsultasikan Kebutuhan' : 'Pilih kebutuhan layanan terlebih dahulu'}
              </button>
            </div>

            <section className="product-preview-section" aria-label="Pratinjau produk">
              <div className="container">
                <h2 className="preview-section-title">Pratinjau Produk</h2>
                {product.previewImages && product.previewImages.length > 0 ? (
                  <ProductPreviewCarousel product={product} />
                ) : (
                  <p className="preview-not-available">Pratinjau belum tersedia</p>
                )}
              </div>
            </section>
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="related-products" aria-label="Produk terkait">
          <div className="container">
            <h2 className="section-title">Produk Lainnya</h2>
            <div className="product-grid">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        </section>
      )}

      <InquiryDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={`Konsultasikan: ${product.name}`}
      >
        <UnifiedCheckout product={product} />
      </InquiryDialog>
    </div>
  );
}

function ScopeCard({ icon, title, items }: { icon: string; title: string; items: string[] }) {
  return (
    <article className="scope-card">
      <div className="scope-icon">{icon}</div>
      <h3>{title}</h3>
      <ul>
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </article>
  );
}

function renderStandardProductDetail(
  product: Product,
  related: Product[],
  hasDiscount: boolean,
  flowSteps: string[],
  flowDescription: string,
  flowLabel: string,
  categoryLabel: string,
  needsConsultation: boolean,
  activeTab: TabName,
  setActiveTabState: (tab: TabName) => void,
  dialogOpen: boolean,
  setDialogOpen: (open: boolean) => void
) {
  return (
    <div className="product-detail">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <div className="container">
          <ol className="breadcrumb-list">
            <li><Link to="/">Beranda</Link></li>
            <li><Link to="/katalog">Katalog</Link></li>
            <li><Link to={`/kategori/${product.category}`}>{categoryLabel}</Link></li>
            <li aria-current="page">{product.name}</li>
          </ol>
        </div>
      </nav>

      <section className="product-detail-header" aria-labelledby="product-title">
        <div className="container">
          <div className="product-info-full">
              <span className="product-category">{categoryLabel}</span>
              <h1 id="product-title" className="product-title-detail">{product.name}</h1>

              <div className="product-meta-detail">
                <span className="product-flow-detail">
                  {getOrderFlowIcon(product.orderFlow)} {flowLabel}
                </span>
                {product.estimatedDays > 0 && (
                  <span className="product-estimate-detail">
                    📅 Estimasi: {product.estimatedDays} hari kerja
                  </span>
                )}
                {product.estimatedText && (
                  <span className="product-estimate-detail">🗓️ {product.estimatedText}</span>
                )}
                {needsConsultation && (
                  <span className="product-consultation-detail">Butuh konsultasi</span>
                )}
              </div>

              <p className="product-desc-detail">{product.longDescription}</p>

              <div className="product-price-detail">
                {hasDiscount && (
                  <span className="product-original-price-detail" aria-label="Harga asli">
                    {formatRupiah(product.originalPrice!)}
                  </span>
                )}
                <span className="product-price-main">{getProductPriceLabel(product)}</span>
              </div>

              {product.plans && product.plans.length > 0 && (
                <div className="product-plans" aria-label="Paket tersedia">
                  <h2 className="product-plans-title">Paket tersedia</h2>
                  <div className="product-plan-list">
                    {product.plans.map((plan) => (
                      <article key={plan.id} className="product-plan-card">
                        <div className="product-plan-head">
                          <h3>{plan.name}</h3>
                          <span>{getPlanPriceLabel(plan)}</span>
                        </div>
                        {plan.features.length > 0 && (
                          <ul>
                            {plan.features.map((feature) => (
                              <li key={feature}>{feature}</li>
                            ))}
                          </ul>
                        )}
                      </article>
                    ))}
                  </div>
                </div>
              )}

              <div className="product-actions">
                <button
                  type="button"
                  className="btn-primary btn-lg"
                  aria-haspopup="dialog"
                  onClick={() => setDialogOpen(true)}
                >
                  {needsConsultation ? '💬 Minta Konsultasi' : '🛒 Pesan Sekarang'}
                </button>
                <button
                  type="button"
                  className="btn-outline btn-lg"
                  onClick={() => {
                    setActiveTabState('alur');
                    document.getElementById('product-flow')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  Lihat Alur Pemesanan
                </button>
                <Link className="btn-outline btn-lg" to="/katalog">
                  Lihat Produk Lain
                </Link>
              </div>

              {!needsConsultation && (
                <p className="product-standard-note">
                  Harga tetap dengan alur pemesanan standar — tanpa konsultasi awal.
                </p>
              )}

              {product.tags.length > 0 && (
                <div className="product-tags" aria-label="Tag produk">
                  {product.tags.map((tag) => (
                    <span key={tag} className="product-tag">{tag}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

      <section className="product-preview-section" aria-label="Pratinjau produk">
        <div className="container">
          <h2 className="preview-section-title">Pratinjau Produk</h2>
          {product.previewImages && product.previewImages.length > 0 ? (
            <ProductPreviewCarousel product={product} />
          ) : (
            <p className="preview-not-available">Pratinjau belum tersedia</p>
          )}
        </div>
      </section>

      <section id="product-flow" className="product-detail-sections">
        <div className="container">
          <div className="detail-tabs" role="tablist" aria-label="Detail produk">
            <button
              role="tab"
              aria-selected={activeTab === 'ringkasan'}
              aria-controls="panel-ringkasan"
              id="tab-ringkasan"
              className={`detail-tab ${activeTab === 'ringkasan' ? 'active' : ''}`}
              onClick={() => setActiveTabState('ringkasan')}
            >
              Ringkasan
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'alur'}
              aria-controls="panel-alur"
              id="tab-alur"
              className={`detail-tab ${activeTab === 'alur' ? 'active' : ''}`}
              onClick={() => setActiveTabState('alur')}
            >
              Alur Pemesanan
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'detail'}
              aria-controls="panel-detail"
              id="tab-detail"
              className={`detail-tab ${activeTab === 'detail' ? 'active' : ''}`}
              onClick={() => setActiveTabState('detail')}
            >
              Detail Lengkap
            </button>
          </div>

          <div
            role="tabpanel"
            id="panel-ringkasan"
            aria-labelledby="tab-ringkasan"
            className={`detail-panel ${activeTab === 'ringkasan' ? 'active' : ''}`}
            hidden={activeTab !== 'ringkasan'}
          >
            <div className="detail-grid">
              <div className="detail-section">
                <h3>🎯 Target Pengguna</h3>
                <p>{product.targetAudience}</p>
              </div>
              {product.deliverables.length > 0 && (
                <div className="detail-section">
                  <h3>📦 Yang Anda Terima</h3>
                  <ul className="deliverables-list">
                    {product.deliverables.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="detail-section">
                <h3>⏱️ Estimasi Waktu</h3>
                <p>
                  {product.estimatedText
                    ? product.estimatedText
                    : product.estimatedDays === 0
                    ? 'Instan (file siap unduh setelah pembayaran dikonfirmasi)'
                    : `${product.estimatedDays} hari kerja setelah brief/data lengkap diterima`}
                </p>
              </div>
              {product.requirements.length > 0 && (
                <div className="detail-section">
                  <h3>📋 Data & Akses yang Dibutuhkan</h3>
                  <ul className="requirements-list">
                    {product.requirements.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          <div
            role="tabpanel"
            id="panel-alur"
            aria-labelledby="tab-alur"
            className={`detail-panel ${activeTab === 'alur' ? 'active' : ''}`}
            hidden={activeTab !== 'alur'}
          >
            <div className="flow-section">
              <p className="flow-description">{flowDescription}</p>
              <ol className="flow-steps" aria-label="Langkah-langkah pemesanan">
                {flowSteps.map((step, index) => (
                  <li key={String(index)} className="flow-step">
                    <span className="flow-step-number">{index + 1}</span>
                    <div className="flow-step-content">
                      <h4>{step}</h4>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {product.revisionPolicy && (
              <div className="revision-policy">
                <h3>📝 Ketentuan Revisi</h3>
                <p>{product.revisionPolicy}</p>
              </div>
            )}

            {product.deliveryMethod && (
              <div className="delivery-method">
                <h3>📤 Cara Penyerahan Hasil</h3>
                <p>{product.deliveryMethod}</p>
                {product.category === 'identitas-mockup' && (
                  <div className="identitas-notice" role="alert">
                    <strong>⚠️ Penting:</strong> Hasil berupa file desain digital/siap cetak.
                    <strong>TIDAK termasuk pencetakan, produksi barang fisik, maupun pengiriman barang.</strong>
                  </div>
                )}
              </div>
            )}
          </div>

          <div
            role="tabpanel"
            id="panel-detail"
            aria-labelledby="tab-detail"
            className={`detail-panel ${activeTab === 'detail' ? 'active' : ''}`}
            hidden={activeTab !== 'detail'}
          >
            <div className="detail-grid">
              <div className="detail-section full-width">
                <h3>📖 Deskripsi Lengkap</h3>
                <p>{product.longDescription}</p>
              </div>
              {product.deliverables.length > 0 && (
                <div className="detail-section">
                  <h3>📦 Yang Anda Terima</h3>
                  <ul className="deliverables-list">
                    {product.deliverables.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {product.revisionPolicy && (
                <div className="detail-section">
                  <h3>📝 Ketentuan Revisi</h3>
                  <p>{product.revisionPolicy}</p>
                </div>
              )}
              {product.deliveryMethod && (
                <div className="detail-section">
                  <h3>📤 Cara Penyerahan Hasil</h3>
                  <p>{product.deliveryMethod}</p>
                </div>
              )}
              {product.category === 'identitas-mockup' && (
                <div className="detail-section full-width identitas-notice" role="alert">
                  <h3>⚠️ Catatan Khusus: Identitas & Mockup</h3>
                  <p><strong>Hasil berupa file desain digital/siap cetak.</strong></p>
                  <p><strong>TIDAK termasuk:</strong> pencetakan, finishing, produksi merchandise, signage, cetak kemasan, pengiriman barang fisik.</p>
                  <p>File yang diserahkan: vektor (AI/SVG/PDF), sumber desain (Figma/PSD), dan render/mockup digital sesuai detail produk.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <InquiryDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={needsConsultation ? `Minta Konsultasi: ${product.name}` : `Pesan: ${product.name}`}
      >
        <UnifiedCheckout product={product} />
      </InquiryDialog>

      {related.length > 0 && (
        <section className="related-products" aria-label="Produk terkait">
          <div className="container">
            <h2 className="section-title">Produk Lainnya</h2>
            <div className="product-grid">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function getPlanPriceLabel(plan: ProductPlan): string {
  if (plan.billingType === 'custom_quote' || plan.priceAmount === null) {
    return 'Minta penawaran';
  }
  const suffix = plan.billingType === 'monthly'
    ? ' / bulan'
    : plan.billingType === 'yearly'
    ? ' / tahun'
    : '';
  return `${formatRupiah(plan.priceAmount)}${suffix}`;
}

function getOrderFlowIcon(flow: Product['orderFlow']): string {
  const icons: Record<Product['orderFlow'], string> = {
    'instant-download': '⚡',
    'custom-design': '✏️',
    'website-app-automation': '🔧',
    'analysis-consultation': '📋',
    'legalitas-pengurusan': '⚖️',
    'brand-identity-kuliner': '🍽️',
  };
  return icons[flow] || '📦';
}

function ProductPreviewCarousel({
  product,
}: {
  product: Product;
}) {
  const previewImages = product.previewImages ?? [];
  const isEbook = product.category === 'ebook';
  const MAX_EBOOK_PREVIEW = 5;
  const displayImages = isEbook ? previewImages.slice(0, MAX_EBOOK_PREVIEW) : previewImages;
  const hasMoreEbookPages = isEbook && previewImages.length > MAX_EBOOK_PREVIEW;
  const [selectedIndex, setSelectedIndex] = useState(0);

  const handleSelect = (index: number) => {
    setSelectedIndex(index);
  };

  const handleThumbKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + displayImages.length) % displayImages.length);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % displayImages.length);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setSelectedIndex(index);
    }
  };

  const handlePrev = () => {
    setSelectedIndex((prev) => (prev - 1 + displayImages.length) % displayImages.length);
  };

  const handleNext = () => {
    setSelectedIndex((prev) => (prev + 1) % displayImages.length);
  };

  return (
    <div className="product-preview-carousel" aria-label={`Pratinjau produk ${product.name}`}>
      <div className="preview-main">
        <button
          type="button"
          className="preview-nav preview-prev"
          aria-label="Pratinjau sebelumnya"
          onClick={handlePrev}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handlePrev();
            }
          }}
          tabIndex={0}
        >
          <span aria-hidden="true">&#9664;</span>
          <span className="visually-hidden">Sebelumnya</span>
        </button>
        <img
          src={displayImages[selectedIndex]}
          alt={`Pratinjau ${selectedIndex + 1} dari ${displayImages.length} untuk ${product.name}`}
          className="preview-main-image"
          loading="lazy"
          decoding="async"
        />
        <button
          type="button"
          className="preview-nav preview-next"
          aria-label="Pratinjau berikutnya"
          onClick={handleNext}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleNext();
            }
          }}
          tabIndex={0}
        >
          <span aria-hidden="true">&#9654;</span>
          <span className="visually-hidden">Berikutnya</span>
        </button>
      </div>
      <div className="preview-thumbnails" aria-label="Pilih halaman pratinjau">
        {displayImages.map((src, idx) => (
          <button
            key={idx}
            type="button"
            className={`preview-thumb ${selectedIndex === idx ? 'active' : ''}`}
            aria-label={`Halaman pratinjau ${idx + 1} untuk ${product.name}`}
            aria-current={selectedIndex === idx ? 'true' : undefined}
            aria-checked={selectedIndex === idx}
            role="radio"
            tabIndex={0}
            onClick={() => handleSelect(idx)}
            onKeyDown={(e) => handleThumbKeyDown(e, idx)}
          >
            <img
              src={src}
              alt={`Thumbnail pratinjau ${idx + 1} ${product.name}`}
              className="preview-thumb-img"
              loading="lazy"
              decoding="async"
            />
          </button>
        ))}
      </div>
      {hasMoreEbookPages && (
        <p className="preview-ebook-note">
          Pratinjau dibatasi maksimal 5 halaman. Hubungi CS atau beli produk untuk mendapatkan isi lengkap.
        </p>
      )}
      <p className="preview-count">
        {selectedIndex + 1} dari {displayImages.length}
      </p>
    </div>
  );
}