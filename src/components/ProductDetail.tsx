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
import { InquiryForm } from './InquiryForm';
import { InquiryDialog } from './InquiryDialog';
import { getModeForProduct } from './inquiryFields';
import './ProductDetail.css';

type TabName = 'ringkasan' | 'alur' | 'detail';

export function ProductDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [activeTab, setActiveTabState] = useState<TabName>('ringkasan');
  const [dialogOpen, setDialogOpen] = useState(false);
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
  const discountPercent = hasDiscount
    ? Math.round(((product.originalPrice! - product.price) / product.originalPrice!) * 100)
    : 0;

  const flowSteps = getOrderFlowSteps(product.orderFlow);
  const flowDescription = getOrderFlowDescription(product.orderFlow);
  const flowLabel = getOrderFlowLabel(product.orderFlow);
  const categoryLabel = product.categoryName ?? getCategoryLabel(product.category);
  const needsConsultation = isConsultationProduct(product);
  const related = (relatedQuery.data ?? [])
    .filter((item) => getProductSlug(item) !== getProductSlug(product))
    .slice(0, 4);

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
          <div className="product-detail-grid">
            <div className="product-gallery">
              <div className="main-image">
                <span className="product-emoji-large" aria-hidden="true">{product.image}</span>
                {product.isDemo && <span className="demo-badge-large" aria-label="Produk demo">DEMO</span>}
                {hasDiscount && <span className="discount-badge-large" aria-label={`${discountPercent}% diskon`}>-{discountPercent}%</span>}
              </div>
            </div>

            <div className="product-info">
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
                {product.isDemo && (
                  <span className="demo-notice" aria-label="Produk demo">
                    ⚠️ Produk ini adalah DEMO/contoh, bukan transaksi nyata
                  </span>
                )}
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
                {flowSteps.map((step) => (
                  <li key={step.step} className="flow-step">
                    <span className="flow-step-number">{step.step}</span>
                    <div className="flow-step-content">
                      <h4>{step.title}</h4>
                      <p>{step.description}</p>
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
              <div className="detail-section">
                <h3>🎯 Target Pengguna</h3>
                <p>{product.targetAudience}</p>
              </div>
              {product.deliverables.length > 0 && (
                <div className="detail-section">
                  <h3>📦 Yang Anda Terima (Rincian)</h3>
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
                {product.orderFlow === 'website-app-automation' && (
                  <p className="estimate-note">* Timeline dapat bervariasi tergantung kompleksitas & kecepatan feedback klien.</p>
                )}
              </div>
              {product.requirements.length > 0 && (
                <div className="detail-section">
                  <h3>📋 Data & Akses yang Harus Disiapkan</h3>
                  <ul className="requirements-list">
                    {product.requirements.map((item, i) => (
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
                  <p><strong>TIDAK termasuk:</strong> pencetakan, finishing (UV, foil, emboss), produksi merchandise, signage, cetak kemasan, maupun pengiriman barang fisik ke alamat Anda.</p>
                  <p>File yang diserahkan: format vektor (AI/SVG/PDF), sumber desain (Figma/PSD), dan render/mockup digital (PNG/JPG/MP4) sesuai detail produk.</p>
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
        <InquiryForm
          productId={product.id}
          productName={product.name}
          product={product}
          orderFlow={product.orderFlow}
          mode={getModeForProduct(needsConsultation)}
          requirements={product.requirements}
          title={needsConsultation ? 'Minta Konsultasi Produk Ini' : 'Formulir Pesanan'}
          description={
            needsConsultation
              ? 'Produk ini memerlukan diskusi kebutuhan terlebih dahulu — ceritakan kebutuhan Anda, tim kami akan menghubungi Anda tanpa kewajiban membeli.'
              : 'Isi data Anda untuk memesan produk ini. Tim kami akan menghubungi Anda via WhatsApp/email untuk konfirmasi pembayaran dan pengiriman.'
          }
        />
      </InquiryDialog>

      {related.length > 0 && (
        <section className="related-products" aria-label="Produk terkait">
          <div className="container">
            <h2 className="section-title">Produk Lainnya</h2>
            <div className="related-grid">
              {related.map((item) => (
                <Link key={item.id} to={`/produk/${getProductSlug(item)}`} className="related-card">
                  <span className="related-emoji" aria-hidden="true">{item.image}</span>
                  <span className="related-category">
                    {item.categoryName ?? getCategoryLabel(item.category)}
                  </span>
                  <h4 className="related-title">{item.name}</h4>
                  <span className="related-price">{getProductPriceLabel(item)}</span>
                </Link>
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
    return 'Konsultasi harga';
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
  };
  return icons[flow] || '📦';
}
