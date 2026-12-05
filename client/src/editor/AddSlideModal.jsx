import { useState } from 'react'
import Modal from '../components/Modal.jsx'
import ModelPicker from './ModelPicker.jsx'
import { buildSentence } from '../../../shared/slideEdit.js'
import { PREPOSITIONS } from '../../../shared/constants.js'

const ROLES = [['subject', 'Vật được đặt'], ['object', 'Vật làm mốc'], ['object2', 'Vật làm mốc thứ hai']]

// Thêm slide (F25): chọn giới từ và các vật trong thư viện; server sắp xếp cảnh, ghép câu mẫu và nghĩa
export default function AddSlideModal({ library, onAdd, onClose }) {
  const [relation, setRelation] = useState('on')
  const [picked, setPicked] = useState({ subject: null, object: null, object2: null })
  const [picking, setPicking] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const roles = ROLES.filter(([k]) => k !== 'object2' || relation === 'between')
  const ready = roles.every(([k]) => picked[k])
  const ids = roles.map(([k]) => picked[k]?.id).filter(Boolean)
  const distinct = new Set(ids).size === ids.length
  const key = (k) => picked[k]?.nameEn.toLowerCase() ?? '…'

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      await onAdd({ relation, subjectId: picked.subject.id, objectId: picked.object.id, ...(relation === 'between' && { object2Id: picked.object2.id }) })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <>
      <Modal title="Thêm slide" onClose={onClose}>
        <label>
          Giới từ
          <select value={relation} onChange={(e) => setRelation(e.target.value)}>
            {PREPOSITIONS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <div className="pick-row">
          {roles.map(([k, label]) => (
            <button type="button" key={k} className="pick" onClick={() => setPicking(k)}>
              {picked[k] ? <img src={picked[k].preview} alt="" /> : <span className="pick-empty">+</span>}
              <span>{picked[k]?.nameEn ?? label}</span>
              <small>{picked[k] ? label : 'Bấm để chọn'}</small>
            </button>
          ))}
        </div>
        <p className="preview-sentence">{buildSentence({ subject: key('subject'), relation, object: key('object'), object2: key('object2') })}</p>
        {!distinct && <p className="error">Các vật phải khác nhau.</p>}
        {error && <p className="error">{error}</p>}
        <div className="modal-actions">
          <button type="button" onClick={onClose}>Huỷ</button>
          <button type="button" className="primary" disabled={!ready || !distinct || busy} onClick={submit}>{busy ? 'Đang thêm…' : 'Thêm slide'}</button>
        </div>
      </Modal>
      {picking && (
        <ModelPicker
          title={`Chọn ${ROLES.find(([k]) => k === picking)[1].toLowerCase()}`}
          library={library}
          allowTextCard={false}
          currentId={picked[picking]?.id}
          onPick={(m) => { setPicked({ ...picked, [picking]: m }); setPicking(null) }}
          onClose={() => setPicking(null)}
        />
      )}
    </>
  )
}
