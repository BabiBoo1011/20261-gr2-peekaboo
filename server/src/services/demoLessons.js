// Bài giảng mẫu cho demo (CV7.3): sinh thật bằng LLM một lần, lưu thành tệp JSON trong repo
// (database/demo-lessons.json), rồi chép vào tài khoản giáo viên khi chuẩn bị demo, để buổi demo
// không phụ thuộc thời gian sinh (30–60 giây mỗi bài).
import { createLesson, getLesson } from './lessons.js';
import { checkScene } from './lessonInput.js';

// Bài giảng của một giáo viên → dạng lưu trong tệp (bỏ id, thời gian, trạng thái chia sẻ)
export async function exportLessons(db, teacherId) {
  const { rows } = await db.query('SELECT id FROM lessons WHERE teacher_id = $1 ORDER BY created_at, id', [teacherId]);
  const out = [];
  for (const { id } of rows) {
    const l = await getLesson(db, Number(id), teacherId);
    out.push({
      title: l.title,
      grade: l.grade,
      request: l.request,
      slides: l.slides.map(({ title, sentence, sentenceVi, vocabulary, scene }) => ({ title, sentence, sentenceVi, vocabulary, scene })),
    });
  }
  return out;
}

/**
 * Kiểm tra tệp bài mẫu trước khi chép: cấu trúc, cảnh đúng scene.schema.json, mô hình có trong thư viện.
 * modelIds: tập id mô hình đang có trong bảng models. Trả về danh sách lỗi (rỗng là hợp lệ).
 */
export function checkDemoLessons(lessons, modelIds) {
  const errors = [];
  if (!Array.isArray(lessons) || !lessons.length) return ['Tệp bài mẫu phải là danh sách bài giảng'];
  lessons.forEach((l, i) => {
    const where = `Bài ${i + 1} (${l?.title ?? '?'})`;
    if (!l?.title || !l.request || !Array.isArray(l.slides) || !l.slides.length || l.slides.length > 10) {
      errors.push(`${where}: thiếu tiêu đề, mô tả hoặc có số slide không hợp lệ`);
      return;
    }
    l.slides.forEach((s, j) => {
      const e = checkScene(s.scene);
      if (e) errors.push(`${where}, slide ${j + 1}: ${e}`);
      const missing = (s.scene?.objects ?? []).map((o) => o.modelId).filter((id) => id && !modelIds.has(id));
      if (missing.length) errors.push(`${where}, slide ${j + 1}: thư viện chưa có ${missing.join(', ')} (chạy npm run import-models)`);
    });
  });
  return errors;
}

/**
 * Chép bài mẫu vào tài khoản giáo viên. Bài cùng tiêu đề đã có thì bỏ qua (chạy lại không tạo trùng).
 * Trả về { created: [tiêu đề], skipped: [tiêu đề] }.
 */
export async function importDemoLessons(db, teacherId, lessons) {
  const { rows } = await db.query('SELECT id FROM models');
  const errors = checkDemoLessons(lessons, new Set(rows.map((r) => r.id)));
  if (errors.length) throw new Error(`Tệp bài mẫu không hợp lệ:\n- ${errors.join('\n- ')}`);
  const created = [];
  const skipped = [];
  const { rows: own } = await db.query('SELECT title FROM lessons WHERE teacher_id = $1', [teacherId]);
  const titles = new Set(own.map((r) => r.title));
  // Mỗi bài một giao dịch (createLesson); dừng giữa chừng thì chạy lại, bài đã chép sẽ được bỏ qua
  for (const l of lessons) {
    if (titles.has(l.title)) { skipped.push(l.title); continue; }
    await createLesson(db, teacherId, l);
    titles.add(l.title);
    created.push(l.title);
  }
  return { created, skipped };
}
