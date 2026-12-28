import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import * as api from '../api/client.js'
import LessonScene from '../scene/LessonScene.jsx'
import { lessonTopic } from '../scene/Room.jsx'
import useAutosave from '../editor/useAutosave.js'
import ModelPicker from '../editor/ModelPicker.jsx'
import AddSlideModal from '../editor/AddSlideModal.jsx'
import SlideRail from '../editor/SlideRail.jsx'
import LibraryPanel from '../editor/LibraryPanel.jsx'
import { IconLibrary, IconObjects, IconText } from '../editor/icons.jsx'
import { ConfirmModal } from '../components/Modal.jsx'
import ShareModal from '../components/ShareModal.jsx'
import Presenter from '../present/Presenter.jsx'
import SentenceLine from '../present/SentenceLine.jsx'
import { allowedPrepositions, changeObjectModel, changePreposition, relayout } from '../../../shared/slideEdit.js'
import { checkRelation } from '../../../shared/layout/relations.js'
import { PREPOSITIONS } from '../../../shared/constants.js'
import { canSpeak, speak } from '../lib/speech.js'

const SAVE_LABEL = { saved: 'Đã lưu', pending: 'Chưa lưu…', saving: 'Đang lưu…', error: 'Lỗi khi lưu' }
const LAYOUT_NOTE = {
  shrunk: 'Vật đã được thu nhỏ cho vừa chỗ.',
  unreasonable: 'Vật phải thu nhỏ quá nhiều, cảnh có thể trông không hợp lý; nên đổi vật khác.',
  fallback: 'Không đặt được vật theo giới từ này, tạm đặt bên cạnh; nên đổi vật làm mốc.',
}
// Cột công cụ bên trái (như Canva): bấm để mở khung tương ứng, bấm lại mục đang mở để thu khung lại
const PANELS = [['library', 'Thư viện', IconLibrary], ['objects', 'Vật', IconObjects], ['text', 'Chữ', IconText]]
const TOOLS = [['translate', '✥', 'Di chuyển'], ['rotate', '⟳', 'Xoay'], ['scale', '⤢', 'Phóng to, thu nhỏ']]

// Thanh công cụ nổi trên vật đang chọn (như CoSpaces): đổi mô hình, di chuyển, xoay, phóng to (F23, F24)
function ObjectToolbar({ name, mode, onMode, onChange, onClose }) {
  return (
    <span className="object-toolbar" role="toolbar" aria-label={`Công cụ cho ${name}`}>
      <b>{name}</b>
      <button type="button" title="Đổi mô hình khác" onClick={onChange}>⇄ Đổi</button>
      {TOOLS.map(([m, icon, label]) => (
        <button type="button" key={m} title={label} className={mode === m ? 'active' : ''} onClick={() => onMode(mode === m ? null : m)}>{icon}</button>
      ))}
      <button type="button" title="Bỏ chọn" onClick={onClose}>✕</button>
    </span>
  )
}

// Màn hình 3 – Soạn slide (F21–F25, F27): sửa chữ, đổi mô hình, đổi giới từ, chỉnh vị trí vật; mọi thay đổi tự lưu.
// Bố cục kiểu Canva (28/12): thanh màu trên cùng; bên trái là cột công cụ và khung công cụ (thư viện vật, vật trong cảnh,
// nội dung chữ); giữa là slide nổi trên nền xám (cảnh 3D và câu mẫu, đúng cái học sinh thấy); dưới cùng là dải slide.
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
  const [preview, setPreview] = useState(false)
  const [panel, setPanel] = useState('library')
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
  const allModels = useMemo(() => [...new Map([...usedModels, ...library].map((m) => [m.id, m])).values()], [usedModels, library])
  const byId = useMemo(() => new Map(allModels.map((m) => [m.id, m])), [allModels])
  // Phông phòng theo chủ đề của bài, giống khi trình chiếu
  const topic = useMemo(() => lessonTopic(slides, allModels), [slides, allModels])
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
      return true
    } catch (err) {
      setActionError(err.message)
      return false
    }
  }

  // Thay mô hình của một vật (từ thư viện, hộp thoại gợi ý hoặc kéo thả); model = null: dùng thẻ chữ
  function replaceObject(key, model) {
    if (!key) return setActionError('Chọn một vật trong cảnh trước, rồi bấm mô hình để thay')
    if (model && !usedModels.some((x) => x.id === model.id)) setUsedModels((list) => [...list, model])
    if (applyEdit(() => changeObjectModel(slide, key, model, model ? [...allModels, model] : allModels))) {
      setSelectedKey(model ? model.nameEn.toLowerCase() : key)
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
    setSelectedKey(null)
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

  function selectSlide(sid) {
    setCurrentId(sid)
    setSelectedKey(null)
    setMode(null)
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
  const selected = slide.scene.objects.find((o) => o.key === selectedKey)

  return (
    <div className="editor">
      <header className="editor-bar">
        <button type="button" className="bar-btn" title="Về danh sách bài giảng" onClick={() => leave('/')}>← Trang chủ</button>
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
        <span className="spacer" />
        <button type="button" className="bar-btn" onClick={async () => { await autosave.flush(); setPreview(true) }}>👁 Xem như học sinh</button>
        <button type="button" className="bar-btn" onClick={() => setDialog({ type: 'share' })}>{lesson.shareEnabled ? '🔗 Đang chia sẻ' : 'Chia sẻ'}</button>
        <button type="button" className="bar-cta" onClick={() => leave(`/lessons/${lessonId}/present?slide=${position}`)}>▶ Trình chiếu</button>
      </header>

      {warnings.length > 0 && (
        <div className="banner">
          {warnings.map((w) => <p key={w}>⚠ {w}</p>)}
          <button type="button" className="icon" aria-label="Ẩn cảnh báo" onClick={() => setWarnings([])}>✕</button>
        </div>
      )}

      <div className={`editor-body ${panel ? '' : 'panel-closed'}`}>
        <nav className="tool-rail" aria-label="Công cụ">
          {PANELS.map(([key, label, Icon]) => (
            <button type="button" key={key} className={panel === key ? 'active' : ''} aria-pressed={panel === key}
              onClick={() => setPanel(panel === key ? null : key)}>
              <Icon /><span>{label}</span>
            </button>
          ))}
        </nav>

        {panel && (
          <aside className="tool-panel" aria-label={PANELS.find(([k]) => k === panel)[1]}>
            {panel === 'library' && (
              <>
                <h2>Thư viện vật</h2>
                <LibraryPanel library={library} selectedKey={selectedKey} onPick={(m) => replaceObject(selectedKey, m)} />
              </>
            )}
            {panel === 'objects' && (
              <>
                <h2>Vật trong cảnh</h2>
            <ul className="object-list">
              {slide.scene.objects.map((o) => {
                const m = o.modelId && byId.get(o.modelId)
                return (
                  <li key={o.key} className={o.key === selectedKey ? 'active' : ''}>
                    <button type="button" className="object-name" onClick={() => setSelectedKey(o.key)}>
                      {m ? <img src={m.preview} alt="" /> : <span className="warn-icon" title="Chưa có mô hình, đang dùng thẻ chữ">⚠</span>}
                      <span>{o.key}<small>{m ? m.nameVi : 'thẻ chữ thay thế'}{m?.isHidden && ' · mô hình đã ẩn'}</small></span>
                    </button>
                    <button type="button" onClick={() => setDialog({ type: 'model', key: o.key, currentId: o.modelId })}>Đổi</button>
                  </li>
                )
              })}
            </ul>
              </>
            )}
            {panel === 'text' && (
              <>
                <h2>Nội dung chữ</h2>
            <label>
              Tiêu đề slide
              <input value={slide.title} maxLength={60} onChange={(e) => updateSlide({ title: e.target.value })} />
            </label>
            <label>
              Câu mẫu
              <input value={slide.sentence} maxLength={200} onChange={(e) => updateSlide({ sentence: e.target.value })} />
            </label>
            <label>
              Nghĩa tiếng Việt
              <input value={slide.sentenceVi ?? ''} maxLength={200} placeholder="Chưa có nghĩa, hãy điền" onChange={(e) => updateSlide({ sentenceVi: e.target.value })} />
            </label>
            <div className="field-label">Từ vựng</div>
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
              </>
            )}
          </aside>
        )}

        <section className="workspace">
          <div className="canvas-area">
            <div className="slide-page">
              <div className="slide-scene stage-bg">
                <LessonScene
                  variant="stage"
                  showGrid={Boolean(mode)}
                  scene={slide.scene}
                  room={{ topic, word: slide.scene.relations[0]?.relation }}
                  sceneKey={`${slide.id}`}
                  resetToken={resetToken}
                  models={allModels}
                  selectedKey={selectedKey}
                  onSelect={(k) => { setSelectedKey(k); if (!k) setMode(null) }}
                  bubble={selected && (
                    <ObjectToolbar
                      name={selected.key}
                      mode={mode}
                      onMode={setMode}
                      onChange={() => setDialog({ type: 'model', key: selected.key, currentId: selected.modelId })}
                      onClose={() => { setSelectedKey(null); setMode(null) }}
                    />
                  )}
                  transformMode={mode}
                  onObjectChange={(key, v) => updateSlide({ scene: { ...slide.scene, objects: slide.scene.objects.map((o) => (o.key === key ? { ...o, ...v } : o)) } })}
                  onDropModel={(modelId, key) => (key
                    ? replaceObject(key, library.find((m) => m.id === modelId))
                    : setActionError('Thả mô hình lên đúng một vật trong cảnh để thay vật đó'))}
                />
                <div className="scene-corner">
                  <button type="button" title="Về góc nhìn mặc định" onClick={() => setResetToken((t) => t + 1)}>↺ Góc mặc định</button>
                  <button type="button" title="Đặt lại các vật đúng giới từ" onClick={() => applyEdit(() => relayout(slide, allModels))}>Sắp xếp lại</button>
                </div>
                {!selected && <p className="scene-hint">Bấm vào một vật để đổi mô hình, di chuyển, xoay</p>}
              </div>
              <div className="sentence-card">
                <p className="sentence-big">
                  <SentenceLine sentence={slide.sentence || '…'} relation={relation} onWord={(p) => { speak(p.text); if (p.key) setSelectedKey(p.key) }} />
                  {canSpeak() && <button type="button" className="icon" title="Nghe câu mẫu" onClick={() => speak(slide.sentence)}>🔊</button>}
                </p>
                {slide.sentenceVi && <p className="muted">{slide.sentenceVi}</p>}
                {relation && (
                  <div className="prep-row" role="group" aria-label="Đổi giới từ">
                    {PREPOSITIONS.map((p) => (
                      <button type="button" key={p} className={p === relation.relation ? 'active' : ''} disabled={!allowed.includes(p)}
                        title={allowed.includes(p) ? `Đổi sang "${p}": cảnh tự sắp xếp lại, câu mẫu đổi theo` : 'between cần 3 vật'}
                        onClick={() => p !== relation.relation && applyEdit(() => changePreposition(slide, p, allModels))}>
                        {p}
                      </button>
                    ))}
                  </div>
                )}
                {check && !check.ok && <p className="warning">⚠ Vị trí hiện tại chưa đúng "{relation.relation}". Bấm "Sắp xếp lại" để đặt lại.</p>}
                {note && <p className="warning">⚠ {note}</p>}
                {slide.scene.warnings.map((w) => <p key={w} className="warning">{w}</p>)}
                {actionError && <p className="error">{actionError}</p>}
              </div>
            </div>
          </div>
          <div className="page-strip">
            <SlideRail
              slides={slides}
              currentId={currentId}
              byId={byId}
              onSelect={selectSlide}
              onMove={moveSlide}
              onDelete={(s) => setDialog({ type: 'delete', slide: s })}
              onAdd={() => setDialog({ type: 'add' })}
            />
          </div>
        </section>
      </div>

      {preview && (
        <div className="preview-overlay">
          <Presenter
            lesson={{ ...lesson, slides }}
            models={allModels}
            startSlide={position}
            onExit={() => setPreview(false)}
          />
        </div>
      )}

      {dialog?.type === 'model' && (
        <ModelPicker
          title={`Đổi mô hình cho "${dialog.key}"`}
          query={dialog.key}
          library={library}
          currentId={dialog.currentId}
          onPick={(m) => { replaceObject(dialog.key, m); setDialog(null) }}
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
