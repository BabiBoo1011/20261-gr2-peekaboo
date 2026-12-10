import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { getLesson, getShared } from '../api/client.js'
import Presenter from '../present/Presenter.jsx'

// Màn hình 4 – Trình chiếu bài giảng của giáo viên (F30) và trang khách xem qua đường liên kết (F32, 4d)
export default function PresentPage({ shared = false }) {
  const { id, code } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [lesson, setLesson] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    ;(shared ? getShared(code) : getLesson(id)).then(setLesson).catch((err) => setError(err))
  }, [shared, code, id])

  // Vào trình chiếu từ nút bấm thì bật toàn màn hình luôn (trình duyệt chỉ cho phép ngay sau thao tác của người dùng)
  useEffect(() => {
    if (!shared && lesson) document.documentElement.requestFullscreen?.().catch(() => {})
    return () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) }
  }, [shared, lesson])

  if (error) {
    return (
      <main className="center-message">
        <h1>Không mở được bài giảng</h1>
        <p>{shared && error.status === 404 ? 'Đường liên kết không đúng hoặc giáo viên đã tắt chia sẻ bài giảng này.' : error.message}</p>
        {shared ? <p className="muted">Hãy hỏi lại giáo viên đường liên kết mới.</p> : <Link to="/">Về danh sách bài giảng</Link>}
      </main>
    )
  }
  if (!lesson) return <p className="loading">Đang tải bài giảng…</p>
  // Thoát: quay lại màn hình vừa mở trình chiếu (danh sách hoặc soạn slide); mở thẳng link thì về trang soạn
  const exit = () => (location.key !== 'default' ? navigate(-1) : navigate(`/lessons/${id}`))
  // Mở từ màn hình soạn thì vào thẳng slide đang soạn; mở từ danh sách hoặc link chia sẻ thì vào slide mở đầu
  const startSlide = Number(search.get('slide') ?? 0) || 0
  return (
    <Presenter
      lesson={lesson}
      models={lesson.models}
      startSlide={startSlide}
      onExit={shared ? undefined : exit}
    />
  )
}
