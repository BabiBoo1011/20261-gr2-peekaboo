import { useEffect, useRef, useState } from 'react'
import { getGenerationJob, startGeneration } from '../api/client.js'
import LessonScene from '../scene/LessonScene.jsx'

const STEPS = { outline: 'Đang sinh dàn ý', retrieval: 'Đang tìm mô hình 3D', layout: 'Đang sắp xếp cảnh', done: 'Xong' }
const STATUS = {
  ok: null,
  shrunk: 'đã thu nhỏ vật',
  unreasonable: 'cảnh không hợp lý',
  fallback: 'không đặt được, tạm đặt bên cạnh',
}

// Trang thử sinh bài (CV5.10, mốc M4): nhập mô tả → theo dõi tiến trình → xem từng slide có cảnh 3D.
// Giao diện đầy đủ (đăng nhập, lưu, sửa, trình chiếu) làm ở giai đoạn 6.
export default function GeneratePage() {
  const [form, setForm] = useState({ request: 'Bài học về in, on, under cho lớp 3', grade: '3', slideCount: '3' })
  const [job, setJob] = useState(null)
  const [error, setError] = useState(null)
  const [current, setCurrent] = useState(0)
  const timer = useRef(null)

  useEffect(() => () => clearInterval(timer.current), [])

  async function submit(e) {
    e.preventDefault()
    clearInterval(timer.current)
    setError(null)
    setJob({ status: 'running', step: 'outline', elapsedMs: 0 })
    setCurrent(0)
    try {
      const { jobId } = await startGeneration(form)
      // Hỏi lại trạng thái mỗi giây (docs/03, mục 2.2)
      timer.current = setInterval(async () => {
        try {
          const j = await getGenerationJob(jobId)
          setJob(j)
          if (j.status !== 'running') clearInterval(timer.current)
        } catch (err) {
          clearInterval(timer.current)
          setError(err.message)
        }
      }, 1000)
    } catch (err) {
      setJob(null)
      setError(err.message)
    }
  }

  const running = job?.status === 'running'
  const lesson = job?.result?.lesson
  const slide = lesson?.slides[current]

  return (
    <div className="generate">
      <form className="generate-form" onSubmit={submit}>
        <label className="grow">
          Mô tả bài giảng
          <input value={form.request} maxLength={1000} onChange={(e) => setForm({ ...form, request: e.target.value })} />
        </label>
        <label>
          Khối lớp
          <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })}>
            {[1, 2, 3, 4, 5].map((g) => <option key={g} value={g}>Lớp {g}</option>)}
          </select>
        </label>
        <label>
          Số slide
          <input type="number" min="1" max="10" value={form.slideCount} onChange={(e) => setForm({ ...form, slideCount: e.target.value })} />
        </label>
        <button type="submit" disabled={running || !form.request.trim()}>{running ? 'Đang sinh…' : 'Sinh bài giảng'}</button>
      </form>

      {error && <p className="error">{error}</p>}
      {job && (
        <p className={`progress ${job.status}`}>
          {job.status === 'failed' ? `Không sinh được bài giảng: ${job.error}` : STEPS[job.step]}
          {' · '}{(job.elapsedMs / 1000).toFixed(0)} giây
        </p>
      )}

      {lesson && slide && (
        <section className="lesson">
          <nav className="slide-list">
            <h2>{lesson.title}</h2>
            {lesson.slides.map((s, i) => (
              <button key={s.position} className={i === current ? 'active' : ''} onClick={() => setCurrent(i)}>
                {s.position}. {s.title}
              </button>
            ))}
            {job.result.warnings?.map((w) => <p key={w} className="warning">⚠ {w}</p>)}
          </nav>
          <div className="slide">
            <div className="slide-scene">
              <LessonScene sceneKey={`${job.result.timings.totalMs}-${current}`} scene={slide.scene} />
            </div>
            <div className="slide-text">
              <p className="sentence">{slide.sentence}</p>
              <p className="sentence-vi">{slide.sentenceVi}</p>
              <ul className="vocabulary">
                {slide.vocabulary.map((w) => <li key={w.en}><b>{w.en}</b> {w.vi ?? '?'}</li>)}
              </ul>
              {STATUS[slide.layout.status] && <p className="warning">⚠ {STATUS[slide.layout.status]}</p>}
              {slide.scene.warnings.map((w) => <p key={w} className="warning">{w}</p>)}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
