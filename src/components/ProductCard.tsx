import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  type Product,
  formatRupiah,
  getCategoryLabel,
  getProductPriceLabel,
  getProductSlug,
  isConsultationProduct,
} from '../data/products';
import { InquiryDialog } from './InquiryDialog';
import { InquiryForm } from './InquiryForm';
import { getModeForProduct } from './inquiryFields';
import './ProductCard.css';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const hasDiscount = product.originalPrice && product.originalPrice > product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.originalPrice! - product.price) / product.originalPrice!) * 100)
    : 0;
  const needsConsultation = isConsultationProduct(product);
  const mode = getModeForProduct(needsConsultation);

  return (
    <article className="product-card" data-product-id={product.id}>
      <Link
        to={`/produk/${getProductSlug(product)}`}
        className="product-link"
        aria-label={`Lihat detail ${product.name}`}
      >
        <div className="product-image">
          <span className="product-emoji" aria-hidden="true">{product.image}</span>
          {product.isDemo && <span className="demo-badge" aria-label="Produk demo">DEMO</span>}
          {hasDiscount && <span className="discount-badge" aria-label={`${discountPercent}% diskon`}>-{discountPercent}%</span>}
        </div>
        <div className="product-content">
          <div className="product-labels">
            <span className="product-category">
              {product.categoryName ?? getCategoryLabel(product.category)}
            </span>
            {needsConsultation && (
              <span className="product-consultation">Konsultasi</span>
            )}
          </div>
          <h3 className="product-title">{product.name}</h3>
          <p className="product-desc">{product.shortDescription}</p>
          <div className="product-footer">
            <div className="product-price-wrapper">
              {hasDiscount && (
                <span className="product-original-price" aria-label="Harga asli">{formatRupiah(product.originalPrice!)}</span>
              )}
              <span className="product-price">{getProductPriceLabel(product)}</span>
            </div>
            <span className="product-cta" aria-hidden="true">Lihat detail →</span>
          </div>
        </div>
      </Link>
      <div className="product-card-actions">
        <button
          type="button"
          className="btn-primary product-card-action"
          aria-haspopup="dialog"
          aria-label={`${needsConsultation ? 'Minta konsultasi untuk' : 'Pesan'} ${product.name}`}
          onClick={() => setDialogOpen(true)}
        >
          {needsConsultation ? '💬 Minta Konsultasi' : '🛒 Pesan Sekarang'}
        </button>
      </div>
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
          mode={mode}
          requirements={product.requirements}
          title={needsConsultation ? 'Minta Konsultasi Produk Ini' : 'Formulir Pesanan'}
          description={
            needsConsultation
              ? 'Produk ini memerlukan diskusi kebutuhan terlebih dahulu — ceritakan kebutuhan Anda, tim kami akan menghubungi Anda tanpa kewajiban membeli.'
              : 'Isi data Anda untuk memesan produk ini. Tim kami akan menghubungi Anda via WhatsApp/email untuk konfirmasi pembayaran dan pengiriman.'
          }
        />
      </InquiryDialog>
    </article>
  );
}
