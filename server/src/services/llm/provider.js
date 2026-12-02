// Lớp nhà cung cấp LLM (CV3.6, NFR06): phần sinh dàn ý chỉ gọi qua giao diện chung dưới đây,
// nên đổi mô hình (biến OLLAMA_MODEL, cờ --model) hoặc đổi nhà cung cấp (biến LLM_PROVIDER, cờ --provider)
// không phải sửa prompt, bộ kiểm tra hay bộ sinh dàn ý.
//
// Giao diện một nhà cung cấp:
//   name          tên ngắn, ví dụ "ollama"
//   defaultModel  mô hình dùng khi không chỉ định
//   chat({ messages, format, model, options, timeoutMs }) → Promise<string>
//                 messages: [{ role: 'system' | 'user' | 'assistant', content }]
//                 format:   JSON Schema ép cấu trúc đầu ra; options.temperature
//                 trả về nội dung trả lời (chuỗi JSON), lỗi kết nối thì ném Error có thông báo tiếng Việt
//   defaultEmbeddingModel, embed({ texts, model }) → Promise<number[][]>
//                 tạo vector ngữ nghĩa (độ dài 1) cho nhiều đoạn chữ, cùng thứ tự (CV4.2)
//   check() → Promise<{ version, models }>  kiểm tra dịch vụ đang chạy (trang trạng thái)
//
// Thêm nhà cung cấp mới (ví dụ mô hình trên mạng để so sánh ở RQ3): viết một đối tượng
// theo giao diện trên rồi thêm vào PROVIDERS.
import { LLM_PROVIDER } from '../../config.js';
import { ollamaProvider } from './ollamaClient.js';

export const PROVIDERS = {
  ollama: ollamaProvider,
};

export function getProvider(name = LLM_PROVIDER) {
  const provider = PROVIDERS[name];
  if (!provider) {
    throw new Error(`Không có nhà cung cấp LLM "${name}". Chọn một trong: ${Object.keys(PROVIDERS).join(', ')}`);
  }
  return provider;
}
