import { useEffect, useState } from 'react'
import { get, post, put, del, uploadImage } from '../../api.js'
import { Plus, Pencil, Trash2, X } from 'lucide-react'
import { formatRupiah } from '../../utils.js'
import MediaPicker from '../../components/MediaPicker.jsx'
import { useBrandName } from '../../hooks/useBrandName.js'

const empty = {
  name: '', slug: '', categoryId: '', price: '', discountPrice: '', description: '', metaTitle: '', metaDescription: '',
  specs: { ukuran: '', bahan: '', pengerjaan: '', pengiriman: '' },
  images: [], themeIds: [], cityIds: [], featured: false, active: true,
}

function normalizeSpecs(specs) {
  const base = { ukuran: '', bahan: '', pengerjaan: '', pengiriman: '' }
  if (!specs || typeof specs !== 'object') return base
  return { ...base, ...specs }
}

export default function AdminProducts() {
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [themes, setThemes] = useState([])
  const [cities, setCities] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const brand = useBrandName()
  const [showMedia, setShowMedia] = useState(false)

  async function load() {
    const [p, c, t, ci] = await Promise.all([get('/api/admin/products'), get('/api/admin/categories'), get('/api/admin/themes'), get('/api/admin/cities')])
    setItems(p); setCategories(c); setThemes(t); setCities(ci)
  }
  useEffect(() => { load().catch(() => {}) }, [])

  function startCreate() { setForm({ ...empty, specs: { ...empty.specs } }); setEditingId(null); setShowForm(true); setError('') }
  function startEdit(item) {
    setForm({
      name: item.name || '', slug: item.slug || '', categoryId: item.categoryId || '',
      price: item.price ?? '', discountPrice: item.discountPrice ?? '', description: item.description || '',
      metaTitle: item.metaTitle || '', metaDescription: item.metaDescription || '',
      specs: normalizeSpecs(item.specs),
      images: (item.images || []).map(i => i.url),
      themeIds: (item.themes || []).map(t => t.id),
      cityIds: (item.cities || []).map(c => c.id),
      featured: !!item.featured, active: !!item.active,
    })
    setEditingId(item.id); setShowForm(true); setError('')
  }
  function cancel() { setShowForm(false); setEditingId(null); setError('') }

  async function onUpload(e) {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    setUploading(true); setError('')
    try {
      const urls = []
      for (const file of files) {
        const res = await uploadImage(file)
        urls.push(res.url)
      }
      setForm(f => ({ ...f, images: [...f.images, ...urls] }))
    } catch (err) { setError(err.message) }
    finally { setUploading(false); e.target.value = '' }
  }

  function removeImage(index) { setForm(f => ({ ...f, images: f.images.filter((_, i) => i !== index) })) }

  function addMediaImages(urls) {
    const list = Array.isArray(urls) ? urls : [urls]
    setForm(f => ({ ...f, images: [...f.images, ...list.filter(u => u && !f.images.includes(u))] }))
  }
  function setSpec(key, value) { setForm(f => ({ ...f, specs: { ...f.specs, [key]: value } })) }
  function toggleId(key, id) { setForm(f => ({ ...f, [key]: f[key].includes(id) ? f[key].filter(x => x !== id) : [...f[key], id] })) }

  async function onSubmit(e) {
    e.preventDefault()
    setSaving(true); setError('')
    const payload = { ...form, price: Number(form.price), discountPrice: form.discountPrice ? Number(form.discountPrice) : null, categoryId: Number(form.categoryId) }
    try {
      if (editingId) await put(`/api/admin/products/${editingId}`, payload)
      else await post('/api/admin/products', payload)
      await load(); cancel()
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }

  async function onDelete(id) {
    if (!confirm('Hapus produk ini?')) return
    try { await del(`/api/admin/products/${id}`); await load() } catch (err) { alert(err.message) }
  }

  return (
    <div>
      <div className="admin-page-head">
        <div><h1>Produk</h1><p>Kelola semua rangkaian yang tampil di katalog.</p></div>
        <button className="btn btn-primary btn-sm" onClick={startCreate}><Plus size={16} /> Tambah produk</button>
      </div>

      {showForm && (
        <div className="admin-card admin-form-panel">
          <h2 className="admin-card-title">{editingId ? 'Edit produk' : 'Produk baru'}</h2>
          {error && <div className="form-error">{error}</div>}
          <form onSubmit={onSubmit}>
            <div className="admin-form-grid">
              <div className="field">
                <label>Nama produk *</label>
                <input value={form.name} onChange={e => setForm({...form, name:e.target.value})} required />
              </div>
              <div className="field">
                <label>Slug (opsional)</label>
                <input value={form.slug} onChange={e => setForm({...form, slug:e.target.value})} placeholder="otomatis dari nama" />
              </div>
              <div className="field">
                <label>Kategori *</label>
                <select value={form.categoryId} onChange={e => setForm({...form, categoryId:e.target.value})} required>
                  <option value="">Pilih kategori</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Status</label>
                <select value={form.active ? '1' : '0'} onChange={e => setForm({...form, active: e.target.value === '1'})}>
                  <option value="1">Aktif (tampil)</option>
                  <option value="0">Nonaktif (disembunyikan)</option>
                </select>
              </div>
              <div className="field">
                <label>Harga (Rp) *</label>
                <input type="number" min="0" value={form.price} onChange={e => setForm({...form, price:e.target.value})} required />
              </div>
              <div className="field">
                <label>Harga diskon (Rp, opsional)</label>
                <input type="number" min="0" value={form.discountPrice} onChange={e => setForm({...form, discountPrice:e.target.value})} placeholder="Kosongkan jika tidak diskon" />
              </div>

              <div className="field full">
                <label>Deskripsi</label>
                <textarea value={form.description} onChange={e => setForm({...form, description:e.target.value})} rows={4} maxLength={5000} placeholder="Jelaskan rangkaian ini..." />
              </div>

              <div className="field full">
                <label>Judul SEO produk (opsional)</label>
                <input value={form.metaTitle} onChange={e => setForm({...form, metaTitle:e.target.value})} maxLength={160} placeholder={`${form.name || 'Nama produk'} | ${brand}`} />
                <p className="field-hint">Kosongkan untuk otomatis: <em>[Nama Produk] | [Brand]</em>. Ideal 40–60 karakter.</p>
              </div>
              <div className="field full">
                <label>Deskripsi SEO produk (opsional)</label>
                <textarea value={form.metaDescription} onChange={e => setForm({...form, metaDescription:e.target.value})} rows={2} maxLength={320} placeholder="Ringkasan 120–160 karakter untuk hasil pencarian Google." />
                <p className="field-hint">Kosongkan untuk memakai deskripsi produk (otomatis dipotong 160 karakter).</p>
              </div>

              <div className="field"><label>Ukuran</label><input value={form.specs.ukuran || ''} onChange={e => setSpec('ukuran', e.target.value)} placeholder="Contoh: 2 x 1,25 m" /></div>
              <div className="field"><label>Bahan / bunga</label><input value={form.specs.bahan || ''} onChange={e => setSpec('bahan', e.target.value)} placeholder="Contoh: Mawar, aster, daun segar" /></div>
              <div className="field"><label>Waktu pengerjaan</label><input value={form.specs.pengerjaan || ''} onChange={e => setSpec('pengerjaan', e.target.value)} placeholder="Contoh: 2–4 jam" /></div>
              <div className="field"><label>Pengiriman</label><input value={form.specs.pengiriman || ''} onChange={e => setSpec('pengiriman', e.target.value)} placeholder="Contoh: Gratis ongkir area tertentu" /></div>

              <div className="field full">
                <label>Gambar produk</label>
                <div className="image-input-row">
                  <label className="btn btn-outline btn-sm" style={{cursor:'pointer'}}>
                    {uploading ? 'Mengunggah...' : 'Upload gambar'}
                    <input type="file" accept="image/*" multiple onChange={onUpload} style={{display:'none'}} disabled={uploading} />
                  </label>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowMedia(true)} disabled={uploading}>Pilih dari pustaka</button>
                  <span className="field-hint" style={{margin:0}}>Bisa pilih lebih dari satu. Upload otomatis dioptimasi jadi WebP, maks 5MB.</span>
                </div>
                {form.images.length > 0 && (
                  <div className="image-preview-list">
                    {form.images.map((url, i) => (
                      <div key={i} className="image-preview-item">
                        <img src={url} alt="" />
                        <button type="button" className="image-preview-remove" onClick={() => removeImage(i)} aria-label="Hapus"><X size={14} /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="field">
                <label>Tema</label>
                <div className="checkbox-group">
                  {themes.map(t => (
                    <label key={t.id} className="checkbox-label">
                      <input type="checkbox" checked={form.themeIds.includes(t.id)} onChange={() => toggleId('themeIds', t.id)} /> {t.name}
                    </label>
                  ))}
                  {themes.length === 0 && <span className="muted" style={{fontSize:13}}>Belum ada tema.</span>}
                </div>
              </div>

              <div className="field">
                <label>Kota pengiriman</label>
                <div className="checkbox-group">
                  {cities.map(c => (
                    <label key={c.id} className="checkbox-label">
                      <input type="checkbox" checked={form.cityIds.includes(c.id)} onChange={() => toggleId('cityIds', c.id)} /> {c.name}
                    </label>
                  ))}
                  {cities.length === 0 && <span className="muted" style={{fontSize:13}}>Belum ada kota.</span>}
                </div>
              </div>

              <div className="field full">
                <label className="checkbox-label">
                  <input type="checkbox" checked={form.featured} onChange={e => setForm({...form, featured: e.target.checked})} />
                  Tampilkan sebagai produk pilihan (unggulan di beranda)
                </label>
              </div>
            </div>

            <div className="admin-form-actions">
              <button className="btn btn-primary btn-sm" type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan produk'}</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={cancel}>Batal</button>
            </div>
          </form>
        </div>
      )}

      <div className="admin-card">
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Foto</th><th>Nama</th><th>Kategori</th><th>Harga</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {items.map(item => (
                <tr key={item.id}>
                  <td>{item.images?.[0]?.url ? <img src={item.images[0].url} alt="" className="admin-thumb" /> : <div className="admin-thumb-empty">-</div>}</td>
                  <td className="td-main">
                    {item.name}
                    {item.featured && <span style={{marginLeft:8, fontSize:11, color:'var(--green)'}}>★ unggulan</span>}
                  </td>
                  <td>{item.category?.name || '-'}</td>
                  <td>
                    {formatRupiah(item.discountPrice || item.price)}
                    {item.discountPrice && <span style={{display:'block', fontSize:12, color:'var(--ink-soft)', textDecoration:'line-through'}}>{formatRupiah(item.price)}</span>}
                  </td>
                  <td><span className={`status-pill ${item.active ? 'status-active' : 'status-off'}`}>{item.active ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td>
                    <div className="admin-table-actions">
                      <button className="btn btn-outline btn-sm" onClick={() => startEdit(item)}><Pencil size={14} /></button>
                      <button className="btn btn-danger btn-sm" onClick={() => onDelete(item.id)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && <tr><td colSpan="6" style={{padding:24, color:'var(--ink-soft)'}}>Belum ada produk.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <MediaPicker
        open={showMedia}
        multiple
        title="Pilih gambar produk"
        onClose={() => setShowMedia(false)}
        onSelect={addMediaImages}
      />
    </div>
  )
}
