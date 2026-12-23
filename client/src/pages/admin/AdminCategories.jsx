import { useEffect, useState } from 'react'
import { get, post, put, del, uploadImage } from '../../api.js'
import { Plus, Pencil, Trash2, X } from 'lucide-react'
import MediaPicker from '../../components/MediaPicker.jsx'
import { useBrandName } from '../../hooks/useBrandName.js'

const empty = {
  name: '', slug: '', imageUrl: '', description: '', metaTitle: '', metaDescription: '', order: 0, active: true,
}

export default function AdminCategories() {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const brand = useBrandName()
  const [showMedia, setShowMedia] = useState(false)

  async function load() { setItems(await get('/api/admin/categories')) }
  useEffect(() => { load().catch(() => {}) }, [])

  function startCreate() { setForm(empty); setEditingId(null); setShowForm(true); setError('') }
  function startEdit(item) {
    setForm({
      name: item.name,
      slug: item.slug,
      imageUrl: item.imageUrl || '',
      description: item.description || '',
      metaTitle: item.metaTitle || '',
      metaDescription: item.metaDescription || '',
      order: item.order || 0,
      active: !!item.active,
    })
    setEditingId(item.id); setShowForm(true); setError('')
  }
  function cancel() { setShowForm(false); setEditingId(null); setForm(empty); setError('') }

  async function onUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const res = await uploadImage(file)
      setForm(f => ({ ...f, imageUrl: res.url }))
    } catch (err) { setError(err.message) }
  }

  async function onSubmit(e) {
    e.preventDefault()
    setSaving(true); setError('')
    try {
      if (editingId) await put(`/api/admin/categories/${editingId}`, form)
      else await post('/api/admin/categories', form)
      await load(); cancel()
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }

  async function onDelete(id) {
    if (!confirm('Hapus kategori ini?')) return
    try { await del(`/api/admin/categories/${id}`); await load() } catch (err) { alert(err.message) }
  }

  return (
    <div>
      <div className="admin-page-head">
        <div><h1>Kategori</h1><p>Kelompokkan produk agar mudah dicari.</p></div>
        <button className="btn btn-primary btn-sm" onClick={startCreate}><Plus size={16} /> Tambah kategori</button>
      </div>

      {showForm && (
        <div className="admin-card admin-form-panel">
          <h2 className="admin-card-title">{editingId ? 'Edit kategori' : 'Kategori baru'}</h2>
          {error && <div className="form-error">{error}</div>}
          <form onSubmit={onSubmit}>
            <div className="admin-form-grid">
              <div className="field">
                <label>Nama *</label>
                <input value={form.name} onChange={e => setForm({...form, name:e.target.value})} required />
              </div>
              <div className="field">
                <label>Slug (opsional)</label>
                <input value={form.slug} onChange={e => setForm({...form, slug:e.target.value})} placeholder="otomatis dari nama" />
              </div>
              <div className="field">
                <label>Urutan</label>
                <input type="number" value={form.order} onChange={e => setForm({...form, order:e.target.value})} />
              </div>
              <div className="field">
                <label>Status</label>
                <select value={form.active ? '1' : '0'} onChange={e => setForm({...form, active: e.target.value === '1'})}>
                  <option value="1">Aktif</option>
                  <option value="0">Nonaktif</option>
                </select>
              </div>
              <div className="field full">
                <label>Gambar kategori</label>
                <div className="image-input-row">
                  <input value={form.imageUrl} onChange={e => setForm({...form, imageUrl:e.target.value})} placeholder="URL gambar atau upload" />
                  <label className="btn btn-outline btn-sm" style={{cursor:'pointer'}}>
                    Upload
                    <input type="file" accept="image/*" onChange={onUpload} style={{display:'none'}} />
                  </label>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowMedia(true)}>Pustaka</button>
                </div>
                {form.imageUrl && <div className="image-preview-list"><div className="image-preview-item"><img src={form.imageUrl} alt="" /></div></div>}
              </div>
              <div className="field full">
                <label>Deskripsi kategori (tampil di halaman katalog)</label>
                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} maxLength={2000} placeholder="Ceritakan jenis rangkaian pada kategori ini untuk pengunjung dan mesin pencari..." />
                <p className="field-hint">Maksimal 2000 karakter. Juga menjadi fallback deskripsi SEO bila kolom SEO kosong.</p>
              </div>
              <div className="field">
                <label>Judul SEO kategori (opsional)</label>
                <input value={form.metaTitle} onChange={e => setForm({ ...form, metaTitle: e.target.value })} maxLength={160} placeholder={`Contoh: Papan Bunga Ucapan & Duka Cita | ${brand}`} />
                <p className="field-hint">Kosongkan untuk memakai pola otomatis: <em>Katalog [Nama Kategori] | [Brand]</em>. Ideal 40–60 karakter.</p>
              </div>
              <div className="field">
                <label>Deskripsi SEO kategori (opsional)</label>
                <textarea value={form.metaDescription} onChange={e => setForm({ ...form, metaDescription: e.target.value })} rows={3} maxLength={320} placeholder="Ringkasan 120–160 karakter untuk hasil pencarian Google." />
                <p className="field-hint">Kosongkan untuk memakai deskripsi kategori di atas.</p>
              </div>
            </div>
            <div className="admin-form-actions">
              <button className="btn btn-primary btn-sm" type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={cancel}>Batal</button>
            </div>
          </form>
        </div>
      )}

      <div className="admin-card">
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Gambar</th><th>Nama</th><th>Slug</th><th>Produk</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {items.map(item => (
                <tr key={item.id}>
                  <td>{item.imageUrl ? <img src={item.imageUrl} alt="" className="admin-thumb" /> : <div className="admin-thumb-empty">-</div>}</td>
                  <td className="td-main">{item.name}</td>
                  <td>{item.slug}</td>
                  <td>{item.productCount ?? 0}</td>
                  <td><span className={`status-pill ${item.active ? 'status-active' : 'status-off'}`}>{item.active ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td>
                    <div className="admin-table-actions">
                      <button className="btn btn-outline btn-sm" onClick={() => startEdit(item)}><Pencil size={14} /></button>
                      <button className="btn btn-danger btn-sm" onClick={() => onDelete(item.id)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && <tr><td colSpan="6" style={{padding:24, color:'var(--ink-soft)'}}>Belum ada kategori.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <MediaPicker
        open={showMedia}
        title="Pilih gambar kategori"
        onClose={() => setShowMedia(false)}
        onSelect={(url) => setForm(f => ({ ...f, imageUrl: typeof url === 'string' ? url : url?.[0] || '' }))}
      />
    </div>
  )
}
