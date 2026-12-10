// Phát âm từ vựng, câu mẫu bằng giọng đọc có sẵn của trình duyệt (F27).
// Giọng có sẵn khác nhau theo trình duyệt: Edge có các giọng "Natural" rất tự nhiên (Ana là giọng trẻ em),
// Chrome có "Google US English", Windows luôn có David, Mark (nam), Zira (nữ). Mặc định chọn giọng dễ thương
// nhất có trên máy; giáo viên đổi được khi trình chiếu, lựa chọn nhớ trong trình duyệt.

const VOICE_KEY = 'peekaboo.voice'
const RATE = 0.85 // đọc chậm cho học sinh tiểu học

// Thứ tự ưu tiên: giọng trẻ em, giọng nữ tự nhiên, rồi các giọng nữ khác; giọng nam để cuối
const PREFERRED = [/ana.*natural/i, /(jenny|aria|ava|emma|michelle).*natural/i, /natural/i, /google us english/i, /google uk english female/i, /samantha/i, /zira/i]
const MALE = /david|mark|guy|male|daniel|fred/i

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window

// Danh sách giọng tiếng Anh (trình duyệt nạp giọng bất đồng bộ, nên chờ sự kiện voiceschanged)
export function loadVoices() {
  if (!canSpeak()) return Promise.resolve([])
  const pick = () => window.speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('en'))
  const now = pick()
  if (now.length) return Promise.resolve(now)
  return new Promise((resolve) => {
    const done = () => resolve(pick())
    window.speechSynthesis.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1500)
  })
}

function score(v) {
  const i = PREFERRED.findIndex((re) => re.test(v.name))
  return (i < 0 ? PREFERRED.length : i) + (MALE.test(v.name) ? 100 : 0) + (v.lang.startsWith('en-US') ? 0 : 0.5)
}

// Giọng mặc định: giọng xếp hạng cao nhất trong số giọng có trên máy
export const bestVoice = (voices) => [...voices].sort((a, b) => score(a) - score(b))[0] ?? null

// Giọng trẻ em hoặc tự nhiên thì giữ cao độ gốc; giọng máy cũ thì nâng cao độ cho tươi hơn
export const pitchFor = (v) => (!v ? 1.2 : /natural|google/i.test(v.name) ? 1.05 : MALE.test(v.name) ? 1.1 : 1.25)

export function savedVoiceName() {
  try {
    return localStorage.getItem(VOICE_KEY)
  } catch {
    return null
  }
}

export function saveVoiceName(name) {
  try {
    if (name) localStorage.setItem(VOICE_KEY, name)
    else localStorage.removeItem(VOICE_KEY)
  } catch {
    // Trình duyệt chặn localStorage: chỉ dùng trong lần mở này
  }
}

function currentVoice() {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('en'))
  const saved = savedVoiceName()
  return voices.find((v) => v.name === saved) ?? bestVoice(voices)
}

export function speak(text, voice = null) {
  if (!canSpeak() || !text) return
  const synth = window.speechSynthesis
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  const v = voice ?? currentVoice()
  if (v) u.voice = v
  u.lang = v?.lang ?? 'en-US'
  u.rate = RATE
  u.pitch = pitchFor(v)
  synth.speak(u)
}
