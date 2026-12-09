// Cấu hình đọc từ biến môi trường (tệp server/.env, xem .env.example)
import 'dotenv/config';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');

export const PORT = Number(process.env.PORT ?? 3001);
export const DATABASE_URL = process.env.DATABASE_URL;
// Khoá ký JWT (CV6.1): chuỗi dài, ngẫu nhiên, chỉ nằm trong server/.env
export const JWT_SECRET = process.env.JWT_SECRET;
// Nhà cung cấp LLM (CV3.6); hiện chỉ có "ollama"
export const LLM_PROVIDER = process.env.LLM_PROVIDER ?? 'ollama';
export const OLLAMA_URL = process.env.OLLAMA_URL ?? 'http://127.0.0.1:11434';
// Mô hình sinh dàn ý; tạm dùng qwen2.5:7b, chọn chính thức sau khi có kết quả RQ3
export const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? 'qwen2.5:7b';
// Mô hình tạo vector ngữ nghĩa cho tìm mô hình 3D (CV4.2): đa ngôn ngữ, hiểu cả tiếng Việt
export const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL ?? 'bge-m3';
// Thời gian chờ tối đa cho một lần gọi LLM (mili giây)
export const OLLAMA_TIMEOUT_MS = Number(process.env.OLLAMA_TIMEOUT_MS ?? 120000);

// Thư viện mô hình 3D dùng chung với scripts/ (giai đoạn 1)
export const MODELS_DIR = path.join(ROOT, 'assets/models');
// Bản build của client (npm run build-client); có thì server phục vụ luôn giao diện ở cổng PORT (CV7.1)
export const CLIENT_DIST = path.join(ROOT, 'client/dist');
// Mô hình và ảnh xem trước do quản trị viên tải lên (F40, CV6.9); không đưa lên Git
export const UPLOADS_DIR = process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : path.join(ROOT, 'assets/uploads');
