import { useMemo, useState } from 'react'
import { filterLibrary } from '../lib/filterLibrary.js'
import { topicVi } from '../lib/format.js'
import { TOPICS } from '../../../shared/constants.js'
import { MODEL_DRAG_TYPE } from '../scene/LessonScene.jsx'

// Thư viện vật luôn mở ở khung phải màn hình soạn (như CoSpaces, Assemblr): kéo một mô hình thả lên vật trong
// cảnh để thay, hoặc chọn vật rồi bấm mô hình
export default function LibraryPanel({ library, selectedKey, onPick }) {
  const [q, setQ] = useState('')
  const [topic, setTopic] = useState(null)
  const found = useMemo(() => filterLibrary(library, q, topic), [library, q, topic])
  return (
    <div className="library-panel">
      <input type="search" placeholder="Tìm: mèo, ball, bàn…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm mô hình" />
      <div className="chips">
        <button type="button" className={`chip ${!topic ? 'active' : ''}`} onClick={() => setTopic(null)}>Tất cả</button>
        {TOPICS.map((t) => <button type="button" key={t} className={`chip ${topic === t ? 'active' : ''}`} onClick={() => setTopic(t)}>{topicVi(t)}</button>)}
      </div>
      <p className="muted small">
        {selectedKey ? <>Bấm một mô hình để thay cho <b>{selectedKey}</b>, hoặc kéo thả lên vật trong cảnh.</> : 'Kéo một mô hình thả lên vật trong cảnh để thay vật đó.'}
      </p>
      <div className="library-panel-grid">
        {found.map((m) => (
          <button
            type="button"
            key={m.id}
            className="lib-tile"
            draggable
            onDragStart={(e) => { e.dataTransfer.setData(MODEL_DRAG_TYPE, m.id); e.dataTransfer.effectAllowed = 'copy' }}
            onClick={() => onPick(m)}
            title={`${m.nameEn} – ${m.nameVi}`}
          >
            <img src={m.preview} alt="" loading="lazy" draggable={false} />
            <span>{m.nameEn}</span>
          </button>
        ))}
        {!found.length && <p className="muted small">Không tìm thấy mô hình nào.</p>}
      </div>
    </div>
  )
}
