import { useEffect, useRef, useState } from 'react'
import { get, put, uploadImage } from '../../api.js'
import {
  THEME_COLORS, DEFAULT_THEME, applyTheme, isHexColor, contrastInfo, resolvedTheme, readableOn,
} from '../../theme.js'
import {
  safeImageSrc, DEFAULT_WA_ORDER_TEMPLATE, DEFAULT_WA_INQUIRY_TEMPLATE, WA_PLACEHOLDERS, renderWaTemplate,
} from '../../utils.js'
import MediaPicker from '../../components/MediaPicker.jsx'
import { DEFAULT_BRAND } from '../../seo.js'

const TEXT_FIELDS = [
  { key: 'brandName', label: 'Nama brand', max: 120 },
  { key: 'tagline', label: 'Tagline', max: 300 },
  { key: 'heroTitle', label: 'Judul hero', max: 300 },
  { key: 'heroSubtitle', label: 'Subjudul hero', max: 1200, textarea: true, rows: 3 },
  { key: 'heroCtaText', label: 'Teks tombol hero', max: 120 },
  { key: 'promoText', label: 'Teks promo (topbar)', max: 500 },
  { key: 'aboutTitle', label: 'Judul halaman Tentang', max: 200 },
  { key: 'whatsappDisplay', label: 'Nomor WA (tampil)', max: 60 },
  { key: 'whatsapp', label: 'Nomor WA (angka, 62...)', max: 30 },
  { key: 'email', label: 'Email', max: 254 },
  { key: 'address', label: 'Alamat / area layanan', max: 500 },
  { key: 'openingHours', label: 'Jam buka', max: 200 },
  { key: 'instagram', label: 'Link Instagram', max: 500 },
  { key: 'facebook', label: 'Link Facebook', max: 500 },
]

const COLOR_DEFAULTS = Object.fromEntries(THEME_COLORS.map((c) => [c.key, c.fallback]))

function normalize(data) {
  const base = {
    brandName: '', tagline: '', logoUrl: '', faviconUrl: '', heroTitle: '', heroSubtitle: '', heroImageUrl: '',
    heroCtaText: '', heroCtaLink: '', promoText: '', aboutTitle: '', aboutContent: '', aboutImageUrl: '',
    whatsapp: '', whatsappDisplay: '', email: '', address: '', openingHours: '', instagram: '', facebook: '',
    footerNote: '', siteUrl: '', seoTitle: '', seoDescription: '', seoKeywords: '', seoOgImageUrl: '',
    seoTwitterHandle: '', seoGoogleVerification: '', seoBingVerification: '', seoIndex: true,
    waOrderTemplate: '', waInquiryTemplate: '',
    ...COLOR_DEFAULTS,
  }
  const merged = { ...base, ...(data || {}) }
  for (const key of Object.keys(base)) {
    if (merged[key] === null || merged[key] === undefined) merged[key] = base[key]
  }
  for (const c of THEME_COLORS) {
    if (!isHexColor(merged[c.key])) merged[c.key] = c.fallback
  }
  merged.seoIndex = data?.seoIndex === undefined || data?.seoIndex === null ? true : !!Number(data.seoIndex)
  return merged
}

function counterTone(len, min, max) {
  if (!len) return ''
  return len >= min && len <= max ? 'good' : 'warn'
}

function previewVars(t) {
  return {
    '--green': t.themePrimary,
    '--green-dark': t.themePrimaryDark,
    '--terracotta': t.themeAccent,
    '--paper': t.themeBackground,
    '--white': t.themeSurface,
    '--ink': t.themeInk,
    '--ink-muted': t.themeMuted,
    '--wa': t.themeWhatsApp,
    '--on-primary': readableOn(t.themePrimary),
    '--on-accent': readableOn(t.themeAccent),
    '--on-wa': readableOn(t.themeWhatsApp),
    '--green-pale': `color-mix(in srgb, ${t.themePrimary} 12%, ${t.themeSurface})`,
    '--terracotta-pale': `color-mix(in srgb, ${t.themeAccent} 12%, ${t.themeSurface})`,
  }
}

export default function AdminSettings() {
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadingKey, setUploadingKey] = useState('')
  const [activeTemplate, setActiveTemplate] = useState('waOrderTemplate')
  const [mediaFor, setMediaFor] = useState(null)
  const orderTemplateRef = useRef(null)
  const inquiryTemplateRef = useRef(null)

  useEffect(() => {
    get('/api/admin/settings')
      .then((data) => setForm(normalize(data)))
      .catch((err) => setError(err.message))
  }, [])

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
    setSaved(false)
  }

  function insertPlaceholder(token) {
    const key = activeTemplate
    const el = key === 'waOrderTemplate' ? orderTemplateRef.current : inquiryTemplateRef.current
    const current = form?.[key] || ''
    const start = typeof el?.selectionStart === 'number' ? el.selectionStart : current.length
    const end = typeof el?.selectionEnd === 'number' ? el.selectionEnd : current.length
    update(key, current.slice(0, start) + token + current.slice(end))
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      const pos = start + token.length
      el.setSelectionRange(pos, pos)
    })
  }

  function fillDefaultTemplates() {
    setForm((f) => ({
      ...f,
      waOrderTemplate: DEFAULT_WA_ORDER_TEMPLATE,
      waInquiryTemplate: DEFAULT_WA_INQUIRY_TEMPLATE,
    }))
    setSaved(false)
  }

  async function onUpload(e, key) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingKey(key); setError('')
    try {
      const res = await uploadImage(file)
      update(key, res.url)
    } catch (err) {
      setError(err.message)
    } finally {
      setUploadingKey(''); e.target.value = ''
    }
  }

  async function onSubmit(e) {
    e.preventDefault()
    setError(''); setSaved(false)
    for (const c of THEME_COLORS) {
      if (!isHexColor(form[c.key])) {
        setError(`${c.label} harus berformat hex 6 digit, contoh ${c.fallback}`)
        return
      }
    }
    setSaving(true)
    try {
      const payload = { ...form, seoIndex: !!form.seoIndex }
      const updated = normalize(await put('/api/admin/settings', payload))
      setForm(updated)
      setSaved(true)
      applyTheme(updated)
      window.dispatchEvent(new CustomEvent('florist:theme', { detail: updated }))
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (!form) {
    return (
      <div className="admin-loading">
        <span className="spinner" aria-hidden="true" />
        Memuat pengaturan...
      </div>
    )
  }

  const brand = form.brandName || DEFAULT_BRAND
  const preview = resolvedTheme(form)
  const themePreviewStyle = previewVars(preview)
  const titleLen = (form.seoTitle || '').length
  const descLen = (form.seoDescription || '').length
  const kwLen = (form.seoKeywords || '').length
  const previewHost = (form.siteUrl || 'https://www.tokobungamu.id').replace(/^https?:\/\//i, '').replace(/\/+$/, '')
  const previewTitle = form.seoTitle || `${brand} — ${form.tagline || 'Rangkaian bunga segar untuk setiap momen'}`
  const previewDesc = form.seoDescription || form.heroSubtitle || form.tagline || 'Rangkaian bunga segar untuk setiap momen. Pesan papan bunga, standing flower, buket, dan bunga meja.'
  const inkContrast = contrastInfo(preview.themeInk, preview.themeBackground)
  const mutedContrast = contrastInfo(preview.themeMuted, preview.themeBackground)
  const primaryTextContrast = contrastInfo(readableOn(preview.themePrimary), preview.themePrimary)
  const rawSiteUrl = String(form.siteUrl || '').trim().replace(/\/+$/, '')
  const waPreviewBase = /^https?:\/\//i.test(rawSiteUrl) ? rawSiteUrl : 'https://www.tokobungamu.id'
  const waSampleVars = {
    brand,
    product: 'Papan Bunga Selamat & Sukses',
    category: 'Bunga Papan',
    price: 'Rp 650.000',
    quantity: '1',
    subtotal: 'Rp 650.000',
    recipient: 'Ibu Sari',
    address: 'Kemang, Jakarta Selatan',
    date: 'Sabtu, 26 Desember 2026',
    card: 'Selamat atas pembukaan toko baru',
    notes: 'Kirim pagi hari, warna dominan putih',
    url: `${waPreviewBase}/produk/papan-bunga-selamat-sukses`,
  }
  const orderPreview = renderWaTemplate(form.waOrderTemplate || DEFAULT_WA_ORDER_TEMPLATE, waSampleVars)
  const inquiryPreview = renderWaTemplate(form.waInquiryTemplate || DEFAULT_WA_INQUIRY_TEMPLATE, waSampleVars)
  const orderTemplateLen = (form.waOrderTemplate || '').length
  const inquiryTemplateLen = (form.waInquiryTemplate || '').length

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1>Pengaturan situs</h1>
          <p>Atur identitas, konten, template WhatsApp, SEO, dan palet warna. Perubahan langsung diterapkan ke seluruh situs.</p>
        </div>
        <div className="admin-chip-row">
          <a className="admin-link-chip" href="/sitemap.xml" target="_blank" rel="noreferrer">sitemap.xml ↗</a>
          <a className="admin-link-chip" href="/robots.txt" target="_blank" rel="noreferrer">robots.txt ↗</a>
        </div>
      </div>

      {error && <div className="form-error">{error}</div>}
      {saved && <div className="form-success">Perubahan tersimpan. Template WhatsApp, SEO, konten, dan warna situs sudah diperbarui.</div>}

      <form onSubmit={onSubmit}>
        {/* 1. Identitas & kontak */}
        <div className="admin-card">
          <div className="admin-card-head">
            <div>
              <h2 className="admin-card-title"><span className="admin-section-num">01</span> Identitas &amp; kontak</h2>
              <p className="admin-card-sub">Dipakai di header, footer, tombol WhatsApp, dan data terstruktur Google (LocalBusiness).</p>
            </div>
          </div>
          <div className="admin-form-grid">
            {TEXT_FIELDS.slice(0, 4).map((f) => (
              <div className={`field ${f.textarea ? 'full' : ''}`} key={f.key}>
                <label htmlFor={`f-${f.key}`}>{f.label}</label>
                {f.textarea ? (
                  <textarea id={`f-${f.key}`} value={form[f.key] || ''} onChange={(e) => update(f.key, e.target.value)} rows={f.rows || 3} maxLength={f.max} />
                ) : (
                  <input id={`f-${f.key}`} value={form[f.key] || ''} onChange={(e) => update(f.key, e.target.value)} maxLength={f.max} />
                )}
              </div>
            ))}
            <div className="field full">
              <label>Logo (URL atau upload)</label>
              <div className="image-input-row">
                <input value={form.logoUrl || ''} onChange={(e) => update('logoUrl', e.target.value)} placeholder="URL logo" />
                <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                  {uploadingKey === 'logoUrl' ? 'Mengunggah...' : 'Upload'}
                  <input type="file" accept="image/*" onChange={(e) => onUpload(e, 'logoUrl')} style={{ display: 'none' }} />
                </label>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMediaFor('logoUrl')}>Pustaka</button>
              </div>
              {safeImageSrc(form.logoUrl) && <div className="image-preview-list"><div className="image-preview-item"><img src={safeImageSrc(form.logoUrl)} alt="Pratinjau logo" /></div></div>}
            </div>
            <div className="field full">
              <label>Favicon (ikon tab browser)</label>
              <div className="image-input-row">
                <input value={form.faviconUrl || ''} onChange={(e) => update('faviconUrl', e.target.value)} placeholder="URL favicon (PNG/WebP/SVG 32×32 / 64×64)" />
                <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                  {uploadingKey === 'faviconUrl' ? 'Mengunggah...' : 'Upload'}
                  <input type="file" accept="image/*" onChange={(e) => onUpload(e, 'faviconUrl')} style={{ display: 'none' }} />
                </label>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMediaFor('faviconUrl')}>Pustaka</button>
              </div>
              {safeImageSrc(form.faviconUrl) && <div className="image-preview-list"><div className="image-preview-item" style={{ width: 56, height: 56 }}><img src={safeImageSrc(form.faviconUrl)} alt="Pratinjau favicon" /></div></div>}
              <p className="field-hint">Ikon kecil di tab browser &amp; bookmark. Kosongkan untuk memakai favicon bawaan. Gambar yang diupload otomatis dioptimasi menjadi WebP.</p>
            </div>
            {TEXT_FIELDS.slice(4).map((f) => (
              <div className={`field ${f.textarea ? 'full' : ''}`} key={f.key}>
                <label htmlFor={`f-${f.key}`}>{f.label}</label>
                {f.textarea ? (
                  <textarea id={`f-${f.key}`} value={form[f.key] || ''} onChange={(e) => update(f.key, e.target.value)} rows={f.rows || 3} maxLength={f.max} />
                ) : (
                  <input id={`f-${f.key}`} value={form[f.key] || ''} onChange={(e) => update(f.key, e.target.value)} maxLength={f.max} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 2. Halaman utama */}
        <div className="admin-card">
          <div className="admin-card-head">
            <div>
              <h2 className="admin-card-title"><span className="admin-section-num">02</span> Halaman utama</h2>
              <p className="admin-card-sub">Hero, gambar utama, dan catatan footer.</p>
            </div>
          </div>
          <div className="admin-form-grid">
            <div className="field full">
              <label>Gambar hero (URL atau upload)</label>
              <div className="image-input-row">
                <input value={form.heroImageUrl || ''} onChange={(e) => update('heroImageUrl', e.target.value)} placeholder="URL gambar hero" />
                <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                  {uploadingKey === 'heroImageUrl' ? 'Mengunggah...' : 'Upload'}
                  <input type="file" accept="image/*" onChange={(e) => onUpload(e, 'heroImageUrl')} style={{ display: 'none' }} />
                </label>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMediaFor('heroImageUrl')}>Pustaka</button>
              </div>
              {safeImageSrc(form.heroImageUrl) && <div className="image-preview-list"><div className="image-preview-item" style={{ width: 180, height: 110 }}><img src={safeImageSrc(form.heroImageUrl)} alt="Pratinjau gambar hero" /></div></div>}
            </div>
            <div className="field">
              <label>Link tombol hero (opsional)</label>
              <input value={form.heroCtaLink || ''} onChange={(e) => update('heroCtaLink', e.target.value)} placeholder="Kosongkan untuk WhatsApp" />
            </div>
            <div className="field">
              <label>Catatan footer</label>
              <input value={form.footerNote || ''} onChange={(e) => update('footerNote', e.target.value)} maxLength={500} />
            </div>
          </div>
        </div>

        {/* 3. Tentang */}
        <div className="admin-card">
          <div className="admin-card-head">
            <div>
              <h2 className="admin-card-title"><span className="admin-section-num">03</span> Halaman Tentang</h2>
              <p className="admin-card-sub">Cerita toko Anda. Paragraf pertama juga dipakai sebagai deskripsi meta halaman Tentang.</p>
            </div>
          </div>
          <div className="admin-form-grid">
            <div className="field full">
              <label>Konten (satu paragraf per baris)</label>
              <textarea value={form.aboutContent || ''} onChange={(e) => update('aboutContent', e.target.value)} rows={8} maxLength={10000} />
            </div>
            <div className="field full">
              <label>Gambar about (URL atau upload)</label>
              <div className="image-input-row">
                <input value={form.aboutImageUrl || ''} onChange={(e) => update('aboutImageUrl', e.target.value)} placeholder="URL gambar" />
                <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                  {uploadingKey === 'aboutImageUrl' ? 'Mengunggah...' : 'Upload'}
                  <input type="file" accept="image/*" onChange={(e) => onUpload(e, 'aboutImageUrl')} style={{ display: 'none' }} />
                </label>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMediaFor('aboutImageUrl')}>Pustaka</button>
              </div>
              {safeImageSrc(form.aboutImageUrl) && <div className="image-preview-list"><div className="image-preview-item" style={{ width: 180, height: 110 }}><img src={safeImageSrc(form.aboutImageUrl)} alt="Pratinjau gambar tentang" /></div></div>}
            </div>
          </div>
        </div>

        {/* 4. Template WhatsApp */}
        <div className="admin-card" id="whatsapp">
          <div className="admin-card-head">
            <div>
              <h2 className="admin-card-title"><span className="admin-section-num">04</span> Template pesan WhatsApp</h2>
              <p className="admin-card-sub">
                Atur format pesan otomatis dari form pesan cepat di halaman produk, tombol tanya stok, dan tombol WhatsApp di kartu produk. Biarkan kosong untuk memakai template bawaan.
              </p>
            </div>
            <div className="admin-chip-row">
              <button type="button" className="btn btn-outline btn-sm" onClick={fillDefaultTemplates}>Pakai template bawaan</button>
            </div>
          </div>

          <div className="wa-template-toolbar">
            <div>
              <span className="wa-template-toolbar-label">Klik placeholder untuk menyisipkan ke kolom yang sedang aktif:</span>
              <div className="wa-placeholder-chips">
                {WA_PLACEHOLDERS.map((p) => (
                  <button
                    type="button"
                    key={p.token}
                    className="wa-placeholder-chip"
                    onClick={() => insertPlaceholder(p.token)}
                    title={p.desc}
                  >
                    {p.token}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="admin-form-grid">
            <div className="field full">
              <div className="field-label-row">
                <label htmlFor="f-waOrderTemplate">Template pesan pesanan (form pesan cepat)</label>
                <span className="field-counter">{orderTemplateLen}/2000</span>
              </div>
              <textarea
                id="f-waOrderTemplate"
                ref={orderTemplateRef}
                className="wa-template-textarea"
                value={form.waOrderTemplate || ''}
                onChange={(e) => update('waOrderTemplate', e.target.value)}
                onFocus={() => setActiveTemplate('waOrderTemplate')}
                placeholder={DEFAULT_WA_ORDER_TEMPLATE}
                rows={11}
                maxLength={2000}
                spellCheck="false"
              />
              <p className="field-hint">Baris yang semua placeholder opsionalnya kosong otomatis dihapus. Placeholder yang tersedia: <code>{'{brand}'}</code>, <code>{'{product}'}</code>, <code>{'{category}'}</code>, <code>{'{price}'}</code>, <code>{'{quantity}'}</code>, <code>{'{subtotal}'}</code>, <code>{'{recipient}'}</code>, <code>{'{address}'}</code>, <code>{'{date}'}</code>, <code>{'{card}'}</code>, <code>{'{notes}'}</code>, <code>{'{url}'}</code>.</p>
            </div>

            <div className="field full">
              <div className="field-label-row">
                <label htmlFor="f-waInquiryTemplate">Template tanya stok / konsultasi</label>
                <span className="field-counter">{inquiryTemplateLen}/1000</span>
              </div>
              <textarea
                id="f-waInquiryTemplate"
                ref={inquiryTemplateRef}
                className="wa-template-textarea"
                value={form.waInquiryTemplate || ''}
                onChange={(e) => update('waInquiryTemplate', e.target.value)}
                onFocus={() => setActiveTemplate('waInquiryTemplate')}
                placeholder={DEFAULT_WA_INQUIRY_TEMPLATE}
                rows={6}
                maxLength={1000}
                spellCheck="false"
              />
              <p className="field-hint">Dipakai oleh tautan &ldquo;Tanya stok dulu&rdquo; di halaman produk dan tombol WhatsApp pada kartu produk. Placeholder yang umum dipakai: <code>{'{brand}'}</code>, <code>{'{product}'}</code>, <code>{'{price}'}</code>, <code>{'{url}'}</code>.</p>
            </div>
          </div>

          <div className="wa-template-previews">
            <div className="wa-chat-preview">
              <p className="seo-preview-label">Pratinjau pesan pesanan</p>
              <div className="wa-chat-bubble">
                <span className="wa-chat-meta">Contoh data · pesan yang akan dikirim</span>
                <div className="wa-chat-text">{orderPreview}</div>
              </div>
            </div>
            <div className="wa-chat-preview">
              <p className="seo-preview-label">Pratinjau tanya stok</p>
              <div className="wa-chat-bubble">
                <span className="wa-chat-meta">Contoh data · pesan yang akan dikirim</span>
                <div className="wa-chat-text">{inquiryPreview}</div>
              </div>
            </div>
          </div>
        </div>

        {/* 5. SEO */}
        <div className="admin-card" id="seo">
          <div className="admin-card-head">
            <div>
              <h2 className="admin-card-title"><span className="admin-section-num">05</span> SEO &amp; mesin pencari</h2>
              <p className="admin-card-sub">
                Judul, deskripsi, dan gambar berbagi untuk Google serta media sosial. Sitemap, robots.txt, canonical, dan data terstruktur (LocalBusiness, Product, Breadcrumb) dibuat otomatis dari pengaturan ini.
              </p>
            </div>
            <div className="admin-chip-row">
              <a className="admin-link-chip" href="/site.webmanifest" target="_blank" rel="noreferrer">Manifest ↗</a>
            </div>
          </div>

          <div className="admin-form-grid">
            <div className="field full">
              <label htmlFor="f-siteUrl">URL situs (canonical)</label>
              <input
                id="f-siteUrl"
                value={form.siteUrl || ''}
                onChange={(e) => update('siteUrl', e.target.value)}
                placeholder="https://www.domainanda.com"
                inputMode="url"
              />
              <p className="field-hint">Wajib diisi saat produksi, contoh <code>https://www.tokobungamu.id</code>. Tanpa garis miring di akhir. Jika kosong, server memakai origin request.</p>
            </div>

            <div className="field full">
              <div className="field-label-row">
                <label htmlFor="f-seoTitle">Judul SEO beranda</label>
                <span className={`field-counter ${counterTone(titleLen, 40, 60)}`}>{titleLen}/60 disarankan 40–60</span>
              </div>
              <input
                id="f-seoTitle"
                value={form.seoTitle || ''}
                onChange={(e) => update('seoTitle', e.target.value)}
                placeholder={`${brand} — ${form.tagline || 'Rangkaian bunga segar untuk setiap momen'}`}
                maxLength={160}
              />
              <p className="field-hint">Kosongkan untuk memakai pola otomatis: <em>Nama Brand — Tagline</em>. Halaman lain otomatis memakai judul halaman + nama brand.</p>
            </div>

            <div className="field full">
              <div className="field-label-row">
                <label htmlFor="f-seoDescription">Deskripsi SEO beranda</label>
                <span className={`field-counter ${counterTone(descLen, 120, 160)}`}>{descLen}/160 disarankan 120–160</span>
              </div>
              <textarea
                id="f-seoDescription"
                value={form.seoDescription || ''}
                onChange={(e) => update('seoDescription', e.target.value)}
                placeholder={form.heroSubtitle || form.tagline || 'Rangkaian bunga segar untuk setiap momen. Pesan papan bunga, standing flower, buket, dan bunga meja.'}
                rows={3}
                maxLength={320}
              />
              <p className="field-hint">Kalimat ajakan singkat yang muncul di hasil pencarian. Kosongkan untuk memakai subjudul hero/tagline.</p>
            </div>

            <div className="field full">
              <div className="field-label-row">
                <label htmlFor="f-seoKeywords">Kata kunci SEO</label>
                <span className={`field-counter ${counterTone(kwLen, 1, 300)}`}>{kwLen}/300</span>
              </div>
              <input
                id="f-seoKeywords"
                value={form.seoKeywords || ''}
                onChange={(e) => update('seoKeywords', e.target.value)}
                placeholder="toko bunga jakarta, papan bunga, standing flower, buket bunga"
                maxLength={500}
              />
              <p className="field-hint">Pisahkan dengan koma. Dipakai sebagai meta keywords dan fallback kata kunci halaman produk/kategori.</p>
            </div>

            <div className="field full">
              <label>Gambar berbagi SEO (Open Graph / Twitter Card)</label>
              <div className="image-input-row">
                <input value={form.seoOgImageUrl || ''} onChange={(e) => update('seoOgImageUrl', e.target.value)} placeholder="https://... atau upload (disarankan 1200 × 630 px)" />
                <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                  {uploadingKey === 'seoOgImageUrl' ? 'Mengunggah...' : 'Upload'}
                  <input type="file" accept="image/*" onChange={(e) => onUpload(e, 'seoOgImageUrl')} style={{ display: 'none' }} />
                </label>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMediaFor('seoOgImageUrl')}>Pustaka</button>
              </div>
              {safeImageSrc(form.seoOgImageUrl) && <div className="image-preview-list"><div className="image-preview-item" style={{ width: 180, height: 110 }}><img src={safeImageSrc(form.seoOgImageUrl)} alt="Pratinjau gambar berbagi SEO" /></div></div>}
              <p className="field-hint">Dipakai saat tautan dibagikan di WhatsApp, Facebook, X, dan LinkedIn. Jika kosong, memakai gambar hero.</p>
            </div>

            <div className="field">
              <label htmlFor="f-seoTwitterHandle">Akun Twitter/X (opsional)</label>
              <input
                id="f-seoTwitterHandle"
                value={form.seoTwitterHandle || ''}
                onChange={(e) => update('seoTwitterHandle', e.target.value)}
                placeholder="@namatoko"
                maxLength={16}
              />
              <p className="field-hint">Untuk atribut twitter:site dan twitter:creator.</p>
            </div>

            <div className="field">
              <label htmlFor="f-seoGoogleVerification">Kode verifikasi Google Search Console</label>
              <input
                id="f-seoGoogleVerification"
                value={form.seoGoogleVerification || ''}
                onChange={(e) => update('seoGoogleVerification', e.target.value)}
                placeholder="Kode dari menu HTML tag"
                maxLength={200}
              />
            </div>

            <div className="field">
              <label htmlFor="f-seoBingVerification">Kode verifikasi Bing Webmaster</label>
              <input
                id="f-seoBingVerification"
                value={form.seoBingVerification || ''}
                onChange={(e) => update('seoBingVerification', e.target.value)}
                placeholder="msvalidate.01"
                maxLength={200}
              />
            </div>

            <div className="field">
              <label>Status indeks</label>
              <label className="checkbox-label" style={{ padding: '11px 0' }}>
                <input type="checkbox" checked={!!form.seoIndex} onChange={(e) => update('seoIndex', e.target.checked)} />
                Izinkan mesin pencari mengindeks situs ini
              </label>
              <p className="field-hint">Matikan saat situs masih tahap uji/coba. Saat nonaktif, robots.txt memblokir semua crawler dan semua halaman memakai <code>noindex,nofollow</code>.</p>
            </div>

            <div className="field full">
              <p className="seo-preview-label">Pratinjau hasil pencarian Google</p>
              <div className="seo-preview">
                <div className="seo-preview-url">{previewHost} <span>›</span></div>
                <div className="seo-preview-title">{previewTitle}</div>
                <div className="seo-preview-desc">{previewDesc}</div>
              </div>
            </div>
          </div>
        </div>

        {/* 6. Warna tema */}
        <div className="admin-card" id="warna">
          <div className="admin-card-head">
            <div>
              <h2 className="admin-card-title"><span className="admin-section-num">06</span> Warna tema</h2>
              <p className="admin-card-sub">
                Ubah palet situs publik dan panel admin. Warna turunan (pale, hover, garis, bayangan) dihitung otomatis, dan warna teks pada tombol dipilih agar kontrasnya tetap terbaca.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => { setForm((f) => ({ ...f, ...COLOR_DEFAULTS })); setSaved(false) }}
            >
              ↺ Kembalikan semua warna
            </button>
          </div>

          <div className="theme-color-grid">
            {THEME_COLORS.map((c) => {
              const value = form[c.key] || ''
              const valid = isHexColor(value)
              return (
                <div className="theme-color-field" key={c.key}>
                  <input
                    type="color"
                    className="theme-color-picker"
                    aria-label={`Pilih ${c.label}`}
                    value={valid ? value : c.fallback}
                    onChange={(e) => update(c.key, e.target.value.toUpperCase())}
                  />
                  <div className="theme-color-meta">
                    <span className="theme-color-label">{c.label}</span>
                    <span className="theme-color-hint">{c.hint}</span>
                    <div className="theme-color-input-row">
                      <input
                        type="text"
                        className={`theme-color-hex ${valid ? '' : 'invalid'}`}
                        aria-label={`Kode hex ${c.label}`}
                        value={value}
                        onChange={(e) => update(c.key, e.target.value)}
                        maxLength={7}
                        spellCheck="false"
                      />
                      <button
                        type="button"
                        className="theme-color-reset"
                        title={`Kembalikan ${c.label} ke ${DEFAULT_THEME[c.key]}`}
                        aria-label={`Kembalikan ${c.label}`}
                        onClick={() => update(c.key, c.fallback)}
                      >
                        ↺
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="theme-preview" style={themePreviewStyle}>
            <div className="theme-preview-copy">
              <h4>Pratinjau langsung</h4>
              <p>Contoh tampilan tombol dan kartu dengan warna pilihan Anda (belum tentu tersimpan).</p>
              <div className="theme-preview-actions">
                <span className="theme-demo-btn theme-demo-primary">Pesan sekarang</span>
                <span className="theme-demo-btn theme-demo-outline">Lihat katalog</span>
                <span className="theme-demo-btn theme-demo-wa">WhatsApp</span>
                <span className="theme-demo-btn theme-demo-accent">Promo</span>
              </div>
              <div className="contrast-note">
                <span>Teks utama di latar</span>
                <span className={`contrast-pill ${inkContrast.ok ? 'ok' : 'bad'}`}>{inkContrast.ratio.toFixed(1)}:1 · {inkContrast.grade}</span>
                <span>· Teks sekunder</span>
                <span className={`contrast-pill ${mutedContrast.ok ? 'ok' : 'bad'}`}>{mutedContrast.ratio.toFixed(1)}:1</span>
                <span>· Tombol utama</span>
                <span className={`contrast-pill ${primaryTextContrast.ok ? 'ok' : 'bad'}`}>{primaryTextContrast.ratio.toFixed(1)}:1</span>
              </div>
            </div>
            <div className="theme-preview-swatches" aria-hidden="true">
              {THEME_COLORS.map((c) => <span key={c.key} className="theme-swatch" style={{ background: preview[c.key] }} title={c.label} />)}
            </div>
          </div>
        </div>

        <div className="admin-save-bar">
          <span className="admin-save-note">
            <span className="admin-save-dot" aria-hidden="true" />
            {saved ? 'Semua perubahan sudah tersimpan.' : 'Periksa kembali lalu simpan untuk menerapkan ke situs.'}
          </span>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan pengaturan'}
          </button>
        </div>
      </form>

      <MediaPicker
        open={!!mediaFor}
        title={`Pilih gambar — ${{ logoUrl: 'Logo', faviconUrl: 'Favicon', heroImageUrl: 'Gambar hero', aboutImageUrl: 'Gambar tentang', seoOgImageUrl: 'Gambar berbagi SEO' }[mediaFor] || 'Pustaka gambar'}`}
        onClose={() => setMediaFor(null)}
        onSelect={(url) => {
          const value = typeof url === 'string' ? url : url?.[0] || ''
          if (mediaFor && value) update(mediaFor, value)
          setMediaFor(null)
        }}
      />
    </div>
  )
}
