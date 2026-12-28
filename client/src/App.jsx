import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router'
import { useAuth } from './auth/AuthContext.jsx'
import Logo from './components/Logo.jsx'
import AuthPage from './pages/AuthPage.jsx'
import LessonListPage from './pages/LessonListPage.jsx'
import CreateLessonPage from './pages/CreateLessonPage.jsx'
import EditorPage from './pages/EditorPage.jsx'
import PresentPage from './pages/PresentPage.jsx'
import LibraryPage from './pages/LibraryPage.jsx'

// Các màn hình và quyền xem (docs/09, mục 1). Client chỉ ẩn, chặn màn hình; quyền thật kiểm tra ở server (NFR03).
// Không dùng đường dẫn /models, /previews: đó là tệp mô hình và ảnh trên server.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<GuestOnly><AuthPage key="login" mode="login" /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><AuthPage key="register" mode="register" /></GuestOnly>} />
      {/* Khách xem bài giảng qua đường liên kết, không cần đăng nhập (F32) */}
      <Route path="/s/:code" element={<PresentPage shared />} />

      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<Home />} />
        <Route path="lessons/new" element={<RequireRole role="TEACHER"><CreateLessonPage /></RequireRole>} />
        <Route path="library" element={<LibraryPage />} />
      </Route>
      {/* Màn hình soạn có thanh riêng, trình chiếu không có thanh (docs/09, mục 1) */}
      <Route path="/lessons/:id" element={<RequireAuth><RequireRole role="TEACHER"><EditorPage /></RequireRole></RequireAuth>} />
      <Route path="/lessons/:id/present" element={<RequireAuth><RequireRole role="TEACHER"><PresentPage /></RequireRole></RequireAuth>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

const ROLE_LABEL = { TEACHER: 'Giáo viên', SYSTEM_ADMIN: 'Quản trị viên' }

// Thanh trên cùng dùng chung: logo, menu theo vai trò, tên tài khoản, đăng xuất
function Layout() {
  const { user, logout } = useAuth()
  const links = user.role === 'TEACHER' ? [['/', 'Bài giảng'], ['/library', 'Thư viện']] : [['/library', 'Thư viện']]
  return (
    <div className="app">
      <nav className="tabs">
        <Link to="/" className="logo-link" aria-label="Peekaboo – về trang chủ"><Logo /></Link>
        {links.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
        <span className="user">
          <span className="avatar" aria-hidden>{user.displayName.trim().split(/s+/).pop()?.[0]?.toUpperCase()}</span>
          <span>{user.displayName}<small>{ROLE_LABEL[user.role]}</small></span>
          <button type="button" className="icon" onClick={logout}>Đăng xuất</button>
        </span>
      </nav>
      <Outlet />
    </div>
  )
}

// Trang chủ theo vai trò: giáo viên thấy danh sách bài giảng, quản trị viên vào thư viện
function Home() {
  const { user } = useAuth()
  return user.role === 'TEACHER' ? <LessonListPage /> : <Navigate to="/library" replace />
}

function RequireAuth({ children }) {
  const { user, checking } = useAuth()
  const location = useLocation()
  if (checking) return <p className="loading">Đang tải…</p>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return children
}

function RequireRole({ role, children }) {
  const { user } = useAuth()
  return user.role === role ? children : <Navigate to="/" replace />
}

// Đã đăng nhập thì không cần vào trang đăng nhập, đăng ký nữa
function GuestOnly({ children }) {
  const { user, checking } = useAuth()
  if (checking) return <p className="loading">Đang tải…</p>
  return user ? <Navigate to="/" replace /> : children
}
