import { useState } from 'react'
import { MAX_SLIDES } from '../../../shared/constants.js'

// Dải slide dưới cùng màn hình soạn (như dải trang của Canva): ảnh các vật, nhãn giới từ; kéo thả hoặc ‹ › để đổi thứ tự (F25)
export default function SlideRail({ slides, currentId, byId, onSelect, onMove, onDelete, onAdd }) {
  const [dragId, setDragId] = useState(null)
  return (
    <aside className="slide-rail" aria-label="Danh sách slide">
      <ol>
        {slides.map((s, i) => {
          const relation = s.scene.relations[0]?.relation
          return (
            <li
              key={s.id}
              className={`${s.id === currentId ? 'active' : ''} ${dragId === s.id ? 'dragging' : ''}`}
              draggable
              onDragStart={(e) => { setDragId(s.id); e.dataTransfer.effectAllowed = 'move' }}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => { if (dragId) e.preventDefault() }}
              onDrop={(e) => { e.preventDefault(); if (dragId && dragId !== s.id) onMove(dragId, i); setDragId(null) }}
            >
              <button type="button" className="slide-card" onClick={() => onSelect(s.id)} aria-label={`Slide ${i + 1}: ${s.title}`}>
                <span className="slide-card-pics">
                  {s.scene.objects.map((o) => {
                    const m = o.modelId && byId.get(o.modelId)
                    return m ? <img key={o.key} src={m.preview} alt="" /> : <span key={o.key} className="pic-text">{o.key}</span>
                  })}
                </span>
                <span className="slide-card-foot">
                  <span className="slide-no">{i + 1}</span>
                  {relation && <span className="prep-tag">{relation}</span>}
                  <span className="slide-card-title">{s.title}</span>
                </span>
              </button>
              <span className="slide-tools">
                <button type="button" className="icon" title="Sang trái" disabled={i === 0} onClick={() => onMove(s.id, i - 1)}>‹</button>
                <button type="button" className="icon" title="Sang phải" disabled={i === slides.length - 1} onClick={() => onMove(s.id, i + 1)}>›</button>
                <button type="button" className="icon" title="Xoá slide" disabled={slides.length <= 1} onClick={() => onDelete(s)}>✕</button>
              </span>
            </li>
          )
        })}
      </ol>
      <button type="button" className="add-slide" disabled={slides.length >= MAX_SLIDES} onClick={onAdd}
        title={slides.length >= MAX_SLIDES ? `Tối đa ${MAX_SLIDES} slide` : 'Thêm slide'}>
        + Thêm slide
      </button>
    </aside>
  )
}
