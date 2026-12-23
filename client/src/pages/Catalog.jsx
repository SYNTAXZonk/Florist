import { useEffect, useState } from 'react'
import { useParams, useSearchParams, Link, useOutletContext } from 'react-router-dom'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { get } from '../api.js'
import ProductCard from '../components/ProductCard.jsx'
import Seo from '../components/Seo.jsx'
import { siteBase, breadcrumbJsonLd, truncate, DEFAULT_BRAND, DEFAULT_TAGLINE } from '../seo.js'

function CatalogSkeleton() {
  return (
    <div className="products-grid catalog-grid" aria-label="Memuat produk" aria-busy="true">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="skeleton-card" style={{ '--sk-delay': `${i * 70}ms` }}>
          <div className="skeleton-block skeleton-image shimmer" />
          <div className="skeleton-block skeleton-line w40 shimmer" />
          <div className="skeleton-block skeleton-line w80 shimmer" />
          <div className="skeleton-block skeleton-line w55 shimmer" />
          <div className="skeleton-block skeleton-btn shimmer" />
        </div>
      ))}
    </div>
  )
}

export default function Catalog() {
  const { slug } = useParams() // category slug from /kategori/:slug
  const [searchParams, setSearchParams] = useSearchParams()
  const { settings } = useOutletContext() || {}

  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [themes, setThemes] = useState([])
  const [cities, setCities] = useState([])
  const [loading, setLoading] = useState(true)
  const [showFilters, setShowFilters] = useState(false)

  const q = searchParams.get('q') || ''
  const theme = searchParams.get('tema') || ''
  const city = searchParams.get('kota') || ''
  const sort = searchParams.get('sort') || 'newest'
  const [qInput, setQInput] = useState(q)

  useEffect(() => { setQInput(q) }, [q])

  useEffect(() => {
    get('/api/categories').then(setCategories).catch(() => {})
    get('/api/themes').then(setThemes).catch(() => {})
    get('/api/cities').then(setCities).catch(() => {})
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (slug) params.set('category', slug)
    if (q) params.set('q', q)
    if (theme) params.set('theme', theme)
    if (city) params.set('city', city)
    if (sort && sort !== 'newest') params.set('sort', sort)
    let active = true
    get(`/api/products?${params.toString()}`)
      .then((list) => { if (active) setProducts(list) })
      .catch(() => { if (active) setProducts([]) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [slug, q, theme, city, sort])

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value); else next.delete(key)
    setSearchParams(next)
  }

  function onSearch(e) {
    e.preventDefault()
    updateParam('q', qInput.trim())
  }

  function clearFilters() {
    setSearchParams({})
  }

  const activeCategory = categories.find(c => c.slug === slug)
  const hasFilters = q || theme || city || sort !== 'newest'
  const categoriesReady = categories.length > 0

  const title = activeCategory ? activeCategory.name : 'Katalog Bunga'
  const description = activeCategory
    ? (activeCategory.description || `Pilih rangkaian ${activeCategory.name.toLowerCase()} yang sesuai dengan momen Anda.`)
    : 'Jelajahi semua rangkaian bunga untuk berbagai momen.'

  const brand = settings?.brandName || DEFAULT_BRAND
  const base = siteBase(settings)
  const canonicalPath = activeCategory ? `/kategori/${activeCategory.slug}` : '/katalog'
  const seoTitle = activeCategory
    ? (activeCategory.metaTitle || `Katalog ${activeCategory.name} | ${brand}`)
    : `Katalog Rangkaian Bunga | ${brand}`
  const seoDescription = truncate(activeCategory
    ? (activeCategory.metaDescription || activeCategory.description || `Pilih rangkaian ${activeCategory.name} yang sesuai dengan momen Anda di ${brand}. ${settings?.tagline || DEFAULT_TAGLINE}`)
    : `Jelajahi koleksi papan bunga, standing flower, buket, dan bunga meja dari ${brand}. ${settings?.tagline || DEFAULT_TAGLINE}`, 160)
  const seoKeywords = settings?.seoKeywords || [brand, activeCategory?.name, theme, city].filter(Boolean).join(', ')
  const noindex = !!q || (!!slug && categoriesReady && !activeCategory)
  const crumbs = activeCategory
    ? [{ name: 'Beranda', path: '/' }, { name: 'Katalog', path: '/katalog' }, { name: activeCategory.name, path: `/kategori/${activeCategory.slug}` }]
    : [{ name: 'Beranda', path: '/' }, { name: 'Katalog', path: '/katalog' }]
  const jsonLd = [
    {
      '@type': 'CollectionPage',
      name: seoTitle,
      description: seoDescription,
      url: `${base}${canonicalPath}`,
      isPartOf: { '@id': `${base}/#website` },
    },
    breadcrumbJsonLd(base, crumbs),
    products.length > 0 ? {
      '@type': 'ItemList',
      name: activeCategory ? `Produk ${activeCategory.name}` : `Katalog ${brand}`,
      numberOfItems: Math.min(products.length, 24),
      itemListElement: products.slice(0, 24).map((p, i) => ({
        '@type': 'ListItem', position: i + 1, name: p.name, url: `${base}/produk/${p.slug}`,
      })),
    } : null,
  ]

  const gridKey = `${slug || 'all'}-${q}-${theme}-${city}-${sort}`

  return (
    <div className="catalog-page">
      <Seo
        settings={settings}
        title={seoTitle}
        description={seoDescription}
        keywords={seoKeywords}
        path={canonicalPath}
        image={activeCategory?.imageUrl || settings?.seoOgImageUrl || settings?.heroImageUrl}
        noindex={noindex}
        jsonLd={jsonLd}
      />
      <div className="container page-top">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Beranda</Link><span>/</span>
          {activeCategory ? <><Link to="/katalog">Katalog</Link><span>/</span><span aria-current="page">{activeCategory.name}</span></> : <span aria-current="page">Katalog</span>}
        </nav>
        <p className="section-label">Katalog</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>

      <div className="container catalog-layout section-tight">
        <aside className={`catalog-sidebar ${showFilters ? 'open' : ''}`} data-reveal="left">
          <div className="catalog-sidebar-head">
            <h3>Filter</h3>
            {hasFilters && <button className="filter-clear" onClick={clearFilters}>Hapus filter</button>}
          </div>

          <div className="filter-block">
            <p className="filter-label">Kategori</p>
            <ul className="filter-list">
              <li><Link to={`/katalog${searchParams.toString() ? `?${searchParams.toString()}` : ''}`} className={!slug ? 'filter-link active' : 'filter-link'}>Semua</Link></li>
              {categories.map(c => (
                <li key={c.id}>
                  <Link to={`/kategori/${c.slug}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`} className={slug === c.slug ? 'filter-link active' : 'filter-link'}>{c.name}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="filter-block">
            <p className="filter-label">Tema</p>
            <select className="filter-select" value={theme} onChange={(e) => updateParam('tema', e.target.value)}>
              <option value="">Semua tema</option>
              {themes.map(t => <option key={t.id} value={t.slug}>{t.name}</option>)}
            </select>
          </div>

          <div className="filter-block">
            <p className="filter-label">Kota pengiriman</p>
            <select className="filter-select" value={city} onChange={(e) => updateParam('kota', e.target.value)}>
              <option value="">Semua kota</option>
              {cities.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
            </select>
          </div>
        </aside>

        <div className="catalog-main">
          <div className="catalog-toolbar">
            <form className="catalog-search" onSubmit={onSearch}>
              <Search size={17} className="catalog-search-icon" />
              <input
                type="text"
                placeholder="Cari rangkaian..."
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                aria-label="Cari rangkaian"
              />
              {qInput && <button type="button" className="catalog-search-clear" onClick={() => { setQInput(''); updateParam('q',''); }} aria-label="Bersihkan pencarian"><X size={16} /></button>}
            </form>
            <div className="catalog-toolbar-right">
              <button className={`filter-toggle-mobile ${showFilters ? 'is-open' : ''}`} onClick={() => setShowFilters(v => !v)} aria-expanded={showFilters}>
                <SlidersHorizontal size={16} /> Filter
              </button>
              <select className="filter-select sort-select" value={sort} onChange={(e) => updateParam('sort', e.target.value)} aria-label="Urutkan produk">
                <option value="newest">Terbaru</option>
                <option value="price_asc">Harga terendah</option>
                <option value="price_desc">Harga tertinggi</option>
                <option value="name_asc">Nama A–Z</option>
              </select>
            </div>
          </div>

          {loading ? (
            <CatalogSkeleton />
          ) : products.length === 0 ? (
            <div className="catalog-state" data-reveal="fade">
              <p className="catalog-empty-title">Belum ada produk yang cocok.</p>
              <p className="muted">Coba ubah filter atau kata kunci pencarian.</p>
              {hasFilters && <button className="btn btn-outline btn-sm" style={{marginTop:16}} onClick={clearFilters}>Hapus filter</button>}
            </div>
          ) : (
            <>
              <p className="catalog-count" key={`count-${gridKey}`}>{products.length} produk</p>
              <div className="products-grid catalog-grid" key={gridKey}>
                {products.map((p, i) => <ProductCard key={p.id} product={p} settings={settings} index={i} />)}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
