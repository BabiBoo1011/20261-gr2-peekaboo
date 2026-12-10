// Câu mẫu tô màu theo vai trò của từ (giai đoạn 6, làm đẹp trình chiếu): vật được đặt, giới từ, vật làm mốc.
// Bấm vào từ thì đọc từ đó (F27) và chọn vật tương ứng trong cảnh (F34). Giáo viên sửa câu khác mẫu thì
// tô được từ nào tìm thấy trong câu, còn lại để nguyên.

const ROLE_LABEL = { subject: 'vật được đặt', prep: 'giới từ', object: 'vật làm mốc', object2: 'vật làm mốc' }

// Các đoạn của câu: [{ text, role?, key? }]
export function splitSentence(sentence, relation) {
  if (!relation) return [{ text: sentence }]
  const terms = [
    { text: relation.subject, role: 'subject', key: relation.subject },
    { text: relation.relation, role: 'prep' },
    { text: relation.object, role: 'object', key: relation.object },
    ...(relation.object2 ? [{ text: relation.object2, role: 'object2', key: relation.object2 }] : []),
  ].filter((t) => t.text).sort((a, b) => b.text.length - a.text.length)
  const marks = []
  const lower = sentence.toLowerCase()
  for (const t of terms) {
    const re = new RegExp(`(?<![\\p{L}])${t.text.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'u')
    const m = re.exec(lower)
    if (!m) continue
    const start = m.index
    const end = start + t.text.length
    if (marks.some((x) => start < x.end && end > x.start)) continue
    marks.push({ start, end, role: t.role, key: t.key })
  }
  marks.sort((a, b) => a.start - b.start)
  const parts = []
  let at = 0
  for (const m of marks) {
    if (m.start > at) parts.push({ text: sentence.slice(at, m.start) })
    parts.push({ text: sentence.slice(m.start, m.end), role: m.role, key: m.key })
    at = m.end
  }
  if (at < sentence.length) parts.push({ text: sentence.slice(at) })
  return parts
}

export default function SentenceLine({ sentence, relation, onWord, className = '' }) {
  return (
    <span className={`sentence-line ${className}`}>
      {splitSentence(sentence, relation).map((p, i) => (p.role ? (
        <button type="button" key={i} className={`word word-${p.role}`} title={`${ROLE_LABEL[p.role]} – bấm để nghe`} onClick={() => onWord?.(p)}>
          {p.text}
        </button>
      ) : <span key={i}>{p.text}</span>))}
    </span>
  )
}
