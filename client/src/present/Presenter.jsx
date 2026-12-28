import { useCallback, useEffect, useMemo, useState } from 'react'
import LessonScene from '../scene/LessonScene.jsx'
import { allowedPrepositions, challengeRound, changePreposition, quizRound } from '../../../shared/slideEdit.js'
import { describeRelations, settle } from '../../../shared/layout/spatial.js'
import { PREPOSITIONS } from '../../../shared/constants.js'
import { PREPOSITION_VI } from '../../../shared/vietnamese.js'
import { canSpeak, speak } from '../lib/speech.js'
import SentenceLine from './SentenceLine.jsx'
import { CoverSlide, SummarySlide } from './LessonExtras.jsx'
import VoicePicker from './VoicePicker.jsx'
import { lessonTopic } from '../scene/Room.jsx'
import { lessonWorld, roomCamera, shiftScene } from '../../../shared/layout/world.js'

// Ghi nhớ lựa chọn "cả bài trong một phòng" của người xem trên máy này
const ONE_ROOM_KEY = 'peekaboo.oneRoom'
const readOneRoom = () => { try { return localStorage.getItem(ONE_ROOM_KEY) !== '0' } catch { return true } }
const PREFIX = '·' // tên vật của slide khác trong phòng: "<số slide>·<tên vật>"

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
 * Khung bài tập "đặt vật đúng chỗ": câu yêu cầu, rồi nhận xét sau mỗi lần thả —
 * đúng thì khen; sai thì nói vật đang ở đâu (giới từ hệ thống nhận ra) để học sinh so với câu.
 */
function ChallengePanel({ challenge, wordOf, onAgain, onOther, onExit }) {
  const { relation, sentence, result } = challenge
  const vi = (k) => wordOf(k).vi ?? k
  let feedback = null
  if (result?.ok) feedback = <p className="quiz-result right">🎉 Đúng rồi! Giỏi quá!</p>
  else if (result?.overlaps.length) feedback = <p className="quiz-result wrong">Ối, {vi(relation.subject)} đang chạm vào vật khác. Kéo ra một chút nhé!</p>
  else if (result?.relations.length) {
    const now = result.relations[0]
    feedback = (
      <p className="quiz-result wrong">
        Bây giờ: <b>The {relation.subject} is {now} the {relation.object}.</b> ({vi(relation.subject)} {PREPOSITION_VI[now]} {vi(relation.object)}) — thử lại nhé!
      </p>
    )
  } else if (result) feedback = <p className="quiz-result wrong">Chưa đúng chỗ. Kéo {vi(relation.subject)} lại gần {vi(relation.object)} hơn nhé!</p>
  return (
    <div className="quiz challenge">
      <p className="quiz-q">✋ Kéo <b>{relation.subject}</b> tới đúng chỗ theo câu:</p>
      <p className="presenter-sentence">
        <SentenceLine sentence={sentence} relation={relation} onWord={(p) => speak(p.text)} />
        {canSpeak() && <button type="button" className="round speak" title="Nghe câu" onClick={() => speak(sentence)}>🔊</button>}
      </p>
      {feedback ?? <p className="muted">Bấm giữ vật rồi kéo; thả lên mặt bàn, vào trong hộp, hay xuống sàn đều được.</p>}
      <div className="quiz-actions">
        {result?.ok
          ? <button type="button" className="pill primary" onClick={onOther}>Câu khác</button>
          : <button type="button" className="pill" onClick={onAgain}>Làm lại</button>}
        {!result?.ok && <button type="button" className="pill" onClick={onOther}>Câu khác</button>}
        <button type="button" className="pill" onClick={onExit}>Thoát</button>
      </div>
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
  const [challenge, setChallenge] = useState(null) // bài tập đặt vật: { scene, relation, sentence, result }
  const [selectedKey, setSelectedKey] = useState(null)
  const [resetToken, setResetToken] = useState(0)
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement))

  const slideIndex = Math.max(0, Math.min(count - 1, index - 1)) // slide của bài đang hiện (hoặc gần nhất)
  const original = lesson.slides[slideIndex]
  const current = changed[original.id]?.slide ?? original
  const status = changed[original.id]?.status
  const relation = current.scene.relations[0]
  const scene = challenge?.scene ?? quiz?.scene ?? current.scene
  const allowed = useMemo(() => allowedPrepositions(original), [original])
  const isCover = index === 0
  const isSummary = index === last
  const topic = useMemo(() => lessonTopic(lesson.slides, models), [lesson.slides, models])
  // Bảng đen lớp học viết giới từ của slide; khi đố vui, làm bài tập thì xoá bảng để không lộ đáp án
  const room = { topic, word: quiz || challenge ? null : relation?.relation ?? null }
  const [oneRoom, setOneRoom] = useState(readOneRoom)
  const byId = useMemo(() => new Map(models.map((m) => [m.id, m])), [models])
  const world = useMemo(() => lessonWorld(lesson.slides.map((s) => s.scene), byId), [lesson.slides, byId])
  const shownScene = quiz?.empty || challenge?.empty ? current.scene : scene
  const offset = oneRoom ? world.offsets[slideIndex] : 0

  // Cả bài trong một phòng: ghép cảnh của mọi slide (slide đang xem gồm cả đổi giới từ, đố vui, bài tập),
  // vật của slide khác mang tiền tố số slide để không trùng tên; camera của slide đang xem dời theo chỗ của nó
  const roomScene = useMemo(() => {
    if (!oneRoom) return null
    const objects = lesson.slides.flatMap((s, i) => {
      const sc = i === slideIndex ? shownScene : (changed[s.id]?.slide ?? s).scene
      return shiftScene(sc, world.offsets[i]).objects.map((o) => (i === slideIndex ? o : { ...o, key: `${i + 1}${PREFIX}${o.key}` }))
    })
    const camera = isCover || isSummary ? world.overview : roomCamera(shiftScene(shownScene, offset).camera, shownScene.relations[0]?.relation === 'in' ? { maxElevation: 50 } : {}) // nhìn vào lòng hộp cần nhìn từ cao
    const boards = world.bounds.boards.map((b, i) => ({
      ...b,
      word: i === slideIndex ? room.word : (changed[lesson.slides[i].id]?.slide ?? lesson.slides[i]).scene.relations[0]?.relation,
    }))
    return { scene: { ...shownScene, objects, camera }, room: { topic, bounds: { ...world.bounds, boards } } }
  }, [oneRoom, lesson.slides, slideIndex, shownScene, changed, world, isCover, isSummary, offset, room.word, topic])

  function toggleOneRoom() {
    setOneRoom((v) => {
      try { localStorage.setItem(ONE_ROOM_KEY, v ? '0' : '1') } catch { /* không lưu được thì thôi */ }
      return !v
    })
    setSelectedKey(null)
  }

  // Bấm vào vật của slide khác trong phòng thì chuyển sang slide đó
  const onSelectObject = (key) => {
    const i = key?.indexOf(PREFIX) ?? -1
    if (i > 0) goTo(Number(key.slice(0, i)))
    else setSelectedKey(key)
  }

  const goTo = useCallback((i) => {
    setIndex(Math.max(0, Math.min(last, i)))
    setQuiz(null)
    setQuizAll(null)
    setChallenge(null)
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

  // Bài tập "đặt vật đúng chỗ" (F37): vật được đặt ra xa, học sinh kéo vào theo câu; mỗi lần thả thì tự chấm
  function startChallenge(preposition = null) {
    setQuiz(null)
    setSelectedKey(null)
    const c = challengeRound(original, models, preposition)
    setChallenge(c ? { ...c, result: null } : { empty: true })
    if (c) speak(c.sentence)
  }

  const onDropSubject = useCallback((key, position) => {
    setChallenge((c) => {
      if (!c || c.done) return c
      const byId = new Map(models.map((m) => [m.id, m]))
      // Thả gần đúng chỗ mà chạm vật khác thì vật tự trượt vào giữa gầm, lòng hộp, mặt bàn (nam châm)
      const p = settle(c.scene.objects, byId, key, position)
      const objects = c.scene.objects.map((o) => (o.key === key ? { ...o, position: p } : o))
      const found = describeRelations(objects, byId, c.relation)
      const ok = found.relations.includes(c.relation.relation)
      if (ok) speak(c.sentence)
      return { ...c, scene: { ...c.scene, objects }, result: { ok, ...found }, done: ok, tries: (c.tries ?? 0) + 1 }
    })
  }, [models])

  // Đố vui vị trí (F36) trên slide đang xem
  function nextQuiz() {
    setChallenge(null)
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
          scene={roomScene?.scene ?? shownScene}
          dragKey={challenge && !challenge.empty && !challenge.done ? challenge.relation.subject : null}
          onDragEnd={(key, p) => onDropSubject(key, [p[0] - offset, p[1], p[2]])}
          room={roomScene?.room ?? room}
          sceneKey={oneRoom ? 'room' : `${original.id}`}
          resetToken={resetToken}
          models={models}
          selectedKey={selectedKey}
          onSelect={onSelectObject}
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
        <button type="button" className={`round ${oneRoom ? 'on' : ''}`} title={oneRoom ? 'Đang xem cả bài trong một phòng — bấm để xem từng slide riêng' : 'Xem cả bài trong một phòng'}
          onClick={toggleOneRoom}>🏠</button>
        <VoicePicker />
        <button type="button" className="round" title={fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'} onClick={toggleFullscreen}>{fullscreen ? '🗗' : '⛶'}</button>
        {onExit && <button type="button" className="round" title="Thoát trình chiếu (Esc)" onClick={onExit}>✕</button>}
      </div>

      {!isCover && !isSummary && (
        <div className="presenter-panel">
          {challenge && !challenge.empty ? (
            <ChallengePanel challenge={challenge} wordOf={wordOf} onAgain={() => startChallenge(challenge.relation.relation)}
              onOther={() => startChallenge()} onExit={() => setChallenge(null)} />
          ) : quiz && !quiz.empty ? (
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
              {challenge?.empty && <p className="warning">Slide này chưa đặt được vật để làm bài tập.</p>}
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
                  <button type="button" className="quiz-start challenge-start" onClick={() => startChallenge()}>✋ Tự đặt vật</button>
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
