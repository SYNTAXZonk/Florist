import { Link, useOutletContext } from 'react-router-dom'
import { waLink, safeImageSrc } from '../utils.js'
import { ArrowRight } from 'lucide-react'
import Seo from '../components/Seo.jsx'
import { siteBase, businessJsonLd, breadcrumbJsonLd, truncate, plain, DEFAULT_BRAND, DEFAULT_TAGLINE } from '../seo.js'

export default function About() {
  const { settings } = useOutletContext() || {}
  const s = settings || {}
  const brand = s.brandName || DEFAULT_BRAND
  const base = siteBase(s)
  const aboutImg = safeImageSrc(s.aboutImageUrl)
  const description = truncate(
    plain(s.aboutContent) || `Kenali ${brand}, toko bunga yang merangkai setiap pesanan dengan tangan menggunakan bunga segar pilihan.`,
    160
  )
  const jsonLd = [
    {
      '@type': 'AboutPage',
      name: `Tentang ${brand}`,
      url: `${base}/tentang`,
      isPartOf: { '@id': `${base}/#website` },
      about: { '@id': `${base}/#business` },
    },
    breadcrumbJsonLd(base, [{ name: 'Beranda', path: '/' }, { name: 'Tentang', path: '/tentang' }]),
    businessJsonLd(s, base),
  ]

  return (
    <div>
      <Seo
        settings={s}
        title={`Tentang Kami | ${brand}`}
        description={description}
        keywords={s.seoKeywords || undefined}
        path="/tentang"
        image={aboutImg || s.seoOgImageUrl || s.heroImageUrl}
        jsonLd={jsonLd}
      />
      <div className="container page-top">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Beranda</Link><span>/</span><span aria-current="page">Tentang</span>
        </nav>
        <p className="section-label">Tentang kami</p>
        <h1>{s.aboutTitle || 'Tentang Kami'}</h1>
      </div>

      <section className="section-tight">
        <div className="container about-layout">
          <div className="about-media" data-reveal="left">
            {aboutImg ? (
              <img src={aboutImg} alt={`Tim ${brand} merangkai bunga segar`} loading="lazy" decoding="async" />
            ) : (
              <div className="about-media-fallback" />
            )}
          </div>
          <div className="about-content">
            <p className="about-brand serif" data-reveal="right" style={{ '--reveal-delay': 0 }}>{brand}</p>
            <div className="about-text">
              {(s.aboutContent || '').split('\n').filter(Boolean).map((para, i) => (
                <p key={i} data-reveal="right" style={{ '--reveal-delay': 1 + Math.min(i, 5) }}>{para}</p>
              ))}
            </div>
            <div className="about-details">
              {s.openingHours && (
                <div className="about-detail" data-reveal="fade" style={{ '--reveal-delay': 3 }}>
                  <span className="about-detail-label">Jam operasional</span><span>{s.openingHours}</span>
                </div>
              )}
              {s.address && (
                <div className="about-detail" data-reveal="fade" style={{ '--reveal-delay': 4 }}>
                  <span className="about-detail-label">Area layanan</span><span>{s.address}</span>
                </div>
              )}
            </div>
            <div data-reveal="fade" style={{ '--reveal-delay': 5 }}>
              <a className="btn btn-primary" href={waLink(s.whatsapp)} target="_blank" rel="noreferrer">
                Hubungi kami <ArrowRight size={16} />
              </a>
            </div>
            <p className="muted" style={{ marginTop: 14, fontSize: 13 }}>{s.tagline || DEFAULT_TAGLINE}</p>
          </div>
        </div>
      </section>
    </div>
  )
}
