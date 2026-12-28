import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { getGenerationJob, startGeneration } from '../api/client.js'
import { PREPOSITIONS } from '../../../shared/constants.js'

const SUGGESTIONS = [
  'Bài học về in, on, under cho lớp 3, dùng đồ vật trong lớp học',
  'Giới từ behind, in front of, next to với các con vật',
  'Ôn tập đủ 7 giới từ với đồ chơi cho lớp 4',
  'Bài học về between và next to trong phòng khách',
]
const STEPS = [['outline', 'Sinh dàn ý'], ['retrieval', 'Tìm mô hình 3D'], ['layout', 'Dựng cảnh 3D']]
const ESTIMATE_S = 60 // NFR01: khoảng 60 giây cho một bài

// Màn hình 2 – Tạo bài giảng (F10, F14): 2a nhập mô tả → 2b đang sinh → tự chuyển sang soạn slide; 2c lỗi
export default function CreateLessonPage() {
  const navigate = useNavigate()
  const location = useLocation()
  // Mô tả gõ sẵn ở ô "Hôm nay cô dạy gì?" trên trang chủ
  const [form, setForm] = useState({ request: location.state?.request ?? '', grade: '3', slideCount: '5' })
  const [job, setJob] = useState(null)
  const [error, setError] = useState(null)
  const timer = useRef(null)

  useEffect(() => () => clearInterval(timer.current), [])

  async function submit(e) {
    e?.preventDefault()
    clearInterval(timer.current)
    setError(null)
    setJob({ status: 'running', step: 'outline', elapsedMs: 0 })
    try {
      const { jobId } = await startGeneration(form)
      // Hỏi lại trạng thái mỗi giây (docs/03, mục 2.2)
      timer.current = setInterval(async () => {
        try {
          const j = await getGenerationJob(jobId)
          setJob(j)
          if (j.status === 'done') {
            clearInterval(timer.current)
            navigate(`/lessons/${j.result.lessonId}`, { state: { warnings: j.result.warnings } })
          } else if (j.status === 'failed') {
            clearInterval(timer.current)
          }
        } catch (err) {
          clearInterval(timer.current)
          setJob(null)
          setError(err.message)
        }
      }, 1000)
    } catch (err) {
      setJob(null)
      setError(err.message)
    }
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  // 2b. Đang sinh
  if (job?.status === 'running' || job?.status === 'done') {
    const at = STEPS.findIndex(([k]) => k === job.step)
    const seconds = Math.round(job.elapsedMs / 1000)
    return (
      <main className="page-body narrow">
        <h1>Đang soạn bài giảng…</h1>
        <p className="muted">"{form.request}"</p>
        <ol className="steps">
          {STEPS.map(([key, label], i) => {
            const state = job.status === 'done' || i < at ? 'done' : i === at ? 'running' : 'waiting'
            return <li key={key} className={state}><span aria-hidden>{state === 'done' ? '✓' : state === 'running' ? '⏳' : '○'}</span> {label}</li>
          })}
        </ol>
        <div className="progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(95, (seconds / ESTIMATE_S) * 100)}>
          <div style={{ width: `${Math.min(95, (seconds / ESTIMATE_S) * 100)}%` }} />
        </div>
        <p className="muted small">{seconds} giây · thường mất 30–60 giây. Sinh xong sẽ tự mở màn hình soạn slide.</p>
      </main>
    )
  }

  // 2c. Lỗi
  if (job?.status === 'failed') {
    return (
      <main className="page-body narrow">
        <h1>Chưa sinh được bài giảng</h1>
        <p className="error">{job.error}</p>
        <p className="muted">
          Hãy viết mô tả rõ hơn: nêu giới từ cần dạy và loại đồ vật, con vật. Peekaboo hỗ trợ 7 giới từ: {PREPOSITIONS.join(', ')}.
        </p>
        <div className="row">
          <button type="button" onClick={() => setJob(null)}>Sửa mô tả</button>
          <button type="button" className="primary" onClick={submit}>Thử lại</button>
        </div>
      </main>
    )
  }

  // 2a. Nhập mô tả
  return (
    <main className="page-body narrow">
      <p><Link to="/">← Danh sách bài giảng</Link></p>
      <h1>Tạo bài giảng</h1>
      <form className="create-form" onSubmit={submit}>
        <label>
          Mô tả nội dung bài học
          <textarea rows={4} maxLength={1000} required placeholder="Ví dụ: Bài học về in, on, under cho lớp 3, dùng đồ vật trong lớp học"
            value={form.request} onChange={set('request')} />
        </label>
        <div className="suggestions">
          <span className="muted small">Gợi ý:</span>
          {SUGGESTIONS.map((s) => <button type="button" key={s} className="chip" onClick={() => setForm({ ...form, request: s })}>{s}</button>)}
        </div>
        <div className="row">
          <label>
            Khối lớp
            <select value={form.grade} onChange={set('grade')}>
              {[1, 2, 3, 4, 5].map((g) => <option key={g} value={g}>Lớp {g}</option>)}
            </select>
          </label>
          <label>
            Số slide
            <input type="number" min="1" max="10" required value={form.slideCount} onChange={set('slideCount')} />
          </label>
        </div>
        {error && <p className="error">{error}</p>}
        <button type="submit" className="primary" disabled={!form.request.trim()}>Tạo bài giảng</button>
      </form>
    </main>
  )
}
