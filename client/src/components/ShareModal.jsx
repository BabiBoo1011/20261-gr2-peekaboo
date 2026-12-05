import { useState } from 'react'
import Modal from './Modal.jsx'
import { setShare } from '../api/client.js'
import { shareUrl } from '../lib/format.js'

// Hộp thoại chia sẻ (3c, F31): bật, tắt chia sẻ; bật thì có đường liên kết chỉ xem kèm nút sao chép.
// Tắt rồi bật lại thì tạo đường liên kết mới, link cũ không dùng được nữa (BR05).
export default function ShareModal({ lesson, onClose, onChange }) {
  const [state, setState] = useState({ enabled: lesson.shareEnabled, code: lesson.shareCode })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)

  async function toggle() {
    setBusy(true)
    setError(null)
    try {
      const r = await setShare(lesson.id, !state.enabled)
      setState({ enabled: r.shareEnabled, code: r.shareCode })
      setCopied(false)
      onChange?.(r)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl(state.code))
      setCopied(true)
    } catch {
      setError('Trình duyệt không cho sao chép, hãy chọn đường liên kết và sao chép tay')
    }
  }

  return (
    <Modal title="Chia sẻ bài giảng" onClose={onClose}>
      <label className="switch">
        <input type="checkbox" checked={state.enabled} disabled={busy} onChange={toggle} />
        <span>{state.enabled ? 'Đang bật chia sẻ' : 'Chưa chia sẻ'}</span>
      </label>
      {state.enabled ? (
        <>
          <p className="muted">Ai có đường liên kết đều xem được bài giảng (chỉ xem, không sửa được), không cần đăng nhập.</p>
          <div className="share-link">
            <input readOnly value={shareUrl(state.code)} onFocus={(e) => e.target.select()} aria-label="Đường liên kết chia sẻ" />
            <button type="button" onClick={copy}>{copied ? 'Đã sao chép' : 'Sao chép'}</button>
          </div>
          <p className="muted small">Tắt chia sẻ thì đường liên kết này hết hiệu lực; bật lại sẽ tạo đường liên kết mới.</p>
        </>
      ) : (
        <p className="muted">Bật chia sẻ để tạo đường liên kết cho học sinh xem bài giảng và chơi đố vui.</p>
      )}
      {error && <p className="error">{error}</p>}
    </Modal>
  )
}
