import { useEffect, useMemo, useState } from 'react'
import { searchModels } from '../api/client.js'
import Modal from '../components/Modal.jsx'
import { topicVi } from '../lib/format.js'
import { TOPICS } from '../../../shared/constants.js'
import { filterLibrary } from '../lib/filterLibrary.js'

function ModelTile({ model, score, onPick, current }) {
  return (
    <button type="button" className={`model-tile ${current ? 'active' : ''}`} onClick={() => onPick(model)}>
      <img src={model.preview} alt="" loading="lazy" />
      <span>{model.nameEn}</span>
      <small>{model.nameVi}{score != null && ` · ${Math.round(score * 100)}%`}</small>
    </button>
  )
}

/**
 * Hộp thoại đổi mô hình (3b, F23): 3 mô hình gợi ý kèm điểm tương đồng (tìm kết hợp), tìm trong toàn bộ thư viện,
 * hoặc dùng thẻ chữ thay thế (BR09). Cũng dùng để chọn vật khi thêm slide (allowTextCard = false).
 */
export default function ModelPicker({ title, query, library, currentId = null, allowTextCard = true, onPick, onClose }) {
  const [suggestions, setSuggestions] = useState(null)
  const [q, setQ] = useState('')
  const [topic, setTopic] = useState(null)

  useEffect(() => {
    if (!query) return
    searchModels(query)
      .then((r) => setSuggestions(r.results.slice(0, 3)))
      .catch(() => setSuggestions([]))
  }, [query])

  const found = useMemo(() => filterLibrary(library, q, topic), [library, q, topic])

  return (
    <Modal title={title} onClose={onClose} wide>
      {query && (
        <section>
          <h3>Gợi ý cho "{query}"</h3>
          {!suggestions && <p className="muted small">Đang tìm…</p>}
          {suggestions && !suggestions.length && <p className="muted small">Không có gợi ý phù hợp.</p>}
          <div className="model-grid">
            {suggestions?.map((m) => <ModelTile key={m.id} model={m} score={m.score} current={m.id === currentId} onPick={onPick} />)}
            {allowTextCard && (
              <button type="button" className={`model-tile text-card ${currentId === null ? 'active' : ''}`} onClick={() => onPick(null)}>
                <span className="text-card-art">Aa</span>
                <span>Thẻ chữ</span>
                <small>không dùng mô hình</small>
              </button>
            )}
          </div>
        </section>
      )}
      <section>
        <h3>Tìm trong thư viện</h3>
        <div className="row">
          <input type="search" className="search" placeholder="Tên hoặc thẻ, ví dụ: mèo, ball…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus={!query} aria-label="Tìm mô hình" />
          <div className="chips">
            <button type="button" className={`chip ${!topic ? 'active' : ''}`} onClick={() => setTopic(null)}>Tất cả</button>
            {TOPICS.map((t) => <button type="button" key={t} className={`chip ${topic === t ? 'active' : ''}`} onClick={() => setTopic(t)}>{topicVi(t)}</button>)}
          </div>
        </div>
        <div className="model-grid scroll">
          {found.map((m) => <ModelTile key={m.id} model={m} current={m.id === currentId} onPick={onPick} />)}
          {!found.length && <p className="muted">Không tìm thấy mô hình nào.</p>}
        </div>
      </section>
    </Modal>
  )
}
