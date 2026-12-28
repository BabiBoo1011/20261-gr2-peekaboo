import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { LogoMark } from '../components/Logo.jsx'

const MIN_PASSWORD = 8 // BR12, kiểm tra lại ở server

// Màn hình đăng nhập và đăng ký (CV6.1, F01, F02; phác thảo ở docs/09)
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { login, register, notice } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', displayName: '', password: '', confirm: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError(null)
    if (isRegister && form.password.length < MIN_PASSWORD) return setError(`Mật khẩu phải có ít nhất ${MIN_PASSWORD} ký tự`)
    if (isRegister && form.password !== form.confirm) return setError('Hai lần nhập mật khẩu không khớp')
    setBusy(true)
    try {
      await (isRegister ? register(form) : login(form))
      // Quay lại trang đang mở trước khi bị yêu cầu đăng nhập
      navigate(location.state?.from ?? '/', { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <form className="auth-card" onSubmit={submit}>
        <h1><LogoMark />Peekaboo</h1>
        <p className="auth-sub">{isRegister ? 'Tạo tài khoản giáo viên' : 'Đăng nhập để soạn bài giảng'}</p>
        {!isRegister && notice && <p className="warning">{notice}</p>}
        <label>
          Email
          <input type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
        </label>
        {isRegister && (
          <label>
            Tên hiển thị
            <input autoComplete="name" required maxLength={100} placeholder="Ví dụ: Cô Lan" value={form.displayName} onChange={set('displayName')} />
          </label>
        )}
        <label>
          Mật khẩu
          <input type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} required
            minLength={isRegister ? MIN_PASSWORD : undefined} value={form.password} onChange={set('password')} />
        </label>
        {isRegister && (
          <label>
            Nhập lại mật khẩu
            <input type="password" autoComplete="new-password" required value={form.confirm} onChange={set('confirm')} />
          </label>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Đang gửi…' : isRegister ? 'Đăng ký' : 'Đăng nhập'}</button>
        <p className="auth-switch">
          {isRegister ? <>Đã có tài khoản? <Link to="/login">Đăng nhập</Link></> : <>Chưa có tài khoản? <Link to="/register">Đăng ký</Link></>}
        </p>
      </form>
    </main>
  )
}
