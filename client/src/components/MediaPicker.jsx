import { useEffect, useMemo, useRef, useState } from 'react'
import { X, Trash2, UploadCloud, Search, Check, ImageOff } from 'lucide-react'
import { fetchMedia, deleteMedia, uploadImage } from '../api.js'

export function formatBytes(bytes) {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

// Modal pustaka gambar: pilih gambar yang sudah pernah diupload (bisa dipakai ulang di banyak tempat).
// - Mode tunggal (default): klik satu gambar langsung memilih & menutup.
// - Mode ganda (`multiple`): klik untuk menandai, tombol "Pakai yang dipilih" mengonfirmasi.
export default function MediaPicker({ open, onClose, onSelect, multiple = false, title = 'Pustaka gambar' }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState('')
  const fileRef = useRef(null)

  async function load() {
    setLoading(true); setError('')
    try {
      const res = await fetchMedia()
      setItems(res.items || [])
    } catch (err) {
      setError(err.message || 'Gagal memuat pustaka gambar')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!open) return
    setSelected(new Set())
    setQuery('')
    load()
    function onKey(e) { if (e.key === 'Escape') onClose?.() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((i) => i.name.toLowerCase().includes(q))
  }, [items, query])

  function pick(item) {
    if (!multiple) {
      onSelect?.(item.url)
      onClose?.()
      return
    }
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(item.url)) next.delete(item.url); else next.add(item.url)
      return next
    })
  }

  function confirmMultiple() {
    if (!selected.size) return
    onSelect?.(Array.from(selected))
    onClose?.()
  }

  async function onUpload(e) {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    setUploading(true); setError('')
    try {
      const uploaded = []
      for (const file of files) {
        const res = await uploadImage(file)
        uploaded.push(res.url)
      }
      await load()
      if (!multiple && uploaded[0]) {
        onSelect?.(uploaded[0])
        onClose?.()
      } else {
        setSelected(new Set(uploaded))
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false); e.target.value = ''
    }
  }

  async function onDelete(item) {
    if (!confirm(`Hapus "${item.name}" dari pustaka? Gambar ini tidak akan tampil lagi di situs.`)) return
    setDeleting(item.name); setError('')
    try {
      await deleteMedia(item.name)
      setItems((prev) => prev.filter((i) => i.name !== item.name))
      setSelected((prev) => { const next = new Set(prev); next.delete(item.url); return next })
    } catch (err) {
      setError(err.message)
    } finally {
      setDeleting('')
    }
  }

  if (!open) return null

  return (
    <div className="media-overlay" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.() }}>
      <div className="media-panel">
        <div className="media-head">
          <div>
            <h2 className="media-title">{title}</h2>
            <p className="media-sub">Klik gambar untuk memilih. Gambar yang sudah ada bisa dipakai ulang tanpa upload ulang.</p>
          </div>
          <button type="button" className="media-close" onClick={onClose} aria-label="Tutup pustaka gambar"><X size={18} /></button>
        </div>

        <div className="media-toolbar">
          <div className="media-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama file..."
              aria-label="Cari nama file"
            />
          </div>
          <label className="btn btn-outline btn-sm" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
            <UploadCloud size={15} /> {uploading ? 'Mengunggah...' : 'Upload baru'}
            <input ref={fileRef} type="file" accept="image/*" multiple onChange={onUpload} style={{ display: 'none' }} disabled={uploading} />
          </label>
          <button type="button" className="btn btn-outline btn-sm" onClick={load} disabled={loading}>Muat ulang</button>
        </div>

        {error && <div className="form-error" role="alert" style={{ margin: '0 0 12px' }}>{error}</div>}

        {loading ? (
          <div className="admin-loading">Memuat pustaka gambar...</div>
        ) : visible.length === 0 ? (
          <div className="media-empty">
            <ImageOff size={28} aria-hidden="true" />
            <p>{items.length ? 'Tidak ada gambar yang cocok dengan pencarian.' : 'Belum ada gambar. Upload gambar pertama Anda.'}</p>
          </div>
        ) : (
          <div className="media-grid">
            {visible.map((item) => {
              const isSelected = selected.has(item.url)
              return (
                <div key={item.name} className={`media-item${isSelected ? ' is-selected' : ''}`}>
                  <button type="button" className="media-thumb" onClick={() => pick(item)} aria-pressed={multiple ? isSelected : undefined} title={item.name}>
                    <img src={item.url} alt={item.name} loading="lazy" />
                    {isSelected && <span className="media-check" aria-hidden="true"><Check size={14} /></span>}
                  </button>
                  <div className="media-meta">
                    <span className="media-name" title={item.name}>{item.name}</span>
                    <span className="media-detail">
                      {item.width && item.height ? `${item.width}×${item.height} · ` : ''}{formatBytes(item.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="media-delete"
                    onClick={() => onDelete(item)}
                    disabled={deleting === item.name}
                    aria-label={`Hapus ${item.name}`}
                    title="Hapus dari pustaka"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {multiple && (
          <div className="media-foot">
            <span className="media-foot-note">{selected.size ? `${selected.size} gambar dipilih` : 'Klik gambar untuk memilih lebih dari satu'}</span>
            <div className="media-foot-actions">
              <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Batal</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={confirmMultiple} disabled={!selected.size}>
                Pakai yang dipilih
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
