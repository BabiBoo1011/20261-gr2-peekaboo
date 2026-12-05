import { useCallback, useEffect, useRef, useState } from 'react'

const DELAY_MS = 1000 // quyết định giai đoạn 6: tự lưu khoảng 1 giây sau lần sửa cuối

/**
 * Tự lưu khi soạn (quyết định 4 giai đoạn 6). Gom các trường đã sửa theo từng đích (bài giảng hoặc từng slide),
 * ngừng sửa 1 giây thì gửi. save(target, fields) là hàm gọi API.
 * Trả về { queue(target, fields), flush(), status, error }; status: saved | pending | saving | error.
 */
export default function useAutosave(save) {
  const pending = useRef(new Map())
  const timer = useRef(null)
  const running = useRef(null)
  const [status, setStatus] = useState('saved')
  const [error, setError] = useState(null)
  const saveRef = useRef(save)
  useEffect(() => { saveRef.current = save }, [save])

  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    if (running.current) await running.current
    if (!pending.current.size) return true
    const batch = [...pending.current.entries()]
    pending.current.clear()
    setStatus('saving')
    const run = (async () => {
      for (const [target, fields] of batch) {
        try {
          await saveRef.current(target, fields)
        } catch (err) {
          // Gửi lỗi thì giữ lại để thử lại lần sau (gộp với thay đổi mới hơn)
          pending.current.set(target, { ...fields, ...pending.current.get(target) })
          setStatus('error')
          setError(err.message)
          return false
        }
      }
      setError(null)
      setStatus(pending.current.size ? 'pending' : 'saved')
      return true
    })()
    running.current = run
    const ok = await run
    running.current = null
    return ok
  }, [])

  const queue = useCallback((target, fields) => {
    pending.current.set(target, { ...pending.current.get(target), ...fields })
    setStatus('pending')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, DELAY_MS)
  }, [flush])

  // Đóng tab khi còn thay đổi chưa lưu thì trình duyệt hỏi lại
  useEffect(() => {
    const warn = (e) => {
      if (pending.current.size || running.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      flush() // rời màn hình soạn: gửi nốt thay đổi còn chờ
    }
  }, [flush])

  return { queue, flush, status, error }
}
