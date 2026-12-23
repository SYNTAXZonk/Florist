const BASE = import.meta.env.VITE_API_URL || ''

// Autentikasi admin memakai cookie HttpOnly (diset server saat login), bukan localStorage.
// Header X-Requested-With wajib untuk request yang mengubah data (proteksi CSRF).
export async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) }
  headers['X-Requested-With'] = 'florist-admin'
  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json'
  }
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.message || 'Terjadi kesalahan')
    err.status = res.status
    throw err
  }
  return data
}

export const get = (path) => api(path)
export const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body ?? {}) })
export const put = (path, body) => api(path, { method: 'PUT', body: JSON.stringify(body) })
export const del = (path) => api(path, { method: 'DELETE' })
export async function uploadImage(file) {
  const fd = new FormData()
  fd.append('image', file)
  return api('/api/upload', { method: 'POST', body: fd })
}
// Pustaka gambar (media library): daftar file yang sudah diupload + hapus file.
export const fetchMedia = () => get('/api/admin/media')
export const deleteMedia = (name) => del(`/api/admin/media/${encodeURIComponent(name)}`)
