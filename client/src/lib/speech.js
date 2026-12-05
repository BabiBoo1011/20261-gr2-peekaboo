// Phát âm từ vựng, câu mẫu bằng giọng đọc có sẵn của trình duyệt (F27)
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export function speak(text, lang = 'en-US') {
  if (!canSpeak() || !text) return
  const synth = window.speechSynthesis
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang
  u.rate = 0.85 // đọc chậm cho học sinh tiểu học
  const voice = synth.getVoices().find((v) => v.lang.replace('_', '-').startsWith(lang))
  if (voice) u.voice = voice
  synth.speak(u)
}
