import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as api from '../api/client.js'

// Trạng thái đăng nhập dùng chung cho cả ứng dụng (CV6.1, F01, F02)
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // user: null khi chưa đăng nhập; checking: đang hỏi server token cũ còn dùng được không
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(() => Boolean(api.getToken()))
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    if (!api.getToken()) return
    api.getMe()
      .then(({ user }) => setUser(user))
      .catch(() => api.setToken(null))
      .finally(() => setChecking(false))
  }, [])

  // Server báo token hết hạn hoặc tài khoản bị khoá
  useEffect(() => {
    const onExpired = (e) => {
      api.setToken(null)
      setUser(null)
      setNotice(e.detail ?? 'Phiên đăng nhập đã hết, hãy đăng nhập lại')
    }
    window.addEventListener(api.AUTH_EXPIRED, onExpired)
    return () => window.removeEventListener(api.AUTH_EXPIRED, onExpired)
  }, [])

  const start = useCallback(({ token, user }) => {
    api.setToken(token)
    setUser(user)
    setNotice(null)
  }, [])

  const value = useMemo(() => ({
    user,
    checking,
    notice,
    login: async (form) => start(await api.login(form)),
    register: async (form) => start(await api.register(form)),
    // Đăng xuất: chỉ cần xoá token ở client (NFR03)
    logout: () => {
      api.setToken(null)
      setUser(null)
    },
  }), [user, checking, notice, start])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
