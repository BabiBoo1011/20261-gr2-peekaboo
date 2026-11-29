// Nhật ký mỗi lần sinh dàn ý vào bảng generations (CV3.4), làm dữ liệu cho RQ3:
// mô hình, số lần thử, thời gian, thành công hay thất bại, chi tiết từng lần thử.
import { pool } from '../db/pool.js';

/**
 * Chuyển kết quả (hoặc lỗi) của generateOutline thành một dòng của bảng generations.
 * input: { request, grade?, slideCount? } — mô tả gốc giáo viên nhập (trước khi đổi giới từ đồng nghĩa)
 * Truyền đúng một trong hai: result (thành công) hoặc error (thất bại).
 */
export function toGenerationRow({ lessonId = null, input, model, result, error }) {
  const base = {
    lesson_id: lessonId,
    request_text: input.request,
    grade: input.grade ?? null,
    slide_count: input.slideCount ?? null,
    llm_model: result?.model ?? model,
  };
  if (result) {
    return {
      ...base,
      outline: result.outline,
      attempts: result.attempts,
      duration_ms: result.durationMs,
      status: 'SUCCESS',
      error: null,
      attempt_log: result.log,
    };
  }
  return {
    ...base,
    outline: null,
    // Lỗi trước khi gọi được LLM lần nào vẫn tính là 1 lần thử (bảng yêu cầu 1–3, BR03)
    attempts: Math.min(Math.max(error.attempts ?? 1, 1), 3),
    duration_ms: Math.max(Math.round(error.durationMs ?? 0), 0),
    status: 'FAILED',
    error: error.message,
    attempt_log: error.log ?? [],
  };
}

const COLUMNS = ['lesson_id', 'request_text', 'grade', 'slide_count', 'llm_model', 'outline', 'attempts', 'duration_ms', 'status', 'error', 'attempt_log'];
const JSON_COLUMNS = new Set(['outline', 'attempt_log']);

// Ghi một lần sinh; trả về id của dòng mới. db: pool hoặc client trong giao dịch (để kiểm thử)
export async function saveGeneration(entry, db = pool) {
  const row = toGenerationRow(entry);
  const values = COLUMNS.map((c) => (JSON_COLUMNS.has(c) && row[c] !== null ? JSON.stringify(row[c]) : row[c]));
  const placeholders = COLUMNS.map((_, i) => `$${i + 1}`).join(', ');
  const { rows } = await db.query(
    `INSERT INTO generations (${COLUMNS.join(', ')}) VALUES (${placeholders}) RETURNING id`,
    values,
  );
  return rows[0].id;
}
