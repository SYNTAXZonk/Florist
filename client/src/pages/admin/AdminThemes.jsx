import { useEffect, useState } from 'react'
import { get, post, put, del } from '../../api.js'
import { Plus, Pencil, Trash2 } from 'lucide-react'

const empty = { name: '', slug: '' }
export default function AdminThemes() {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  async function load() { setItems(await get('/api/admin/themes')) }
  useEffect(() => { load().catch(() => {}) }, [])
  function startCreate() { setForm(empty); setEditingId(null); setShowForm(true); setError('') }
  function startEdit(item) { setForm({ name: item.name, slug: item.slug }); setEditingId(item.id); setShowForm(true); setError('') }
  function cancel() { setShowForm(false); setEditingId(null); setForm(empty); setError('') }
  async function onSubmit(e) { e.preventDefault(); setError(''); try { if (editingId) await put(`/api/admin/themes/${editingId}`, form); else await post('/api/admin/themes', form); await load(); cancel() } catch (err) { setError(err.message) } }
  async function onDelete(id) { if (!confirm('Hapus tema ini?')) return; try { await del(`/api/admin/themes/${id}`); await load() } catch (err) { alert(err.message) } }
  return (
    <div>
      <div className="admin-page-head"><div><h1>Tema</h1><p>Label momen seperti Wedding, Duka Cita, Ucapan Selamat.</p></div><button className="btn btn-primary btn-sm" onClick={startCreate}><Plus size={16}/> Tambah tema</button></div>
      {showForm && <div className="admin-card admin-form-panel"><h2 className="admin-card-title">{editingId ? 'Edit tema' : 'Tema baru'}</h2>{error && <div className="form-error">{error}</div>}<form onSubmit={onSubmit}><div className="admin-form-grid"><div className="field"><label>Nama *</label><input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/></div><div className="field"><label>Slug (opsional)</label><input value={form.slug} onChange={e=>setForm({...form,slug:e.target.value})} placeholder="otomatis dari nama"/></div></div><div className="admin-form-actions"><button className="btn btn-primary btn-sm" type="submit">Simpan</button><button type="button" className="btn btn-outline btn-sm" onClick={cancel}>Batal</button></div></form></div>}
      <div className="admin-card"><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Nama</th><th>Slug</th><th>Produk</th><th>Aksi</th></tr></thead><tbody>
        {items.map(item => (<tr key={item.id}><td className="td-main">{item.name}</td><td>{item.slug}</td><td>{item.productCount ?? 0}</td><td><div className="admin-table-actions"><button className="btn btn-outline btn-sm" onClick={()=>startEdit(item)}><Pencil size={14}/></button><button className="btn btn-danger btn-sm" onClick={()=>onDelete(item.id)}><Trash2 size={14}/></button></div></td></tr>))}
        {items.length===0 && <tr><td colSpan="4" style={{padding:24,color:'var(--ink-soft)'}}>Belum ada tema.</td></tr>}
      </tbody></table></div></div>
    </div>
  )
}
