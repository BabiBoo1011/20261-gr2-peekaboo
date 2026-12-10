import { useEffect, useRef, useState } from 'react'
import { bestVoice, canSpeak, loadVoices, saveVoiceName, savedVoiceName, speak } from '../lib/speech.js'

const SAMPLE = 'Hello! The cat is under the table.'

// Tên giọng ngắn gọn: "Microsoft Ana Online (Natural) - English (United States)" → "Ana (Natural)"
const shortName = (v) => v.name.replace(/^(Microsoft|Google)\s+/i, '').replace(/\s+Online/i, '').replace(/\s+-\s+.*$/, '')

// Nút 🎙 khi trình chiếu: chọn giọng đọc và nghe thử; lựa chọn nhớ trong trình duyệt
export default function VoicePicker() {
  const [open, setOpen] = useState(false)
  const [voices, setVoices] = useState([])
  const [chosen, setChosen] = useState(savedVoiceName())
  const ref = useRef(null)

  useEffect(() => { loadVoices().then(setVoices) }, [])
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  if (!canSpeak()) return null
  const best = bestVoice(voices)
  const active = voices.find((v) => v.name === chosen) ?? best
  const hasNatural = voices.some((v) => /natural/i.test(v.name))

  function pick(v) {
    setChosen(v.name)
    saveVoiceName(v.name)
    speak(SAMPLE, v)
  }

  return (
    <div className="voice-picker" ref={ref}>
      <button type="button" className="round" title="Chọn giọng đọc" aria-expanded={open} onClick={() => setOpen(!open)}>🎙</button>
      {open && (
        <div className="voice-list" role="listbox" aria-label="Giọng đọc">
          <p className="voice-head">Giọng đọc</p>
          {voices.map((v) => (
            <button type="button" role="option" aria-selected={v === active} key={v.name} className={v === active ? 'active' : ''} onClick={() => pick(v)}>
              <span>{shortName(v)}</span>
              <small>{v.lang}{v === best ? ' · gợi ý' : ''}</small>
            </button>
          ))}
          {!voices.length && <p className="voice-note">Trình duyệt này chưa có giọng tiếng Anh.</p>}
          {!hasNatural && (
            <p className="voice-note">Mở bằng trình duyệt <b>Microsoft Edge</b> để có giọng tự nhiên hơn, như <i>Ana</i> (giọng bé gái).</p>
          )}
        </div>
      )}
    </div>
  )
}
