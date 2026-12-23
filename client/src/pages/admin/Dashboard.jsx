import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { get } from '../../api.js'
import { Package, FolderTree, MessageSquareQuote, Tag, MapPin, ArrowRight } from 'lucide-react'
import AnimatedNumber from '../../components/AnimatedNumber.jsx'

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  useEffect(() => { get('/api/admin/stats').then(setStats).catch(() => {}) }, [])

  const cards = [
    { label: 'Produk', value: stats?.products, icon: Package, to: '/admin/produk' },
    { label: 'Kategori', value: stats?.categories, icon: FolderTree, to: '/admin/kategori' },
    { label: 'Tema', value: stats?.themes, icon: Tag, to: '/admin/tema' },
    { label: 'Kota', value: stats?.cities, icon: MapPin, to: '/admin/kota' },
    { label: 'Ulasan', value: stats?.reviews, icon: MessageSquareQuote, to: '/admin/ulasan' },
  ]

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1>Dashboard</h1>
          <p>Ringkasan katalog dan konten situs.</p>
        </div>
        <Link to="/admin/produk" className="btn btn-primary btn-sm">Kelola produk <ArrowRight size={15} /></Link>
      </div>

      <div className="admin-stats">
        {cards.map((c, i) => {
          const Icon = c.icon
          return (
            <Link
              to={c.to}
              key={c.label}
              className="admin-stat"
              data-reveal
              style={{ '--reveal-delay': i }}
            >
              <div className="admin-stat-top">
                <p className="admin-stat-label">{c.label}</p>
                <span className="admin-stat-icon"><Icon size={18} /></span>
              </div>
              <p className="admin-stat-value">
                {typeof c.value === 'number' ? <AnimatedNumber value={c.value} /> : '-'}
              </p>
            </Link>
          )
        })}
      </div>

      <div className="admin-card" data-reveal="fade" style={{ '--reveal-delay': 2 }}>
        <h2 className="admin-card-title">Langkah cepat</h2>
        <div className="admin-quick-tips">
          <p className="admin-quick-tip">Tambah produk baru dari menu <Link to="/admin/produk" className="admin-inline-link">Produk</Link>.</p>
          <p className="admin-quick-tip">Ubah nama toko, nomor WhatsApp, dan teks beranda di <Link to="/admin/pengaturan" className="admin-inline-link">Pengaturan</Link>.</p>
          <p className="admin-quick-tip">Atur kategori, tema, dan kota agar filter katalog sesuai.</p>
          <p className="admin-quick-tip">Gambar produk bisa diunggah langsung saat menambah/edit produk.</p>
        </div>
      </div>
    </div>
  )
}
