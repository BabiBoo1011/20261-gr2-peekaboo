// Nhà cung cấp LLM: Ollama chạy cục bộ, gọi qua HTTP API (giao diện chung: xem provider.js).
import { OLLAMA_URL, OLLAMA_MODEL, OLLAMA_TIMEOUT_MS, EMBEDDING_MODEL } from '../../config.js';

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

// Tạo vector ngữ nghĩa cho nhiều đoạn chữ một lần (CV4.2); trả về mảng vector, cùng thứ tự với texts.
// Vector của bge-m3 qua Ollama đã có độ dài 1, nên độ tương đồng cosin = tích vô hướng.
export async function embed({ texts, model = EMBEDDING_MODEL, timeoutMs = OLLAMA_TIMEOUT_MS }) {
  let res;
  try {
    res = await fetch(`${OLLAMA_URL}/api/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, input: texts }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err.name === 'TimeoutError') throw new Error(`Ollama không trả lời sau ${timeoutMs / 1000} giây`);
    throw new Error(`Không kết nối được Ollama tại ${OLLAMA_URL}: ${err.cause?.code ?? err.message}`);
  }
  if (!res.ok) throw new Error(`Ollama trả lỗi ${res.status}: ${await res.text()}`);
  const { embeddings } = await res.json();
  if (!Array.isArray(embeddings) || embeddings.length !== texts.length) {
    throw new Error(`Ollama trả về ${embeddings?.length ?? 0} vector cho ${texts.length} đoạn chữ`);
  }
  return embeddings;
}

export const ollamaProvider = {
  name: 'ollama',
  defaultModel: OLLAMA_MODEL,
  defaultEmbeddingModel: EMBEDDING_MODEL,
  chat,
  embed,
  check: checkOllama,
};
