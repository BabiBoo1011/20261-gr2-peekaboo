// Nhà cung cấp LLM: Ollama chạy cục bộ, gọi qua HTTP API (giao diện chung: xem provider.js).
import { OLLAMA_URL, OLLAMA_MODEL, OLLAMA_TIMEOUT_MS } from '../../config.js';

async function request(pathname) {
  const res = await fetch(OLLAMA_URL + pathname, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) throw new Error(`Ollama trả lỗi ${res.status}`);
  return res.json();
}

// Kiểm tra Ollama đang chạy: trả về phiên bản và tên các mô hình đã tải
export async function checkOllama() {
  const [{ version }, { models }] = await Promise.all([request('/api/version'), request('/api/tags')]);
  return { version, models: models.map((m) => m.name) };
}

// Gửi hội thoại cho Ollama, trả về nội dung trả lời (chuỗi).
// format: JSON Schema để ép cấu trúc đầu ra (structured outputs).
export async function chat({ messages, format, model = OLLAMA_MODEL, options = {}, timeoutMs = OLLAMA_TIMEOUT_MS }) {
  let res;
  try {
    res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, format, stream: false, options }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err.name === 'TimeoutError') throw new Error(`Ollama không trả lời sau ${timeoutMs / 1000} giây`);
    throw new Error(`Không kết nối được Ollama tại ${OLLAMA_URL}: ${err.cause?.code ?? err.message}`);
  }
  if (!res.ok) throw new Error(`Ollama trả lỗi ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.message?.content ?? '';
}

export const ollamaProvider = {
  name: 'ollama',
  defaultModel: OLLAMA_MODEL,
  chat,
  check: checkOllama,
};
