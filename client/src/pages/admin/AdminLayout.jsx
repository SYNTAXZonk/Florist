import { NavLink, Outlet, Navigate, Link, useLocation } from 'react-router-dom'
import { LayoutDashboard, Package, FolderTree, Tag, MapPin, Star, MessageSquareQuote, Settings, LogOut, Store, Flower2 } from 'lucide-react'
import { useAdminAuth } from '../../adminAuth.jsx'
import { useBrandName } from '../../hooks/useBrandName.js'
import Seo from '../../components/Seo.jsx'

const nav = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/produk', label: 'Produk', icon: Package },
  { to: '/admin/kategori', label: 'Kategori', icon: FolderTree },
  { to: '/admin/tema', label: 'Tema', icon: Tag },
  { to: '/admin/kota', label: 'Kota', icon: MapPin },
  { to: '/admin/keunggulan', label: 'Keunggulan', icon: Star },
  { to: '/admin/ulasan', label: 'Ulasan', icon: MessageSquareQuote },
  { to: '/admin/pengaturan', label: 'Pengaturan', icon: Settings },
]

export default function AdminLayout() {
  const { admin, loading, logout } = useAdminAuth()
  const brand = useBrandName()
  const location = useLocation()

  if (loading) {
    return (
      <div className="admin-loading">
        <span className="spinner" aria-hidden="true" />
        Memuat...
      </div>
    )
  }
  if (!admin) return <Navigate to="/admin/login" replace />

  return (
    <div className="admin-shell">
      <Seo
        title={`${nav.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)))?.label || 'Admin'} | Panel Admin`}
        description="Panel admin untuk mengelola konten, SEO, dan warna situs."
        path={location.pathname}
        noindex
      />
      <aside className="admin-sidebar">
        <div className="admin-sidebar-top">
          <Link to="/" className="admin-brand">
            <span className="admin-brand-mark" aria-hidden="true"><Flower2 size={18} /></span>
            <span className="admin-brand-text">{brand} <span>Admin</span></span>
          </Link>
          <div className="admin-user-row">
            <span className="admin-avatar" aria-hidden="true">{(admin.name || admin.email || 'A').charAt(0).toUpperCase()}</span>
            <p className="admin-user">{admin.name}</p>
          </div>
        </div>
        <nav className="admin-nav">
          {nav.map((item, i) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({isActive}) => isActive ? 'admin-nav-link active' : 'admin-nav-link'}
                style={{ '--nav-delay': `${80 + i * 32}ms` }}
              >
                <Icon size={18} /> <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>
        <div className="admin-sidebar-bottom">
          <Link to="/" className="admin-nav-link" style={{ '--nav-delay': '420ms' }}><Store size={18} /> <span>Lihat situs</span></Link>
          <button className="admin-nav-link admin-logout" onClick={logout} style={{ '--nav-delay': '460ms' }}><LogOut size={18} /> <span>Keluar</span></button>
        </div>
      </aside>
      <main className="admin-main">
        <div key={location.pathname} className="admin-page-enter">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
