import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import * as api from '../api/client.js'
import LessonScene from '../scene/LessonScene.jsx'
import useAutosave from '../editor/useAutosave.js'
import ModelPicker from '../editor/ModelPicker.jsx'
import AddSlideModal from '../editor/AddSlideModal.jsx'
import { ConfirmModal } from '../components/Modal.jsx'
import ShareModal from '../components/ShareModal.jsx'
import { allowedPrepositions, changeObjectModel, changePreposition, relayout } from '../../../shared/slideEdit.js'
import { checkRelation } from '../../../shared/layout/relations.js'
import { MAX_SLIDES, PREPOSITIONS } from '../../../shared/constants.js'
import { canSpeak, speak } from '../lib/speech.js'

const SAVE_LABEL = { saved: 'Đã lưu', pending: 'Chưa lưu…', saving: 'Đang lưu…', error: 'Lỗi khi lưu' }
const LAYOUT_NOTE = {
  shrunk: 'Vật đã được thu nhỏ cho vừa chỗ.',
  unreasonable: 'Vật phải thu nhỏ quá nhiều, cảnh có thể trông không hợp lý; nên đổi vật khác.',
  fallback: 'Không đặt được vật theo giới từ này, tạm đặt bên cạnh; nên đổi vật làm mốc.',
}
const MODES = [[null, '🖐 Xoay cảnh'], ['translate', '✥ Di chuyển'], ['rotate', '⟳ Xoay vật'], ['scale', '⤢ Phóng to']]

function SlideList({ slides, currentId, onSelect, onMove, onDelete, onAdd }) {
  const [dragId, setDragId] = useState(null)
  return (
    <aside className="slide-rail" aria-label="Danh sách slide">
      <ol>
        {slides.map((s, i) => (
          <li
            key={s.id}
            className={`${s.id === currentId ? 'active' : ''} ${dragId === s.id ? 'dragging' : ''}`}
            draggable
            onDragStart={(e) => { setDragId(s.id); e.dataTransfer.effectAllowed = 'move' }}
            onDragEnd={() => setDragId(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (dragId && dragId !== s.id) onMove(dragId, i); setDragId(null) }}
          >
            <button type="button" className="slide-thumb" onClick={() => onSelect(s.id)}>
              <span className="slide-no">{i + 1}</span>
              <span className="slide-thumb-text">
                <b>{s.title}</b>
                <small>{s.sentence}</small>
              </span>
            </button>
            <span className="slide-tools">
              <button type="button" className="icon" title="Lên trên" disabled={i === 0} onClick={() => onMove(s.id, i - 1)}>↑</button>
              <button type="button" className="icon" title="Xuống dưới" disabled={i === slides.length - 1} onClick={() => onMove(s.id, i + 1)}>↓</button>
              <button type="button" className="icon" title="Xoá slide" disabled={slides.length <= 1} onClick={() => onDelete(s)}>✕</button>
            </span>
          </li>
        ))}
      </ol>
      <button type="button" className="add-slide" disabled={slides.length >= MAX_SLIDES} onClick={onAdd}
        title={slides.length >= MAX_SLIDES ? `Tối đa ${MAX_SLIDES} slide` : 'Thêm slide'}>
        + Thêm slide
      </button>
    </aside>
  )
}

// Màn hình 3 – Soạn slide (F21–F25, F27): sửa chữ, đổi mô hình, đổi giới từ, chỉnh vị trí vật; mọi thay đổi tự lưu
export default function EditorPage() {
  const { id } = useParams()
  const lessonId = Number(id)
  const navigate = useNavigate()
  const location = useLocation()
  const [lesson, setLesson] = useState(null)
  const [slides, setSlides] = useState([])
  const [library, setLibrary] = useState([]) // mô hình dùng được cho bài mới (không gồm mô hình bị ẩn)
  const [usedModels, setUsedModels] = useState([]) // mô hình bài đang dùng (kể cả đã ẩn, BR08)
  const [currentId, setCurrentId] = useState(null)
  const [selectedKey, setSelectedKey] = useState(null)
  const [mode, setMode] = useState(null)
  const [resetToken, setResetToken] = useState(0)
  const [layoutStatus, setLayoutStatus] = useState({}) // slide id → trạng thái lần sắp xếp gần nhất
  const [loadError, setLoadError] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [dialog, setDialog] = useState(null) // { type: 'model' | 'add' | 'delete' | 'share', ... }
  const [warnings, setWarnings] = useState(location.state?.warnings ?? [])

  const autosave = useAutosave(useCallback((target, fields) => (
    target === 'lesson' ? api.patchLesson(lessonId, fields) : api.patchSlide(lessonId, target, fields)
  ), [lessonId]))

  useEffect(() => {
    Promise.all([api.getLesson(lessonId), api.getModels()])
      .then(([l, lib]) => {
        setLesson(l)
        setSlides(l.slides)
        setUsedModels(l.models)
        setLibrary(lib)
        setCurrentId(l.slides[0]?.id ?? null)
      })
      .catch((err) => setLoadError(err))
  }, [lessonId])

  // Thư viện cho bộ sắp xếp cảnh: mô hình dùng được + mô hình bài đang dùng
  const allModels = useMemo(() => {
    const map = new Map([...usedModels, ...library].map((m) => [m.id, m]))
    return [...map.values()]
  }, [usedModels, library])
  const byId = useMemo(() => new Map(allModels.map((m) => [m.id, m])), [allModels])

  const slide = slides.find((s) => s.id === currentId)

  // Sửa một slide: cập nhật ngay trên màn hình, gom lại để tự lưu. Ô đang bỏ trống (tiêu đề, từ chưa gõ)
  // chỉ giữ trên màn hình, chưa gửi, để server không báo lỗi giữa lúc đang gõ.
  function updateSlide(fields, status) {
    setSlides((list) => list.map((s) => (s.id === currentId ? { ...s, ...fields } : s)))
    const toSave = { ...fields }
    if ('title' in toSave && !toSave.title.trim()) delete toSave.title
    if (toSave.vocabulary) toSave.vocabulary = toSave.vocabulary.filter((w) => w.en.trim()).map((w) => ({ en: w.en, vi: w.vi?.trim() || null }))
    if (Object.keys(toSave).length) autosave.queue(currentId, toSave)
    if (status !== undefined) setLayoutStatus((m) => ({ ...m, [currentId]: status }))
  }

  function updateLesson(fields) {
    setLesson((l) => ({ ...l, ...fields }))
    autosave.queue('lesson', fields)
  }

  // Thao tác làm thay đổi cảnh theo quan hệ (đổi giới từ, đổi mô hình, sắp xếp lại)
  function applyEdit(fn) {
    try {
      const { slide: next, layout } = fn()
      const { title, sentence, sentenceVi, vocabulary, scene } = next
      updateSlide({ title, sentence, sentenceVi, vocabulary, scene }, layout.status)
      setActionError(null)
    } catch (err) {
      setActionError(err.message)
    }
  }

  // Thao tác cấu trúc (thêm, xoá, đổi thứ tự): lưu hết thay đổi đang chờ rồi gọi server ngay
  async function structural(fn) {
    setActionError(null)
    try {
      await autosave.flush()
      await fn()
    } catch (err) {
      setActionError(err.message)
    }
  }

  const moveSlide = (slideId, to) => structural(async () => {
    const ids = slides.map((s) => s.id).filter((x) => x !== slideId)
    ids.splice(Math.max(0, Math.min(to, ids.length)), 0, slideId)
    setSlides(await api.reorderSlides(lessonId, ids))
  })

  async function addSlide(body) {
    await autosave.flush()
    const created = await api.addSlide(lessonId, body)
    setSlides((list) => [...list, created])
    setUsedModels((list) => [...list, ...created.scene.objects.map((o) => byId.get(o.modelId)).filter(Boolean)])
    setCurrentId(created.id)
    setDialog(null)
  }

  const removeSlide = (s) => structural(async () => {
    await api.deleteSlide(lessonId, s.id)
    const rest = slides.filter((x) => x.id !== s.id).map((x, i) => ({ ...x, position: i + 1 }))
    setSlides(rest)
    if (currentId === s.id) setCurrentId(rest[0]?.id ?? null)
    setDialog(null)
  })

  async function leave(to) {
    await autosave.flush()
    navigate(to)
  }

  if (loadError) {
    return (
      <main className="center-message">
        <h1>Không mở được bài giảng</h1>
        <p>{loadError.status === 404 ? 'Bài giảng không tồn tại hoặc không phải của bạn.' : loadError.message}</p>
        <Link to="/">Về danh sách bài giảng</Link>
      </main>
    )
  }
  if (!lesson || !slide) return <p className="loading">Đang tải bài giảng…</p>

  const relation = slide.scene.relations[0]
  const allowed = allowedPrepositions(slide)
  const check = relation ? checkRelation(relation, slide.scene.objects, byId) : null
  const note = LAYOUT_NOTE[layoutStatus[slide.id]]
  const position = slides.indexOf(slide) + 1

  return (
    <div className="editor">
      <header className="editor-bar">
        <button type="button" className="icon" title="Về danh sách bài giảng" onClick={() => leave('/')}>←</button>
        <input className="lesson-title-input" value={lesson.title} maxLength={80} aria-label="Tiêu đề bài giảng"
          onChange={(e) => setLesson((l) => ({ ...l, title: e.target.value }))}
          onBlur={(e) => { const t = e.target.value.trim(); if (t) updateLesson({ title: t }); else setActionError('Tiêu đề bài giảng không được để trống') }} />
        <select value={lesson.grade ?? ''} aria-label="Khối lớp" onChange={(e) => updateLesson({ grade: e.target.value ? Number(e.target.value) : null })}>
          <option value="">Khối lớp</option>
          {[1, 2, 3, 4, 5].map((g) => <option key={g} value={g}>Lớp {g}</option>)}
        </select>
        <span className={`save-state ${autosave.status}`} role="status" title={autosave.error ?? ''}>
          {SAVE_LABEL[autosave.status]}
          {autosave.status === 'error' && <button type="button" onClick={autosave.flush}>Thử lại</button>}
        </span>
        <button type="button" onClick={() => setDialog({ type: 'share' })}>{lesson.shareEnabled ? '🔗 Đang chia sẻ' : 'Chia sẻ'}</button>
        <button type="button" className="primary" onClick={() => leave(`/lessons/${lessonId}/present?slide=${position}`)}>▶ Trình chiếu</button>
      </header>

      {warnings.length > 0 && (
        <div className="banner">
          {warnings.map((w) => <p key={w}>⚠ {w}</p>)}
          <button type="button" className="icon" aria-label="Ẩn cảnh báo" onClick={() => setWarnings([])}>✕</button>
        </div>
      )}

      <div className="editor-body">
        <SlideList
          slides={slides}
          currentId={currentId}
          onSelect={(sid) => { setCurrentId(sid); setSelectedKey(null) }}
          onMove={moveSlide}
          onDelete={(s) => setDialog({ type: 'delete', slide: s })}
          onAdd={() => setDialog({ type: 'add' })}
        />

        <section className="editor-stage">
          <div className="stage-tools" role="toolbar" aria-label="Công cụ cảnh 3D">
            {MODES.map(([m, label]) => (
              <button type="button" key={label} className={mode === m ? 'active' : ''} onClick={() => setMode(m)}>{label}</button>
            ))}
            <span className="spacer" />
            <button type="button" title="Về góc nhìn mặc định" onClick={() => setResetToken((t) => t + 1)}>↺ Góc mặc định</button>
            <button type="button" title="Đặt lại các vật đúng giới từ" onClick={() => applyEdit(() => relayout(slide, allModels))}>Sắp xếp lại</button>
          </div>
          <div className="slide-scene">
            <LessonScene
              scene={slide.scene}
              sceneKey={`${slide.id}`}
              resetToken={resetToken}
              models={allModels}
              selectedKey={selectedKey}
              onSelect={setSelectedKey}
              transformMode={mode}
              onObjectChange={(key, v) => updateSlide({ scene: { ...slide.scene, objects: slide.scene.objects.map((o) => (o.key === key ? { ...o, ...v } : o)) } })}
            />
          </div>
          <p className="muted small">
            {mode ? 'Bấm vào một vật rồi kéo các mũi tên, vòng tròn để chỉnh.' : 'Kéo để xoay cảnh, cuộn để phóng to. Chọn công cụ phía trên để chỉnh vị trí vật.'}
          </p>
          {check && !check.ok && <p className="warning">⚠ Vị trí hiện tại chưa đúng "{relation.relation}". Bấm "Sắp xếp lại" để đặt lại.</p>}
          {note && <p className="warning">⚠ {note}</p>}
          {slide.scene.warnings.map((w) => <p key={w} className="warning">{w}</p>)}
        </section>

        <aside className="editor-props" aria-label="Nội dung slide">
          <label>
            Tiêu đề slide
            <input value={slide.title} maxLength={60} onChange={(e) => updateSlide({ title: e.target.value })} />
          </label>
          <label>
            Câu mẫu
            <span className="with-button">
              <input value={slide.sentence} maxLength={200} onChange={(e) => updateSlide({ sentence: e.target.value })} />
              {canSpeak() && <button type="button" className="icon" title="Nghe câu mẫu" onClick={() => speak(slide.sentence)}>🔊</button>}
            </span>
          </label>
          <label>
            Nghĩa tiếng Việt
            <input value={slide.sentenceVi ?? ''} maxLength={200} placeholder="Chưa có nghĩa, hãy điền" onChange={(e) => updateSlide({ sentenceVi: e.target.value })} />
          </label>

          <fieldset>
            <legend>Từ vựng</legend>
            {slide.vocabulary.map((w, i) => {
              const set = (field) => (e) => updateSlide({ vocabulary: slide.vocabulary.map((x, j) => (j === i ? { ...x, [field]: e.target.value } : x)) })
              return (
                <div className="vocab-row" key={i}>
                  <input value={w.en} maxLength={40} aria-label="Từ tiếng Anh" onChange={set('en')} />
                  <input value={w.vi ?? ''} maxLength={60} aria-label="Nghĩa" placeholder="nghĩa" onChange={set('vi')} />
                  {canSpeak() && <button type="button" className="icon" title="Nghe" onClick={() => speak(w.en)}>🔊</button>}
                  <button type="button" className="icon" title="Bỏ từ này" onClick={() => updateSlide({ vocabulary: slide.vocabulary.filter((_, j) => j !== i) })}>✕</button>
                </div>
              )
            })}
            {slide.vocabulary.length < 12 && (
              <button type="button" className="link" onClick={() => updateSlide({ vocabulary: [...slide.vocabulary, { en: '', vi: '' }] })}>+ Thêm từ</button>
            )}
          </fieldset>

          <fieldset>
            <legend>Vật trong cảnh</legend>
            <ul className="object-list">
              {slide.scene.objects.map((o) => {
                const m = o.modelId && byId.get(o.modelId)
                return (
                  <li key={o.key} className={o.key === selectedKey ? 'active' : ''}>
                    <button type="button" className="object-name" onClick={() => setSelectedKey(o.key)}>
                      {m ? <img src={m.preview} alt="" /> : <span className="warn-icon" title="Chưa có mô hình, đang dùng thẻ chữ">⚠</span>}
                      <span>{o.key}<small>{m ? m.nameVi : 'thẻ chữ thay thế'}{m?.isHidden && ' · mô hình đã ẩn'}</small></span>
                    </button>
                    <button type="button" onClick={() => setDialog({ type: 'model', key: o.key, currentId: o.modelId })}>Đổi mô hình</button>
                  </li>
                )
              })}
            </ul>
          </fieldset>

          {relation && (
            <fieldset>
              <legend>Quan hệ</legend>
              <p className="relation-line">
                <b>{relation.subject}</b>
                <select value={relation.relation} aria-label="Giới từ" onChange={(e) => applyEdit(() => changePreposition(slide, e.target.value, allModels))}>
                  {PREPOSITIONS.map((p) => <option key={p} value={p} disabled={!allowed.includes(p)}>{p}</option>)}
                </select>
                <b>{relation.object}</b>
                {relation.object2 && <> và <b>{relation.object2}</b></>}
              </p>
              <p className="muted small">Đổi giới từ thì cảnh tự sắp xếp lại, câu mẫu và nghĩa đổi theo.</p>
            </fieldset>
          )}
          {actionError && <p className="error">{actionError}</p>}
        </aside>
      </div>

      {dialog?.type === 'model' && (
        <ModelPicker
          title={`Đổi mô hình cho "${dialog.key}"`}
          query={dialog.key}
          library={library}
          currentId={dialog.currentId}
          onPick={(m) => {
            if (m && !usedModels.some((x) => x.id === m.id)) setUsedModels((list) => [...list, m])
            applyEdit(() => changeObjectModel(slide, dialog.key, m, m ? [...allModels, m] : allModels))
            setSelectedKey(null)
            setDialog(null)
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.type === 'add' && <AddSlideModal library={library} onAdd={addSlide} onClose={() => setDialog(null)} />}
      {dialog?.type === 'delete' && (
        <ConfirmModal
          title="Xoá slide?"
          message={`Slide "${dialog.slide.title}" sẽ bị xoá, không khôi phục được.`}
          onConfirm={() => removeSlide(dialog.slide)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.type === 'share' && (
        <ShareModal lesson={lesson} onClose={() => setDialog(null)} onChange={(r) => setLesson((l) => ({ ...l, ...r }))} />
      )}
    </div>
  )
}
