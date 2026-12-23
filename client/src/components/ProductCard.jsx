import { Link } from 'react-router-dom'
import {
  formatRupiah, publicImageUrl, waChatUrl, renderWaTemplate,
  DEFAULT_WA_INQUIRY_TEMPLATE,
} from '../utils.js'
import { siteBase, DEFAULT_BRAND } from '../seo.js'

export default function ProductCard({ product, whatsapp, settings, index = 0 }) {
  const img = product.images?.[0]?.url
  const hasDiscount = product.discountPrice && product.discountPrice < product.price
  const effectivePrice = hasDiscount ? product.discountPrice : product.price
  const phone = settings?.whatsapp || whatsapp
  const inquiryTemplate = String(settings?.waInquiryTemplate || '').trim() || DEFAULT_WA_INQUIRY_TEMPLATE
  const inquiryMessage = renderWaTemplate(inquiryTemplate, {
    brand: settings?.brandName || DEFAULT_BRAND,
    product: product.name,
    category: product.category?.name || '',
    price: formatRupiah(effectivePrice),
    url: `${siteBase(settings)}/produk/${product.slug}`,
  })
  const waHref = waChatUrl(phone, inquiryMessage)
  return (
    <article
      className="product-card"
      data-reveal
      style={{ '--reveal-delay': Math.min(index, 5) }}
    >
      <Link to={`/produk/${product.slug}`} className="product-card-image-wrap">
        {img ? (
          <img
            src={publicImageUrl(img)}
            alt={`${product.name}${product.category?.name ? ` — ${product.category.name}` : ''}`}
            className="product-card-image"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="product-card-placeholder"><span>Rangkaian bunga</span></div>
        )}
        {hasDiscount && <span className="badge product-card-badge">Promo</span>}
      </Link>
      <div className="product-card-body">
        <p className="product-card-category">{product.category?.name || 'Rangkaian'}</p>
        <h3 className="product-card-name">
          <Link to={`/produk/${product.slug}`}>{product.name}</Link>
        </h3>
        <div className="product-card-price">
          <span className="price">{formatRupiah(hasDiscount ? product.discountPrice : product.price)}</span>
          {hasDiscount && <span className="price-old">{formatRupiah(product.price)}</span>}
        </div>
        <a className="btn btn-outline btn-sm product-card-btn" href={waHref} target="_blank" rel="noreferrer">
          Pesan via WhatsApp
        </a>
      </div>
    </article>
  )
}
