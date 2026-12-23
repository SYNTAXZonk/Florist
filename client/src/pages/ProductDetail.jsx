import { useEffect, useState } from 'react'
import { useParams, Link, useOutletContext } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { get } from '../api.js'
import { formatRupiah, publicImageUrl } from '../utils.js'
import ProductCard from '../components/ProductCard.jsx'
import WhatsAppOrderForm from '../components/WhatsAppOrderForm.jsx'
import Seo from '../components/Seo.jsx'
import { siteBase, productJsonLd, breadcrumbJsonLd, truncate, DEFAULT_BRAND } from '../seo.js'

function ProductSkeleton() {
  return (
    <div className="container product-detail-page" aria-label="Memuat produk" aria-busy="true">
      <div className="product-detail product-skeleton">
        <div className="skeleton-block skeleton-gallery shimmer" />
        <div className="product-info">
          <div className="skeleton-block skeleton-line w25 shimmer" />
          <div className="skeleton-block skeleton-line tall w80 shimmer" />
          <div className="skeleton-block skeleton-line w40 shimmer" />
          <div className="skeleton-block skeleton-line w100 shimmer" />
          <div className="skeleton-block skeleton-line w90 shimmer" />
          <div className="skeleton-block skeleton-line w70 shimmer" />
          <div className="skeleton-block skeleton-btn shimmer" />
        </div>
      </div>
    </div>
  )
}

export default function ProductDetail() {
  const { slug } = useParams()
  const { settings } = useOutletContext() || {}
  const [product, setProduct] = useState(null)
  const [related, setRelated] = useState([])
  const [activeImg, setActiveImg] = useState(0)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setNotFound(false)
    setActiveImg(0)
    setProduct(null)
    setRelated([])
    get(`/api/products/${slug}`)
      .then((p) => {
        if (!active) return
        setProduct(p)
        if (p.category?.slug) {
          get(`/api/products?category=${encodeURIComponent(p.category.slug)}&limit=5`).then((list) => {
            if (active) setRelated(list.filter(x => x.id !== p.id).slice(0, 4))
          }).catch(() => {})
        }
      })
      .catch((e) => { if (active && e.status === 404) setNotFound(true) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [slug])

  if (loading) return <ProductSkeleton />

  if (notFound || !product) return (
    <>
      <Seo
        settings={settings}
        title={`Produk Tidak Ditemukan | ${settings?.brandName || DEFAULT_BRAND}`}
        description="Produk yang Anda cari tidak tersedia atau sudah tidak dijual."
        path="/katalog"
        noindex
      />
      <div className="container section">
        <div className="catalog-state" data-reveal="fade">
          <p className="catalog-empty-title">Produk tidak ditemukan.</p>
          <Link to="/katalog" className="btn btn-outline" style={{ marginTop: 16 }}>Kembali ke katalog</Link>
        </div>
      </div>
    </>
  )

  const images = product.images?.length ? product.images : []
  const mainImg = images[activeImg]?.url || images[0]?.url
  const hasDiscount = product.discountPrice && product.discountPrice < product.price
  const effectivePrice = hasDiscount ? product.discountPrice : product.price
  const specs = product.specs && typeof product.specs === 'object' ? product.specs : {}
  const specEntries = Object.entries(specs).filter(([, v]) => v)

  const brand = settings?.brandName || DEFAULT_BRAND
  const base = siteBase(settings)
  const seoTitle = product.metaTitle || `${product.name} | ${brand}`
  const seoDescription = truncate(
    product.metaDescription || product.description || `${product.name} dari ${brand}. Rangkaian bunga segar untuk berbagai momen, pesan mudah via WhatsApp.`,
    160
  )
  const crumbs = [
    { name: 'Beranda', path: '/' },
    { name: 'Katalog', path: '/katalog' },
    ...(product.category ? [{ name: product.category.name, path: `/kategori/${product.category.slug}` }] : []),
    { name: product.name, path: `/produk/${product.slug}` },
  ]
  const jsonLd = [
    productJsonLd(product, settings, base),
    breadcrumbJsonLd(base, crumbs),
  ]

  return (
    <div className="product-detail-page">
      <Seo
        settings={settings}
        title={seoTitle}
        description={seoDescription}
        keywords={settings?.seoKeywords || [product.name, product.category?.name, ...(product.themes || []).map((t) => t.name), brand].filter(Boolean).join(', ')}
        path={`/produk/${product.slug}`}
        image={mainImg || settings?.seoOgImageUrl || settings?.heroImageUrl}
        type="product"
        jsonLd={jsonLd}
        extraMeta={[['property', 'product:price:amount', String(effectivePrice)], ['property', 'product:price:currency', 'IDR']]}
      />
      <div className="container page-top">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Beranda</Link><span>/</span>
          <Link to="/katalog">Katalog</Link><span>/</span>
          {product.category && <><Link to={`/kategori/${product.category.slug}`}>{product.category.name}</Link><span>/</span></>}
          <span aria-current="page">{product.name}</span>
        </nav>
      </div>

      <div className="container product-detail section-tight">
        <div className="product-gallery" data-reveal="left">
          <div className="product-gallery-main">
            {mainImg ? (
              <img
                key={mainImg}
                src={publicImageUrl(mainImg)}
                alt={`${product.name}${product.category ? ` — ${product.category.name}` : ''} dari ${brand}`}
                className="gallery-img-enter"
                decoding="async"
              />
            ) : (
              <div className="product-gallery-placeholder"><span>{brand}</span></div>
            )}
            {hasDiscount && <span className="badge product-card-badge">Promo</span>}
          </div>
          {images.length > 1 && (
            <div className="product-gallery-thumbs">
              {images.map((img, i) => (
                <button
                  key={img.id || i}
                  className={`product-thumb ${i === activeImg ? 'active' : ''}`}
                  onClick={() => setActiveImg(i)}
                  aria-label={`Lihat gambar ${i + 1} dari ${product.name}`}
                  aria-pressed={i === activeImg}
                >
                  <img src={publicImageUrl(img.url)} alt={`${product.name} — tampilan ${i + 1}`} loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-info">
          <p className="section-label product-reveal" data-reveal style={{ '--reveal-delay': 0 }}>{product.category?.name || 'Rangkaian'}</p>
          <h1 className="product-title product-reveal" data-reveal style={{ '--reveal-delay': 1 }}>{product.name}</h1>
          <div className="product-price-row product-reveal" data-reveal style={{ '--reveal-delay': 2 }}>
            <span className="product-price">{formatRupiah(hasDiscount ? product.discountPrice : product.price)}</span>
            {hasDiscount && <span className="price-old">{formatRupiah(product.price)}</span>}
          </div>

          {product.description && (
            <p className="product-description product-reveal" data-reveal style={{ '--reveal-delay': 3 }}>{product.description}</p>
          )}

          {specEntries.length > 0 && (
            <div className="product-specs product-reveal" data-reveal style={{ '--reveal-delay': 4 }}>
              {specEntries.map(([k, v]) => (
                <div key={k} className="product-spec-row">
                  <span className="product-spec-key">{k.charAt(0).toUpperCase() + k.slice(1)}</span>
                  <span className="product-spec-val">{v}</span>
                </div>
              ))}
            </div>
          )}

          <div className="product-reveal product-order-sticky" data-reveal style={{ '--reveal-delay': 5 }}>
            <WhatsAppOrderForm key={product.id} product={product} settings={settings} />
          </div>

          {(product.themes?.length > 0 || product.cities?.length > 0) && (
            <div className="product-meta product-reveal" data-reveal style={{ '--reveal-delay': 6 }}>
              {product.themes?.length > 0 && (
                <div className="product-meta-group">
                  <span className="product-meta-label">Tema</span>
                  <div className="product-tags">
                    {product.themes.map(t => <Link key={t.id} to={`/katalog?tema=${t.slug}`} className="tag">{t.name}</Link>)}
                  </div>
                </div>
              )}
              {product.cities?.length > 0 && (
                <div className="product-meta-group">
                  <span className="product-meta-label">Pengiriman</span>
                  <div className="product-tags">
                    {product.cities.map(c => <Link key={c.id} to={`/katalog?kota=${c.slug}`} className="tag">{c.name}</Link>)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="section section-alt">
          <div className="container">
            <div className="section-heading" data-reveal>
              <div>
                <p className="section-label">Lainnya</p>
                <h2>Rangkaian lain yang mungkin cocok</h2>
              </div>
              {product.category && <Link to={`/kategori/${product.category.slug}`} className="btn btn-ghost">Lihat semua <ArrowRight size={16} /></Link>}
            </div>
            <div className="products-grid">
              {related.map((p, i) => <ProductCard key={p.id} product={p} settings={settings} index={i} />)}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
