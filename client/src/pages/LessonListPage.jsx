import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { deleteLesson, listLessons } from '../api/client.js'
import { ConfirmModal } from '../components/Modal.jsx'
import ShareModal from '../components/ShareModal.jsx'
import { timeAgo } from '../lib/format.js'

// Menu ⋮ của một thẻ bài giảng: soạn, trình chiếu, chia sẻ, xoá
function CardMenu({ lesson, onShare, onDelete }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])
  return (
    <div className="menu" ref={ref}>
      <button type="button" className="icon" aria-label={`Thao tác với ${lesson.title}`} aria-expanded={open} onClick={() => setOpen(!open)}>⋮</button>
      {open && (
        <div className="menu-list" role="menu">
          <Link role="menuitem" to={`/lessons/${lesson.id}`}>Mở để soạn</Link>
          <Link role="menuitem" to={`/lessons/${lesson.id}/present`}>Trình chiếu</Link>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); onShare() }}>Chia sẻ</button>
          <button type="button" role="menuitem" className="danger" onClick={() => { setOpen(false); onDelete() }}>Xoá</button>
        </div>
      )}
    </div>
  )
}

// Màn hình 1 – Danh sách bài giảng của giáo viên (F20): xem, tìm, mở, xoá
export default function LessonListPage() {
  const navigate = useNavigate()
  const [lessons, setLessons] = useState(null)
  const [q, setQ] = useState('')
  const [error, setError] = useState(null)
  const [sharing, setSharing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  // Tìm theo tiêu đề: gọi server sau khi ngừng gõ 300 ms
  useEffect(() => {
    const t = setTimeout(() => {
      listLessons(q.trim()).then(setLessons).catch((err) => setError(err.message))
    }, q ? 300 : 0)
    return () => clearTimeout(t)
  }, [q])

  async function confirmDelete() {
    setBusy(true)
    try {
      await deleteLesson(deleting.id)
      setLessons((list) => list.filter((l) => l.id !== deleting.id))
      setDeleting(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const empty = lessons && !lessons.length && !q
  return (
    <main className="page-body">
      <div className="toolbar">
        <h1>Bài giảng của tôi</h1>
        {!empty && <input type="search" className="search" placeholder="Tìm theo tiêu đề…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm bài giảng" />}
        <Link className="button primary" to="/lessons/new">+ Tạo bài giảng</Link>
      </div>
      {error && <p className="error">{error}</p>}
      {!lessons && !error && <p className="loading">Đang tải…</p>}

      {empty && (
        <div className="empty">
          <p className="empty-art" aria-hidden>🧸📦</p>
          <h2>Chưa có bài giảng nào</h2>
          <p className="muted">Mô tả nội dung bài học bằng lời, Peekaboo sẽ tự soạn các slide có cảnh 3D minh hoạ giới từ.</p>
          <Link className="button primary" to="/lessons/new">Tạo bài giảng đầu tiên</Link>
        </div>
      )}
      {lessons && !lessons.length && q && <p className="muted">Không có bài giảng nào có tiêu đề chứa "{q}".</p>}

      {lessons && lessons.length > 0 && (
        <ul className="lesson-grid">
          {lessons.map((l) => (
            <li key={l.id} className="lesson-card">
              <button type="button" className="lesson-cover" onClick={() => navigate(`/lessons/${l.id}`)} aria-label={`Mở ${l.title}`}>
                {l.coverModels.length ? l.coverModels.map((id) => <img key={id} src={`/previews/${id}.png`} alt="" />) : <span aria-hidden>🧩</span>}
              </button>
              <div className="lesson-info">
                <Link to={`/lessons/${l.id}`} className="lesson-title">{l.title}</Link>
                <p className="muted small">
                  {l.grade ? `Lớp ${l.grade} · ` : ''}{l.slideCount} slide · sửa {timeAgo(l.updatedAt)}
                </p>
                {l.shareEnabled && <span className="badge">Đang chia sẻ</span>}
              </div>
              <CardMenu lesson={l} onShare={() => setSharing(l)} onDelete={() => setDeleting(l)} />
            </li>
          ))}
        </ul>
      )}

      {sharing && (
        <ShareModal
          lesson={sharing}
          onClose={() => setSharing(null)}
          onChange={(r) => setLessons((list) => list.map((l) => (l.id === sharing.id ? { ...l, ...r } : l)))}
        />
      )}
      {deleting && (
        <ConfirmModal
          title="Xoá bài giảng?"
          message={`Bài giảng "${deleting.title}" và toàn bộ slide sẽ bị xoá, không khôi phục được. Đường liên kết chia sẻ (nếu có) cũng hết hiệu lực.`}
          busy={busy}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </main>
  )
}
