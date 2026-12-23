import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Phone, Mail, MapPin, Clock, ArrowRight } from 'lucide-react'
import { waLink, safeHref } from '../utils.js'
import Seo from '../components/Seo.jsx'
import { siteBase, businessJsonLd, breadcrumbJsonLd, truncate, DEFAULT_BRAND } from '../seo.js'

function InstagramIcon({size=18}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>
}
function FacebookIcon({size=18}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
}

export default function Contact() {
  const { settings } = useOutletContext() || {}
  const s = settings || {}
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')

  const brand = s.brandName || DEFAULT_BRAND
  const base = siteBase(s)
  const seoDescription = truncate(
    `Hubungi ${brand}${s.whatsappDisplay ? ` di WhatsApp ${s.whatsappDisplay}` : ' via WhatsApp'} untuk konsultasi dan pemesanan rangkaian bunga. ${s.openingHours || ''}`,
    160
  )
  const jsonLd = [
    {
      '@type': 'ContactPage',
      name: `Kontak ${brand}`,
      url: `${base}/kontak`,
      isPartOf: { '@id': `${base}/#website` },
      about: { '@id': `${base}/#business` },
    },
    breadcrumbJsonLd(base, [{ name: 'Beranda', path: '/' }, { name: 'Kontak', path: '/kontak' }]),
    businessJsonLd(s, base),
  ]

  function handleSubmit(e) {
    e.preventDefault()
    const text = `Halo, saya ${name || 'ingin bertanya'}.\n\n${message || 'Saya ingin bertanya tentang rangkaian bunga.'}`
    const phone = (s.whatsapp || '').replace(/[^0-9]/g, '')
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank')
  }

  return (
    <div>
      <Seo
        settings={s}
        title={`Kontak & Pemesanan | ${brand}`}
        description={seoDescription}
        keywords={s.seoKeywords || undefined}
        path="/kontak"
        image={s.seoOgImageUrl || s.heroImageUrl}
        jsonLd={jsonLd}
      />
      <div className="container page-top">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Beranda</Link><span>/</span><span aria-current="page">Kontak</span>
        </nav>
        <p className="section-label">Kontak</p>
        <h1>Hubungi kami</h1>
        <p>Tanyakan ketersediaan, konsultasi rangkaian, atau minta bantuan memilih bunga yang pas.</p>
      </div>

      <section className="section-tight">
        <div className="container contact-layout">
          <div className="contact-info">
            <div className="contact-block" data-reveal="left">
              <h3>Informasi toko</h3>
              <ul className="contact-list">
                {s.whatsappDisplay && (
                  <li>
                    <Phone size={18} />
                    <div>
                      <span className="contact-label">WhatsApp</span>
                      <a href={waLink(s.whatsapp)} target="_blank" rel="noreferrer">{s.whatsappDisplay}</a>
                    </div>
                  </li>
                )}
                {safeHref(`mailto:${s.email}`) && (
                  <li>
                    <Mail size={18} />
                    <div>
                      <span className="contact-label">Email</span>
                      <a href={safeHref(`mailto:${s.email}`)}>{s.email}</a>
                    </div>
                  </li>
                )}
                {s.address && (
                  <li>
                    <MapPin size={18} />
                    <div>
                      <span className="contact-label">Area</span>
                      <span>{s.address}</span>
                    </div>
                  </li>
                )}
                {s.openingHours && (
                  <li>
                    <Clock size={18} />
                    <div>
                      <span className="contact-label">Jam buka</span>
                      <span>{s.openingHours}</span>
                    </div>
                  </li>
                )}
              </ul>
            </div>

            {(safeHref(s.instagram) || safeHref(s.facebook)) && (
              <div className="contact-block" data-reveal="left" style={{ '--reveal-delay': 1 }}>
                <h3>Ikuti kami</h3>
                <div className="contact-socials">
                  {safeHref(s.instagram) && <a href={safeHref(s.instagram)} target="_blank" rel="noreferrer" className="contact-social"><InstagramIcon size={18} /> Instagram</a>}
                  {safeHref(s.facebook) && <a href={safeHref(s.facebook)} target="_blank" rel="noreferrer" className="contact-social"><FacebookIcon size={18} /> Facebook</a>}
                </div>
              </div>
            )}
          </div>

          <div className="contact-form-wrap" data-reveal="right">
            <h3>Kirim pesan</h3>
            <p className="muted contact-form-intro">Isi pesan di bawah, lalu kami teruskan ke WhatsApp.</p>
            <form onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="name">Nama</label>
                <input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama Anda" />
              </div>
              <div className="field">
                <label htmlFor="message">Pesan</label>
                <textarea id="message" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Saya ingin pesan rangkaian untuk..." rows={5} />
              </div>
              <button type="submit" className="btn btn-primary">
                Lanjut ke WhatsApp <ArrowRight size={16} />
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  )
}
