import { useEffect, useRef } from 'react'

// Hộp thoại dùng chung (thẻ <dialog> của trình duyệt: khoá nền, Esc để đóng, giữ tiêu điểm bên trong)
export default function Modal({ title, onClose, children, wide = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d.open) d.showModal()
    return () => d.open && d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? 'wide' : ''}`}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
    >
      <div className="modal-body">
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon" aria-label="Đóng" onClick={onClose}>✕</button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

// Hộp thoại xác nhận thao tác không hoàn tác được (xoá bài giảng, xoá slide)
export function ConfirmModal({ title, message, confirmLabel = 'Xoá', onConfirm, onClose, busy = false }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p>{message}</p>
      <div className="modal-actions">
        <button type="button" onClick={onClose}>Huỷ</button>
        <button type="button" className="danger" disabled={busy} onClick={onConfirm}>{busy ? 'Đang xoá…' : confirmLabel}</button>
      </div>
    </Modal>
  )
}
