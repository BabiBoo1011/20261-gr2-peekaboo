import { useCallback, useEffect, useMemo, useState } from 'react'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/800.css'
import LessonScene from '../scene/LessonScene.jsx'
import { allowedPrepositions, changePreposition, quizRound } from '../../../shared/slideEdit.js'
import { PREPOSITIONS } from '../../../shared/constants.js'
import { PREPOSITION_VI } from '../../../shared/vietnamese.js'
import { canSpeak, speak } from '../lib/speech.js'
import SentenceLine from './SentenceLine.jsx'
import { CoverSlide, SummarySlide } from './LessonExtras.jsx'
import VoicePicker from './VoicePicker.jsx'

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

// Hàng từ vựng của slide, kèm ảnh vật (nếu từ là một vật trong cảnh) và nghĩa; bấm để nghe, chọn vật
function VocabRow({ slide, models, onPick }) {
  const byId = new Map(models.map((m) => [m.id, m]))
  return (
    <div className="vocab-row-present">
      {slide.vocabulary.map((w) => {
        const o = slide.scene.objects.find((x) => x.key.toLowerCase() === w.en.toLowerCase())
        const m = o?.modelId && byId.get(o.modelId)
        const isPrep = PREPOSITIONS.includes(w.en.toLowerCase())
        return (
          <button type="button" key={w.en} className={`vocab-chip ${isPrep ? 'prep' : ''}`} onClick={() => onPick(w, o)}>
            {m && <img src={m.preview} alt="" />}
            <b>{w.en}</b>
            {(w.vi ?? (isPrep && PREPOSITION_VI[w.en])) && <small>{w.vi ?? PREPOSITION_VI[w.en]}</small>}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Trình chiếu một bài giảng (F30) và các tương tác với cảnh (F33–F36, F27). Dùng chung cho giáo viên
 * (màn hình 4) và khách xem qua đường liên kết (F32). Đổi giới từ, đố vui chỉ đổi trên màn hình, không lưu.
 * Trước các slide có slide mở đầu, sau cùng có slide tổng kết (chỉ khi trình chiếu, không lưu trong CSDL).
 * lesson: { title, grade, slides }; models: thông tin các mô hình dùng trong bài; onExit: thoát trình chiếu
 * startSlide: số thứ tự slide muốn mở (1 = slide đầu của bài); 0 = slide mở đầu
 */
export default function Presenter({ lesson, models, onExit, startSlide = 0 }) {
  const count = lesson.slides.length
  const last = count + 1 // 0: mở đầu, 1..count: slide của bài, count + 1: tổng kết
  const [index, setIndex] = useState(Math.max(0, Math.min(startSlide, count)))
  const [changed, setChanged] = useState({}) // slide id → { slide, status } sau khi đổi giới từ
  const [quiz, setQuiz] = useState(null) // { scene, answer, options, picked }
  const [quizAll, setQuizAll] = useState(null) // đố vui cả bài: { right, total }
  const [selectedKey, setSelectedKey] = useState(null)
  const [resetToken, setResetToken] = useState(0)
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement))

  const slideIndex = Math.max(0, Math.min(count - 1, index - 1)) // slide của bài đang hiện (hoặc gần nhất)
  const original = lesson.slides[slideIndex]
  const current = changed[original.id]?.slide ?? original
  const status = changed[original.id]?.status
  const relation = current.scene.relations[0]
  const scene = quiz?.scene ?? current.scene
  const allowed = useMemo(() => allowedPrepositions(original), [original])
  const isCover = index === 0
  const isSummary = index === last

  const goTo = useCallback((i) => {
    setIndex(Math.max(0, Math.min(last, i)))
    setQuiz(null)
    setQuizAll(null)
    setSelectedKey(null)
  }, [last])
  const go = useCallback((delta) => goTo(index + delta), [goTo, index])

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

  // Đố vui vị trí (F36) trên slide đang xem
  function nextQuiz() {
    setSelectedKey(null)
    const q = quizRound(original, models)
    setQuiz(q ? { ...q, picked: null } : { empty: true })
  }

  // Đố vui cả bài (slide tổng kết): mỗi câu lấy ngẫu nhiên một slide của bài
  function nextQuizAll(score = { right: 0, total: 0 }) {
    for (let tries = 0; tries < 10; tries++) {
      const i = Math.floor(Math.random() * count)
      const q = quizRound(lesson.slides[i], models)
      if (!q) continue
      setIndex(i + 1)
      setSelectedKey(null)
      setQuiz({ ...q, picked: null })
      setQuizAll(score)
      return
    }
  }

  function answer(o) {
    setQuiz({ ...quiz, picked: o })
    if (o === quiz.answer) speak(o)
    if (quizAll) setQuizAll({ right: quizAll.right + (o === quiz.answer ? 1 : 0), total: quizAll.total + 1 })
  }

  const wordOf = (key) => {
    const o = scene.objects.find((x) => x.key === key)
    const m = o?.modelId && models.find((x) => x.id === o.modelId)
    const vocab = current.vocabulary.find((w) => w.en.toLowerCase() === key.toLowerCase())
    return { en: key, vi: vocab?.vi ?? m?.nameVi ?? null }
  }

  // Bấm một từ trong câu hoặc trong hàng từ vựng: đọc từ đó, chọn vật tương ứng trong cảnh
  const onWord = (text, key) => {
    speak(text)
    if (key && scene.objects.some((o) => o.key === key)) setSelectedKey(key)
  }

  return (
    <div className="presenter">
      <div className="presenter-stage">
        <LessonScene
          variant="stage"
          scene={quiz?.empty ? current.scene : scene}
          sceneKey={`${original.id}`}
          resetToken={resetToken}
          models={models}
          selectedKey={selectedKey}
          onSelect={setSelectedKey}
          bubble={selectedKey && <WordBubble {...wordOf(selectedKey)} />}
        />
      </div>

      {isCover && <CoverSlide lesson={lesson} models={models} onStart={() => goTo(1)} />}
      {isSummary && (
        <SummarySlide lesson={lesson} models={models} onOpen={(i) => goTo(i + 1)} onQuizAll={() => nextQuizAll()} onRestart={() => goTo(0)} />
      )}

      <div className="presenter-top">
        <span className="presenter-title">{lesson.title}{!isCover && !isSummary && <small> · {current.title}</small>}</span>
        {!isCover && !isSummary && <button type="button" className="round" title="Về góc nhìn mặc định" onClick={() => setResetToken((t) => t + 1)}>↺</button>}
        <VoicePicker />
        <button type="button" className="round" title={fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'} onClick={toggleFullscreen}>{fullscreen ? '🗗' : '⛶'}</button>
        {onExit && <button type="button" className="round" title="Thoát trình chiếu (Esc)" onClick={onExit}>✕</button>}
      </div>

      {!isCover && !isSummary && (
        <div className="presenter-panel">
          {quiz && !quiz.empty ? (
            <div className="quiz">
              <p className="quiz-q">
                {quizAll ? `Đố vui cả bài · đúng ${quizAll.right}/${quizAll.total}` : 'Đố vui'} — Vật đang ở đâu? Chọn câu đúng:
              </p>
              <div className="quiz-options">
                {quiz.options.map((o) => {
                  const state = quiz.picked && (o === quiz.answer ? 'right' : o === quiz.picked ? 'wrong' : '')
                  return (
                    <button type="button" key={o} className={state || ''} disabled={Boolean(quiz.picked)} onClick={() => answer(o)}>
                      {o}
                    </button>
                  )
                })}
              </div>
              {quiz.picked && (
                <p className={`quiz-result ${quiz.picked === quiz.answer ? 'right' : 'wrong'}`}>
                  {quiz.picked === quiz.answer ? '🎉 Đúng rồi! Giỏi quá!' : `Chưa đúng rồi. Đáp án: ${quiz.answer}`}
                </p>
              )}
              <div className="quiz-actions">
                <button type="button" className="pill primary" onClick={() => (quizAll ? nextQuizAll(quizAll) : nextQuiz())}>Câu khác</button>
                <button type="button" className="pill" onClick={() => { setQuiz(null); if (quizAll) goTo(last) }}>Thoát đố vui</button>
              </div>
            </div>
          ) : (
            <>
              <p className="presenter-sentence">
                <SentenceLine sentence={current.sentence} relation={relation} onWord={(p) => onWord(p.text, p.key)} />
                {canSpeak() && <button type="button" className="round speak" title="Nghe câu mẫu" onClick={() => speak(current.sentence)}>🔊</button>}
              </p>
              {current.sentenceVi && <p className="presenter-vi">{current.sentenceVi}</p>}
              <VocabRow slide={current} models={models} onPick={(w, o) => onWord(w.en, o?.key)} />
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
                  <button type="button" className="quiz-start" onClick={nextQuiz}>⭐ Đố vui</button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <nav className="presenter-nav" aria-label="Chuyển slide">
        <button type="button" className="round" title="Slide trước (←)" disabled={index === 0} onClick={() => go(-1)}>‹</button>
        <span className="dots">
          {Array.from({ length: last + 1 }, (_, i) => (
            <button type="button" key={i} className={`dot ${i === index ? 'active' : ''} ${i === 0 || i === last ? 'extra' : ''}`}
              aria-label={i === 0 ? 'Mở đầu' : i === last ? 'Tổng kết' : `Slide ${i}`} onClick={() => goTo(i)} />
          ))}
        </span>
        <button type="button" className="round" title="Slide sau (→)" disabled={index === last} onClick={() => go(1)}>›</button>
      </nav>
    </div>
  )
}
