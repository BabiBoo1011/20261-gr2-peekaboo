import { useCallback, useEffect, useMemo, useState } from 'react'
import LessonScene from '../scene/LessonScene.jsx'
import { allowedPrepositions, changePreposition, quizRound } from '../../../shared/slideEdit.js'
import { PREPOSITIONS } from '../../../shared/constants.js'
import { canSpeak, speak } from '../lib/speech.js'

const FALLBACK_NOTE = {
  fallback: 'Không đặt được vật theo giới từ này với hai vật hiện có, tạm đặt bên cạnh.',
  unreasonable: 'Vật phải thu nhỏ quá nhiều, cảnh có thể trông không hợp lý.',
}

// Bong bóng khi bấm vào vật (F34): từ tiếng Anh, nghĩa tiếng Việt, nút phát âm
function WordBubble({ en, vi }) {
  return (
    <>
      <b>{en}</b>
      {vi && <span>{vi}</span>}
      {canSpeak() && <button type="button" title="Nghe phát âm" onClick={() => speak(en)}>🔊</button>}
    </>
  )
}

/**
 * Trình chiếu một bài giảng (F30) và các tương tác với cảnh (F33–F36, F27). Dùng chung cho giáo viên
 * (màn hình 4) và khách xem qua đường liên kết (F32). Đổi giới từ, đố vui chỉ đổi trên màn hình, không lưu.
 * lesson: { title, slides }; models: thông tin các mô hình dùng trong bài; onExit: thoát trình chiếu
 */
export default function Presenter({ lesson, models, onExit, startIndex = 0 }) {
  const [index, setIndex] = useState(Math.min(startIndex, lesson.slides.length - 1))
  const [changed, setChanged] = useState({}) // slide id → { slide, status } sau khi đổi giới từ
  const [quiz, setQuiz] = useState(null) // { scene, answer, options, picked }
  const [selectedKey, setSelectedKey] = useState(null)
  const [resetToken, setResetToken] = useState(0)
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement))

  const original = lesson.slides[index]
  const current = changed[original.id]?.slide ?? original
  const status = changed[original.id]?.status
  const relation = current.scene.relations[0]
  const scene = quiz?.scene ?? current.scene
  const allowed = useMemo(() => allowedPrepositions(original), [original])

  const go = useCallback((delta) => {
    setIndex((i) => Math.max(0, Math.min(lesson.slides.length - 1, i + delta)))
    setQuiz(null)
    setSelectedKey(null)
  }, [lesson.slides.length])

  // Chuyển slide bằng bàn phím; Esc khi không ở chế độ toàn màn hình thì thoát (F30)
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select')) return
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(1) }
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1) }
      else if (e.key === 'Escape' && !document.fullscreenElement) onExit?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onExit])

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }

  // Đổi giới từ (F35): vật trượt tới chỗ mới, câu mẫu và nghĩa đổi theo
  function pickPreposition(p) {
    setQuiz(null)
    setSelectedKey(null)
    if (p === original.scene.relations[0].relation) {
      setChanged((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k !== String(original.id))))
      return
    }
    const { slide, layout } = changePreposition(original, p, models)
    setChanged((c) => ({ ...c, [original.id]: { slide, status: layout.status } }))
  }

  // Đố vui vị trí (F36)
  function nextQuiz() {
    setSelectedKey(null)
    const q = quizRound(original, models)
    setQuiz(q ? { ...q, picked: null } : { empty: true })
  }

  const wordOf = (key) => {
    const o = scene.objects.find((x) => x.key === key)
    const m = o?.modelId && models.find((x) => x.id === o.modelId)
    const vocab = current.vocabulary.find((w) => w.en.toLowerCase() === key.toLowerCase())
    return { en: key, vi: vocab?.vi ?? m?.nameVi ?? null }
  }

  return (
    <div className="presenter">
      <div className="presenter-stage">
        <LessonScene
          scene={quiz?.empty ? current.scene : scene}
          sceneKey={`${original.id}`}
          resetToken={resetToken}
          models={models}
          selectedKey={selectedKey}
          onSelect={setSelectedKey}
          bubble={selectedKey && <WordBubble {...wordOf(selectedKey)} />}
        />
      </div>

      <div className="presenter-top">
        <span className="presenter-title">{lesson.title}</span>
        <button type="button" title="Về góc nhìn mặc định" onClick={() => setResetToken((t) => t + 1)}>↺</button>
        <button type="button" title={fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'} onClick={toggleFullscreen}>{fullscreen ? '🗗' : '⛶'}</button>
        {onExit && <button type="button" title="Thoát trình chiếu (Esc)" onClick={onExit}>✕</button>}
      </div>

      <div className="presenter-panel">
        {quiz && !quiz.empty ? (
          <div className="quiz">
            <p className="quiz-q">Vật đang ở đâu? Chọn câu đúng:</p>
            <div className="quiz-options">
              {quiz.options.map((o) => {
                const state = quiz.picked && (o === quiz.answer ? 'right' : o === quiz.picked ? 'wrong' : '')
                return (
                  <button type="button" key={o} className={state || ''} disabled={Boolean(quiz.picked)} onClick={() => setQuiz({ ...quiz, picked: o })}>
                    {o}
                  </button>
                )
              })}
            </div>
            {quiz.picked && <p className={`quiz-result ${quiz.picked === quiz.answer ? 'right' : 'wrong'}`}>{quiz.picked === quiz.answer ? '🎉 Đúng rồi!' : `Chưa đúng. Đáp án: ${quiz.answer}`}</p>}
            <div className="quiz-actions">
              <button type="button" onClick={nextQuiz}>Câu khác</button>
              <button type="button" onClick={() => setQuiz(null)}>Thoát đố vui</button>
            </div>
          </div>
        ) : (
          <>
            <p className="presenter-sentence">
              {current.sentence}
              {canSpeak() && <button type="button" title="Nghe câu mẫu" onClick={() => speak(current.sentence)}>🔊</button>}
            </p>
            {current.sentenceVi && <p className="presenter-vi">{current.sentenceVi}</p>}
            {quiz?.empty && <p className="warning">Slide này chưa đủ vật để đố vui.</p>}
            {FALLBACK_NOTE[status] && <p className="warning">⚠ {FALLBACK_NOTE[status]}</p>}
            {relation && (
              <div className="prepositions" role="group" aria-label="Đổi giới từ">
                {PREPOSITIONS.map((p) => (
                  <button type="button" key={p} className={p === relation.relation ? 'active' : ''} disabled={!allowed.includes(p)}
                    title={allowed.includes(p) ? `Đổi sang "${p}"` : 'between cần 3 vật'} onClick={() => pickPreposition(p)}>
                    {p}
                  </button>
                ))}
                <button type="button" className="quiz-start" onClick={nextQuiz}>Đố vui</button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="presenter-nav">
        <button type="button" title="Slide trước (←)" disabled={index === 0} onClick={() => go(-1)}>‹</button>
        <span>{index + 1} / {lesson.slides.length}</span>
        <button type="button" title="Slide sau (→)" disabled={index === lesson.slides.length - 1} onClick={() => go(1)}>›</button>
      </div>
    </div>
  )
}
