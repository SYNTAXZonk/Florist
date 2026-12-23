import { useState } from 'react'
import { Navigate, useNavigate, Link } from 'react-router-dom'
import { Eye, EyeOff, ArrowRight, ArrowLeft } from 'lucide-react'
import { post } from '../../api.js'
import { useAdminAuth } from '../../adminAuth.jsx'
import { useBrandName } from '../../hooks/useBrandName.js'
import Seo from '../../components/Seo.jsx'

export default function AdminLogin() {
  const { admin, login, loading } = useAdminAuth()
  const brand = useBrandName()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) {
    return (
      <div className="admin-loading">
        <span className="spinner" aria-hidden="true" />
        Memuat...
      </div>
    )
  }
  if (admin) return <Navigate to="/admin" replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const data = await post('/api/auth/login', { email, password })
      login(data.admin)
      nav('/admin', { replace: true })
    } catch (err) {
      setError(err.message || 'Gagal masuk')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="admin-login-page">
      <Seo title="Masuk Admin | Panel Admin" description="Halaman masuk panel admin." path="/admin/login" noindex />
      <div className="login-decor login-decor-1" aria-hidden="true" />
      <div className="login-decor login-decor-2" aria-hidden="true" />
      <div className="login-decor login-decor-3" aria-hidden="true" />

      <div className="admin-login-card">
        <Link to="/" className="admin-login-brand">{brand}</Link>
        <p className="section-label">Admin</p>
        <h1 className="admin-login-title">Masuk ke dashboard</h1>
        <p className="admin-login-sub">Kelola produk, kategori, dan konten situs.</p>

        {error && <div className="form-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="admin-email">Email</label>
            <input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <div className="password-field">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>
          <button className="btn btn-primary admin-login-btn" type="submit" disabled={submitting}>
            {submitting ? (<><span className="spinner spinner-light" aria-hidden="true" /> Memeriksa...</>) : (<>Masuk <ArrowRight size={16} /></>)}
          </button>
        </form>

        <Link to="/" className="admin-login-back"><ArrowLeft size={14} /> Kembali ke situs</Link>
      </div>
    </div>
  )
}
