import { Outlet, NavLink, Link, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Menu, X, Phone, Mail, ArrowUp, Eye } from 'lucide-react'
import { get } from '../api.js'
import { waLink, safeHref, safeImageSrc } from '../utils.js'
import { applyTheme } from '../theme.js'
import { DEFAULT_BRAND } from '../seo.js'

function InstagramIcon({size=18}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>
}
function FacebookIcon({size=18}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
}

export default function PublicLayout() {
  const [settings, setSettings] = useState(null)
  const [categories, setCategories] = useState([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [showTop, setShowTop] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [visitStats, setVisitStats] = useState(null)
  const location = useLocation()

  useEffect(() => { setMenuOpen(false) }, [location.pathname, location.search])

  useEffect(() => {
    const onScroll = () => { setShowTop(window.scrollY > 600); setScrolled(window.scrollY > 24) }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    get('/api/settings').then((data) => { setSettings(data); applyTheme(data) }).catch(() => {})
    get('/api/categories').then(setCategories).catch(() => {})
  }, [])

  // Statistik pengunjung: catat kunjungan tiap halaman, heartbeat tiap menit, muat ulang statistik tiap 30 detik.
  useEffect(() => {
    fetch('/api/visits/track', { method: 'POST', credentials: 'include', keepalive: true }).catch(() => {})
  }, [location.pathname])

  useEffect(() => {
    const t = setInterval(() => {
      fetch('/api/visits/ping', { method: 'POST', credentials: 'include', keepalive: true }).catch(() => {})
    }, 60000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    let alive = true
    const load = () => { get('/api/visits/stats').then((j) => { if (alive) setVisitStats(j) }).catch(() => {}) }
    load()
    const t = setInterval(load, 30000)
    return () => { alive = false; clearInterval(t) }
  }, [])

  const s = settings || {}
  const brand = s.brandName || DEFAULT_BRAND
  const wa = waLink(s.whatsapp, '')
  const fmtNum = (n) => new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(n || 0))

  return (
    <div className="site">
      <a href="#konten" className="skip-link">Lewati ke konten utama</a>
      <div className="topbar">
        <div className="container topbar-inner">
          <span>{s.promoText || 'Rangkaian segar untuk setiap momen.'}</span>
          <a className="topbar-wa" href={wa} target="_blank" rel="noreferrer">
            <Phone size={14} /> <span>{s.whatsappDisplay || 'Hubungi kami'}</span>
          </a>
        </div>
      </div>

      <header className={`header${scrolled ? ' is-scrolled' : ''}`}>
        <div className="container header-inner">
          <Link to="/" className="brand" aria-label={brand}>
            {safeImageSrc(s.logoUrl) ? <img src={safeImageSrc(s.logoUrl)} alt={brand} className="brand-logo" /> : <span className="brand-wordmark">{brand}</span>}
          </Link>

          <button
            className="menu-toggle"
            onClick={() => setMenuOpen(v => !v)}
            aria-label="Menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <nav className={`nav ${menuOpen ? 'nav-open' : ''}`} aria-label="Navigasi utama">
            <NavLink to="/" end className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>Beranda</NavLink>
            <NavLink to="/katalog" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>Katalog</NavLink>
            <div className="nav-dropdown">
              <button type="button" className="nav-link nav-link-dropdown" aria-haspopup="true">Kategori</button>
              <div className="nav-dropdown-menu">
                {categories.map(c => (
                  <Link key={c.id} to={`/kategori/${c.slug}`} className="nav-dropdown-item">{c.name}</Link>
                ))}
              </div>
            </div>
            <NavLink to="/tentang" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>Tentang</NavLink>
            <NavLink to="/kontak" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>Kontak</NavLink>
            <a className="btn btn-primary btn-sm nav-cta" href={wa} target="_blank" rel="noreferrer">Pesan WhatsApp</a>
          </nav>
        </div>
      </header>

      <main className="main" id="konten">
        <div key={location.pathname} className="page-enter">
          <Outlet context={{ settings, categories }} />
        </div>
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-brand" data-reveal style={{ '--reveal-delay': 0 }}>
            <p className="footer-brand-name serif">{brand}</p>
            <p className="footer-tagline">{s.footerNote || s.tagline || ''}</p>
            <div className="footer-socials">
              {safeHref(s.instagram) && <a href={safeHref(s.instagram)} target="_blank" rel="noreferrer" aria-label="Instagram" className="social-link"><InstagramIcon size={18} /></a>}
              {safeHref(s.facebook) && <a href={safeHref(s.facebook)} target="_blank" rel="noreferrer" aria-label="Facebook" className="social-link"><FacebookIcon size={18} /></a>}
            </div>
          </div>
          <div data-reveal style={{ '--reveal-delay': 1 }}>
            <p className="footer-title">Katalog</p>
            <ul className="footer-links">
              {categories.map(c => <li key={c.id}><Link to={`/kategori/${c.slug}`}>{c.name}</Link></li>)}
            </ul>
          </div>
          <div data-reveal style={{ '--reveal-delay': 2 }}>
            <p className="footer-title">Toko</p>
            <ul className="footer-links">
              <li><Link to="/tentang">Tentang kami</Link></li>
              <li><Link to="/kontak">Kontak</Link></li>
              <li><Link to="/katalog">Semua produk</Link></li>
              <li><Link to="/admin/login" className="footer-admin-link">Admin</Link></li>
            </ul>
          </div>
          <div data-reveal style={{ '--reveal-delay': 3 }}>
            <p className="footer-title">Hubungi</p>
            <ul className="footer-contact">
              {s.whatsappDisplay && <li><a href={wa} target="_blank" rel="noreferrer"><Phone size={15} /> {s.whatsappDisplay}</a></li>}
              {safeHref(`mailto:${s.email || ''}`) && <li><a href={safeHref(`mailto:${s.email}`)}><Mail size={15} /> {s.email}</a></li>}
              {s.address && <li className="footer-address">{s.address}</li>}
              {s.openingHours && <li className="footer-hours">{s.openingHours}</li>}
            </ul>
          </div>
        </div>
        <div className="footer-visits-row">
          <span className="footer-visits" title="Statistik pengunjung situs">
            <Eye size={14} aria-hidden="true" />
            <span>{fmtNum(visitStats?.totalVisitors)} pengunjung</span>
            <span className="footer-visits-sep" aria-hidden="true">·</span>
            <span>{fmtNum(visitStats?.totalVisits)} kunjungan</span>
            <span className="footer-visits-sep" aria-hidden="true">·</span>
            <span className="online-dot" aria-hidden="true" />
            <span>{fmtNum(visitStats?.activeVisitors)} online sekarang</span>
          </span>
        </div>
        <div className="footer-watermark" aria-hidden="true">{brand}</div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} {brand}. Semua hak cipta.</span>
          <span className="footer-bottom-note">Dibuat dengan perhatian.</span>
        </div>
      </footer>

      <button
        type="button"
        className={`scroll-top-btn${showTop ? ' is-visible' : ''}`}
        aria-label="Kembali ke atas"
        onClick={() => {
          const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
          window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
        }}
      >
        <ArrowUp size={18} />
      </button>

      <a className="floating-wa" href={wa} target="_blank" rel="noreferrer" aria-label="Pesan via WhatsApp">
        <Phone size={20} />
        <span>Pesan</span>
      </a>
    </div>
  )
}
