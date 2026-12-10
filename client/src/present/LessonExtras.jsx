// Slide mở đầu và slide tổng kết khi trình chiếu (thêm vào trước và sau các slide của bài, không lưu trong CSDL).
import { PREPOSITION_VI } from '../../../shared/vietnamese.js'
import { canSpeak, speak } from '../lib/speech.js'
import SentenceLine from './SentenceLine.jsx'

// Các vật (danh từ) xuất hiện trong bài, mỗi vật một lần, kèm ảnh và nghĩa
export function lessonWords(lesson, models) {
  const byId = new Map(models.map((m) => [m.id, m]))
  const seen = new Map()
  for (const s of lesson.slides) {
    for (const o of s.scene.objects) {
      if (seen.has(o.key)) continue
      const m = o.modelId ? byId.get(o.modelId) : null
      const vocab = s.vocabulary.find((w) => w.en.toLowerCase() === o.key.toLowerCase())
      seen.set(o.key, { en: o.key, vi: vocab?.vi ?? m?.nameVi ?? null, preview: m?.preview ?? null })
    }
  }
  return [...seen.values()]
}

// Các giới từ của bài theo thứ tự xuất hiện
export const lessonPrepositions = (lesson) => [...new Set(lesson.slides.map((s) => s.scene.relations[0]?.relation).filter(Boolean))]

function WordCard({ word }) {
  return (
    <button type="button" className="word-card" onClick={() => speak(word.en)} title={canSpeak() ? 'Bấm để nghe' : ''}>
      {word.preview ? <img src={word.preview} alt="" /> : <span className="word-card-text">Aa</span>}
      <b>{word.en}</b>
      {word.vi && <small>{word.vi}</small>}
    </button>
  )
}

export function CoverSlide({ lesson, models, onStart }) {
  const words = lessonWords(lesson, models)
  return (
    <section className="extra-slide cover">
      <p className="cover-kicker">{lesson.grade ? `Tiếng Anh lớp ${lesson.grade}` : 'Tiếng Anh'}</p>
      <h1>{lesson.title}</h1>
      <div className="cover-block">
        <h2>Hôm nay chúng ta học</h2>
        <div className="prep-chips">
          {lessonPrepositions(lesson).map((p) => (
            <button type="button" key={p} className="prep-chip" onClick={() => speak(p)}>
              <b>{p}</b><small>{PREPOSITION_VI[p]}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="cover-block">
        <h2>Từ vựng</h2>
        <div className="word-cards">{words.map((w) => <WordCard key={w.en} word={w} />)}</div>
      </div>
      <button type="button" className="big-button" onClick={onStart}>Bắt đầu ▶</button>
    </section>
  )
}

export function SummarySlide({ lesson, models, onOpen, onQuizAll, onRestart }) {
  const byId = new Map(models.map((m) => [m.id, m]))
  return (
    <section className="extra-slide summary">
      <h1>Cùng ôn lại nhé! 🎉</h1>
      <ol className="review-list">
        {lesson.slides.map((s, i) => (
          <li key={s.id}>
            <button type="button" className="review-thumbs" onClick={() => onOpen(i)} title="Mở lại slide này">
              {s.scene.objects.map((o) => {
                const m = o.modelId && byId.get(o.modelId)
                return m ? <img key={o.key} src={m.preview} alt="" /> : <span key={o.key} className="word-card-text">{o.key}</span>
              })}
            </button>
            <div>
              <SentenceLine sentence={s.sentence} relation={s.scene.relations[0]} onWord={(p) => speak(p.text)} />
              {s.sentenceVi && <small>{s.sentenceVi}</small>}
            </div>
            {canSpeak() && <button type="button" className="round" title="Nghe câu" onClick={() => speak(s.sentence)}>🔊</button>}
          </li>
        ))}
      </ol>
      <div className="row center">
        <button type="button" className="big-button" onClick={onQuizAll}>Đố vui cả bài</button>
        <button type="button" className="big-button ghost" onClick={onRestart}>Xem lại từ đầu</button>
      </div>
    </section>
  )
}
