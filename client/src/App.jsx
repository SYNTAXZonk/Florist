import { Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import PublicLayout from './components/PublicLayout.jsx'
import Home from './pages/Home.jsx'
import Catalog from './pages/Catalog.jsx'
import ProductDetail from './pages/ProductDetail.jsx'
import About from './pages/About.jsx'
import Contact from './pages/Contact.jsx'
import AdminLayout from './pages/admin/AdminLayout.jsx'
import AdminLogin from './pages/admin/AdminLogin.jsx'
import Dashboard from './pages/admin/Dashboard.jsx'
import AdminProducts from './pages/admin/AdminProducts.jsx'
import AdminCategories from './pages/admin/AdminCategories.jsx'
import AdminThemes from './pages/admin/AdminThemes.jsx'
import AdminCities from './pages/admin/AdminCities.jsx'
import AdminBenefits from './pages/admin/AdminBenefits.jsx'
import AdminReviews from './pages/admin/AdminReviews.jsx'
import AdminSettings from './pages/admin/AdminSettings.jsx'
import { AdminAuthProvider } from './adminAuth.jsx'
import { useReveal } from './hooks/useReveal.js'
import { get } from './api.js'
import { applyTheme } from './theme.js'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

function applyFavicon(url) {
  const clean = String(url || '').trim().replace(/["'<>\\s]/g, '')
  let link = document.querySelector('link[rel="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  if (clean) {
    link.href = clean
    link.removeAttribute('type')
  } else {
    link.href = '/favicon.svg'
    link.type = 'image/svg+xml'
  }
}

export default function App() {
  useReveal()

  // Muat palet warna dari pengaturan admin sekali di awal, dan dengar pembaruan live dari panel admin.
  useEffect(() => {
    let active = true
    get('/api/settings').then((s) => { if (active) { applyTheme(s); applyFavicon(s?.faviconUrl) } }).catch(() => {})
    const onTheme = (e) => { applyTheme(e.detail || {}); applyFavicon(e.detail?.faviconUrl) }
    window.addEventListener('florist:theme', onTheme)
    return () => {
      active = false
      window.removeEventListener('florist:theme', onTheme)
    }
  }, [])

  return (
    <AdminAuthProvider>
      <ScrollToTop />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/katalog" element={<Catalog />} />
          <Route path="/kategori/:slug" element={<Catalog />} />
          <Route path="/produk/:slug" element={<ProductDetail />} />
          <Route path="/tentang" element={<About />} />
          <Route path="/kontak" element={<Contact />} />
        </Route>

        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="produk" element={<AdminProducts />} />
          <Route path="kategori" element={<AdminCategories />} />
          <Route path="tema" element={<AdminThemes />} />
          <Route path="kota" element={<AdminCities />} />
          <Route path="keunggulan" element={<AdminBenefits />} />
          <Route path="ulasan" element={<AdminReviews />} />
          <Route path="pengaturan" element={<AdminSettings />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AdminAuthProvider>
  )
}
