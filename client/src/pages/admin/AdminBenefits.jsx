import { useEffect, useState } from 'react'
import { get, post, put, del } from '../../api.js'
import { Plus, Pencil, Trash2 } from 'lucide-react'

const empty = { title: '', description: '', icon: 'flower-2', order: 0, active: true }
const icons = ['flower-2','palette','clock-3','map-pin','sparkle','truck','heart']

export default function AdminBenefits() {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  async function load() { setItems(await get('/api/admin/benefits')) }
  useEffect(() => { load().catch(() => {}) }, [])
  function startCreate() { setForm(empty); setEditingId(null); setShowForm(true); setError('') }
  function startEdit(item) { setForm({ title:item.title, description:item.description||'', icon:item.icon||'flower-2', order:item.order||0, active:!!item.active }); setEditingId(item.id); setShowForm(true); setError('') }
  function cancel() { setShowForm(false); setEditingId(null); setForm(empty); setError('') }
  async function onSubmit(e) { e.preventDefault(); setError(''); try { if (editingId) await put(`/api/admin/benefits/${editingId}`, form); else await post('/api/admin/benefits', form); await load(); cancel() } catch (err) { setError(err.message) } }
  async function onDelete(id) { if (!confirm('Hapus item ini?')) return; try { await del(`/api/admin/benefits/${id}`); await load() } catch (err) { alert(err.message) } }
  return (
    <div>
      <div className="admin-page-head"><div><h1>Keunggulan</h1><p>Poin "Kenapa memilih kami" di halaman utama.</p></div><button className="btn btn-primary btn-sm" onClick={startCreate}><Plus size={16}/> Tambah</button></div>
      {showForm && <div className="admin-card admin-form-panel"><h2 className="admin-card-title">{editingId ? 'Edit keunggulan' : 'Keunggulan baru'}</h2>{error && <div className="form-error">{error}</div>}<form onSubmit={onSubmit}><div className="admin-form-grid">
        <div className="field"><label>Judul *</label><input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} required/></div>
        <div className="field"><label>Ikon</label><select value={form.icon} onChange={e=>setForm({...form,icon:e.target.value})}>{icons.map(i=><option key={i} value={i}>{i}</option>)}</select></div>
        <div className="field full"><label>Deskripsi</label><textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})} rows={3}/></div>
        <div className="field"><label>Urutan</label><input type="number" value={form.order} onChange={e=>setForm({...form,order:e.target.value})}/></div>
        <div className="field"><label>Status</label><select value={form.active?'1':'0'} onChange={e=>setForm({...form,active:e.target.value==='1'})}><option value="1">Aktif</option><option value="0">Nonaktif</option></select></div>
      </div><div className="admin-form-actions"><button className="btn btn-primary btn-sm" type="submit">Simpan</button><button type="button" className="btn btn-outline btn-sm" onClick={cancel}>Batal</button></div></form></div>}
      <div className="admin-card"><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Judul</th><th>Deskripsi</th><th>Ikon</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
        {items.map(item => (<tr key={item.id}><td className="td-main">{item.title}</td><td style={{maxWidth:360}}>{item.description}</td><td>{item.icon}</td><td><span className={`status-pill ${item.active ? 'status-active':'status-off'}`}>{item.active?'Aktif':'Nonaktif'}</span></td><td><div className="admin-table-actions"><button className="btn btn-outline btn-sm" onClick={()=>startEdit(item)}><Pencil size={14}/></button><button className="btn btn-danger btn-sm" onClick={()=>onDelete(item.id)}><Trash2 size={14}/></button></div></td></tr>))}
        {items.length===0 && <tr><td colSpan="5" style={{padding:24,color:'var(--ink-soft)'}}>Belum ada data.</td></tr>}
      </tbody></table></div></div>
    </div>
  )
}
