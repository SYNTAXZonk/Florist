import { createContext, useContext, useEffect, useState } from 'react'
import { get, post } from './api.js'

const Ctx = createContext(null)

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    get('/api/auth/me')
      .then((d) => { if (active) setAdmin(d.admin) })
      .catch(() => { if (active) setAdmin(null) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  function login(adminData) {
    setAdmin(adminData)
  }

  async function logout() {
    try { await post('/api/auth/logout') } catch { /* sesi mungkin sudah berakhir */ }
    setAdmin(null)
  }

  return <Ctx.Provider value={{ admin, loading, login, logout }}>{children}</Ctx.Provider>
}

export function useAdminAuth() {
  return useContext(Ctx)
}
