import { useEffect, useState } from 'react'
import { get, post, put, del } from '../../api.js'
import { Plus, Pencil, Trash2 } from 'lucide-react'

const empty = { name: '', content: '', rating: 5, active: true }
export default function AdminReviews() {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  async function load() { setItems(await get('/api/admin/reviews')) }
  useEffect(() => { load().catch(() => {}) }, [])
  function startCreate() { setForm(empty); setEditingId(null); setShowForm(true); setError('') }
  function startEdit(item) { setForm({ name:item.name, content:item.content, rating:item.rating||5, active:!!item.active }); setEditingId(item.id); setShowForm(true); setError('') }
  function cancel() { setShowForm(false); setEditingId(null); setForm(empty); setError('') }
  async function onSubmit(e) { e.preventDefault(); setError(''); try { if (editingId) await put(`/api/admin/reviews/${editingId}`, form); else await post('/api/admin/reviews', form); await load(); cancel() } catch (err) { setError(err.message) } }
  async function onDelete(id) { if (!confirm('Hapus ulasan ini?')) return; try { await del(`/api/admin/reviews/${id}`); await load() } catch (err) { alert(err.message) } }
  return (
    <div>
      <div className="admin-page-head"><div><h1>Ulasan</h1><p>Testimoni pelanggan yang tampil di situs.</p></div><button className="btn btn-primary btn-sm" onClick={startCreate}><Plus size={16}/> Tambah ulasan</button></div>
      {showForm && <div className="admin-card admin-form-panel"><h2 className="admin-card-title">{editingId ? 'Edit ulasan' : 'Ulasan baru'}</h2>{error && <div className="form-error">{error}</div>}<form onSubmit={onSubmit}><div className="admin-form-grid">
        <div className="field"><label>Nama *</label><input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/></div>
        <div className="field"><label>Rating</label><select value={form.rating} onChange={e=>setForm({...form,rating:Number(e.target.value)})}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n}</option>)}</select></div>
        <div className="field full"><label>Isi ulasan *</label><textarea value={form.content} onChange={e=>setForm({...form,content:e.target.value})} rows={4} required/></div>
        <div className="field"><label>Status</label><select value={form.active?'1':'0'} onChange={e=>setForm({...form,active:e.target.value==='1'})}><option value="1">Aktif</option><option value="0">Nonaktif</option></select></div>
      </div><div className="admin-form-actions"><button className="btn btn-primary btn-sm" type="submit">Simpan</button><button type="button" className="btn btn-outline btn-sm" onClick={cancel}>Batal</button></div></form></div>}
      <div className="admin-card"><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Nama</th><th>Ulasan</th><th>Rating</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
        {items.map(item => (<tr key={item.id}><td className="td-main">{item.name}</td><td style={{maxWidth:420}}>{item.content}</td><td>{item.rating}/5</td><td><span className={`status-pill ${item.active ? 'status-active':'status-off'}`}>{item.active?'Aktif':'Nonaktif'}</span></td><td><div className="admin-table-actions"><button className="btn btn-outline btn-sm" onClick={()=>startEdit(item)}><Pencil size={14}/></button><button className="btn btn-danger btn-sm" onClick={()=>onDelete(item.id)}><Trash2 size={14}/></button></div></td></tr>))}
        {items.length===0 && <tr><td colSpan="5" style={{padding:24,color:'var(--ink-soft)'}}>Belum ada ulasan.</td></tr>}
      </tbody></table></div></div>
    </div>
  )
}
