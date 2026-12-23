import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { ArrowRight, Truck, Clock3, Palette, Flower2, MapPin, Sparkle, HeartHandshake, MessageCircle } from 'lucide-react'
import { get } from '../api.js'
import { waLink, safeHref, safeImageSrc } from '../utils.js'
import ProductCard from '../components/ProductCard.jsx'
import Seo from '../components/Seo.jsx'
import { siteBase, businessJsonLd, websiteJsonLd, truncate, DEFAULT_BRAND, DEFAULT_TAGLINE, DEFAULT_KEYWORDS } from '../seo.js'

const iconMap = { 'flower-2': Flower2, palette: Palette, 'clock-3': Clock3, 'map-pin': MapPin, sparkle: Sparkle, truck: Truck, heart: HeartHandshake }

function BenefitIcon({ name }) {
  const Icon = iconMap[name] || Flower2
  return <Icon size={22} strokeWidth={1.5} />
}

export default function Home() {
  const { settings } = useOutletContext() || {}
  const [data, setData] = useState(null)
  const [reviews, setReviews] = useState([])

  useEffect(() => {
    get('/api/home').then(setData).catch(() => {})
    get('/api/reviews').then(r => setReviews(r.slice(0, 3))).catch(() => {})
  }, [])

  const s = data?.settings || settings || {}
  const categories = data?.categories || []
  const benefits = data?.benefits || []
  const featured = data?.featured || []
  const wa = safeHref(s.heroCtaLink) || waLink(s.whatsapp, '')
  const brand = s.brandName || DEFAULT_BRAND
  const base = siteBase(s)
  const homeTitle = s.seoTitle || `${brand} — ${s.tagline || DEFAULT_TAGLINE}`
  const homeDescription = truncate(s.seoDescription || s.heroSubtitle || s.tagline || DEFAULT_TAGLINE, 160)
  const homeKeywords = s.seoKeywords || `${brand}, ${DEFAULT_KEYWORDS}`

  return (
    <>
      <Seo
        settings={s}
        title={homeTitle}
        description={homeDescription}
        keywords={homeKeywords}
        path="/"
        image={s.seoOgImageUrl || s.heroImageUrl || s.logoUrl}
        jsonLd={[businessJsonLd(s, base), websiteJsonLd(s, base)]}
      />

      {/* Hero */}
      <section className="hero">
        <div className="hero-media">
          {safeImageSrc(s.heroImageUrl) ? (
            <img
              src={safeImageSrc(s.heroImageUrl)}
              alt={`${brand} — ${s.tagline || 'rangkaian bunga segar untuk setiap momen'}`}
              className="hero-image"
              fetchPriority="high"
              decoding="async"
            />
          ) : <div className="hero-image hero-image-fallback" />}
          <div className="hero-overlay" />
        </div>
        <div className="container hero-content">
          <p className="section-label hero-label hero-rise" style={{ '--rise-delay': '0.1s' }}>Florist & rangkaian bunga</p>
          <h1 className="hero-title hero-rise" style={{ '--rise-delay': '0.22s' }}>{s.heroTitle || 'Sampaikan pesanmu lewat rangkaian yang tepat'}</h1>
          <p className="hero-subtitle hero-rise" style={{ '--rise-delay': '0.36s' }}>{s.heroSubtitle || 'Papan bunga, standing flower, buket, dan rangkaian custom untuk setiap momen.'}</p>
          <div className="hero-actions hero-rise" style={{ '--rise-delay': '0.5s' }}>
            <a className="btn btn-primary" href={wa} target="_blank" rel="noreferrer">
              {s.heroCtaText || 'Pesan via WhatsApp'} <ArrowRight size={16} />
            </a>
            <Link className="btn btn-outline hero-btn-outline" to="/katalog">Lihat katalog</Link>
          </div>
        </div>
        <div className="hero-scroll-cue hero-rise" style={{ '--rise-delay': '0.85s' }} aria-hidden="true">
          <span />
        </div>
      </section>

      {/* Category strip */}
      {categories.length > 0 && (
        <section className="section-tight cat-strip">
          <div className="container">
            <div className="cat-strip-grid">
              {categories.map((cat, i) => (
                <Link
                  key={cat.id}
                  to={`/kategori/${cat.slug}`}
                  className="cat-strip-item"
                  data-reveal
                  style={{ '--reveal-delay': i }}
                >
                  <div className="cat-strip-image-wrap">
                    {safeImageSrc(cat.imageUrl) ? <img src={safeImageSrc(cat.imageUrl)} alt={`Koleksi ${cat.name} — ${brand}`} loading="lazy" decoding="async" /> : <div className="cat-strip-fallback" />}
                  </div>
                  <div className="cat-strip-name">
                    <span>{cat.name}</span>
                    <ArrowRight size={15} />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Featured / recommendations */}
      {featured.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-heading" data-reveal>
              <div>
                <p className="section-label">Pilihan kami</p>
                <h2>Rangkaian yang sering dipesan</h2>
                <p>Beberapa pilihan favorit pelanggan untuk berbagai momen.</p>
              </div>
              <Link to="/katalog" className="btn btn-ghost">Lihat semua <ArrowRight size={16} /></Link>
            </div>
            <div className="products-grid">
              {featured.map((p, i) => <ProductCard key={p.id} product={p} settings={s} index={i} />)}
            </div>
          </div>
        </section>
      )}

      {/* Per-category sections */}
      {categories.filter(c => c.products?.length > 0).map((cat, idx) => (
        <section key={cat.id} className={`section ${idx % 2 === 0 ? 'section-alt' : ''}`}>
          <div className="container">
            <div className="section-heading" data-reveal>
              <div>
                <p className="section-label">Koleksi</p>
                <h2>{cat.name}</h2>
              </div>
              <Link to={`/kategori/${cat.slug}`} className="btn btn-ghost">Lihat semua {cat.name.toLowerCase()} <ArrowRight size={16} /></Link>
            </div>
            <div className="products-grid">
              {cat.products.map((p, i) => <ProductCard key={p.id} product={p} settings={s} index={i} />)}
            </div>
          </div>
        </section>
      ))}

      {/* Benefits */}
      {benefits.length > 0 && (
        <section className="section benefits-section">
          <div className="container benefits-layout">
            <div className="benefits-intro" data-reveal="left">
              <p className="section-label">Kenapa {brand}</p>
              <h2>Dirangkai dengan niat, dikirim dengan hati-hati</h2>
              <p className="benefits-intro-text">
                Kami menjaga hal-hal kecil: bunga yang segar, ucapan yang rapi, dan pengiriman yang bisa diandalkan.
              </p>
              <a className="btn btn-primary" href={wa} target="_blank" rel="noreferrer">
                <MessageCircle size={16} /> Konsultasi pesanan
              </a>
            </div>
            <div className="benefits-grid">
              {benefits.map((b, i) => (
                <div key={b.id} className="benefit-item" data-reveal="right" style={{ '--reveal-delay': i }}>
                  <div className="benefit-icon"><BenefitIcon name={b.icon} /></div>
                  <div>
                    <h3 className="benefit-title">{b.title}</h3>
                    <p className="benefit-desc">{b.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {reviews.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-heading" data-reveal>
              <div>
                <p className="section-label">Ulasan pelanggan</p>
                <h2>Kata mereka setelah menerima rangkaian</h2>
              </div>
            </div>
            <div className="reviews-grid">
              {reviews.map((r, i) => (
                <article key={r.id} className="review-card" data-reveal style={{ '--reveal-delay': i }}>
                  <div className="review-stars" aria-label={`${r.rating} dari 5`}>
                    {'★'.repeat(r.rating || 5)}{'☆'.repeat(5 - (r.rating || 5))}
                  </div>
                  <p className="review-content">“{r.content}”</p>
                  <p className="review-name">{r.name}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="cta-banner">
        <div className="container cta-banner-inner">
          <div data-reveal="left">
            <p className="section-label">Butuh bantuan memilih?</p>
            <h2>Ceritakan momennya, kami bantu rangkaikan.</h2>
            <p className="cta-banner-text">Kirim foto referensi atau jelaskan kebutuhan Anda — kami balas lewat WhatsApp.</p>
          </div>
          <a className="btn btn-primary" href={wa} target="_blank" rel="noreferrer" data-reveal="right">
            Chat WhatsApp <ArrowRight size={16} />
          </a>
        </div>
      </section>
    </>
  )
}
