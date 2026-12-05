// Bài giảng và slide (giai đoạn 6: F20–F25, F31, F32). Mọi hàm nhận teacherId và chỉ đụng tới bài giảng của
// giáo viên đó (BR04); bài của người khác coi như không có (trả null → API trả 404, docs/03 mục 1).
import crypto from 'node:crypto';
import { MAX_SLIDES } from '../../../shared/constants.js';

const SLIDE_COLUMNS = 'id, position, title, sentence, sentence_vi, vocabulary, scene, updated_at';

export const toSlide = (r) => ({
  id: Number(r.id),
  position: r.position,
  title: r.title,
  sentence: r.sentence,
  sentenceVi: r.sentence_vi,
  vocabulary: r.vocabulary,
  scene: r.scene,
  updatedAt: r.updated_at,
});

const toLesson = (r) => ({
  id: Number(r.id),
  title: r.title,
  grade: r.grade,
  request: r.request_text,
  shareEnabled: r.share_enabled,
  shareCode: r.share_enabled ? r.share_code : null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

// Chạy fn(client) trong một giao dịch
export async function inTransaction(db, fn) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function insertSlide(client, lessonId, position, s) {
  const { rows } = await client.query(
    `INSERT INTO slides (lesson_id, position, title, sentence, sentence_vi, vocabulary, scene)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${SLIDE_COLUMNS}`,
    [lessonId, position, s.title, s.sentence, s.sentenceVi ?? null, JSON.stringify(s.vocabulary ?? []), JSON.stringify(s.scene)],
  );
  return toSlide(rows[0]);
}

/**
 * Lưu bài giảng vừa sinh (CV6.3). lesson: kết quả generateLesson().lesson. Trả về id bài giảng.
 */
export async function createLesson(db, teacherId, lesson) {
  return inTransaction(db, async (client) => {
    const { rows } = await client.query(
      `INSERT INTO lessons (teacher_id, title, request_text, grade) VALUES ($1, $2, $3, $4) RETURNING id`,
      [teacherId, lesson.title.slice(0, 80), lesson.request, lesson.grade ?? null],
    );
    const id = Number(rows[0].id);
    for (const [i, s] of lesson.slides.entries()) await insertSlide(client, id, i + 1, s);
    return id;
  });
}

// Danh sách bài giảng của giáo viên (F20), mới sửa trước; q: tìm theo tiêu đề
export async function listLessons(db, teacherId, { q = null } = {}) {
  const params = [teacherId];
  const search = q ? `AND l.title ILIKE $${params.push(`%${q.trim()}%`)}` : '';
  const { rows } = await db.query(
    `SELECT l.*, count(s.id)::int AS slide_count,
            (SELECT s1.scene FROM slides s1 WHERE s1.lesson_id = l.id ORDER BY s1.position LIMIT 1) AS first_scene
     FROM lessons l LEFT JOIN slides s ON s.lesson_id = l.id
     WHERE l.teacher_id = $1 ${search}
     GROUP BY l.id ORDER BY l.updated_at DESC, l.id DESC`,
    params,
  );
  return rows.map((r) => ({
    ...toLesson(r),
    slideCount: r.slide_count,
    // Ảnh trên thẻ bài giảng: ảnh xem trước các mô hình ở slide đầu
    coverModels: (r.first_scene?.objects ?? []).map((o) => o.modelId).filter(Boolean),
  }));
}

async function lessonRow(db, id, teacherId) {
  const { rows } = await db.query('SELECT * FROM lessons WHERE id = $1 AND teacher_id = $2', [id, teacherId]);
  return rows[0] ?? null;
}

async function slidesOf(db, lessonId) {
  const { rows } = await db.query(`SELECT ${SLIDE_COLUMNS} FROM slides WHERE lesson_id = $1 ORDER BY position`, [lessonId]);
  return rows.map(toSlide);
}

// Bài giảng kèm toàn bộ slide; null nếu không có hoặc không phải của giáo viên này
export async function getLesson(db, id, teacherId) {
  const row = await lessonRow(db, id, teacherId);
  return row ? { ...toLesson(row), slides: await slidesOf(db, row.id) } : null;
}

// Bài giảng đang chia sẻ theo mã (F32, BR05): chỉ phần cần để xem
export async function getSharedLesson(db, shareCode) {
  const { rows } = await db.query('SELECT * FROM lessons WHERE share_code = $1 AND share_enabled', [shareCode]);
  if (!rows[0]) return null;
  const { id, title, grade } = toLesson(rows[0]);
  return { id, title, grade, slides: await slidesOf(db, id) };
}

// Sửa tiêu đề, khối lớp (F21); fields đã kiểm tra ở controller
export async function updateLesson(db, id, teacherId, fields) {
  const sets = [];
  const params = [id, teacherId];
  if ('title' in fields) sets.push(`title = $${params.push(fields.title)}`);
  if ('grade' in fields) sets.push(`grade = $${params.push(fields.grade)}`);
  if (!sets.length) return lessonRow(db, id, teacherId).then((r) => r && toLesson(r));
  const { rows } = await db.query(`UPDATE lessons SET ${sets.join(', ')} WHERE id = $1 AND teacher_id = $2 RETURNING *`, params);
  return rows[0] ? toLesson(rows[0]) : null;
}

export async function deleteLesson(db, id, teacherId) {
  const { rowCount } = await db.query('DELETE FROM lessons WHERE id = $1 AND teacher_id = $2', [id, teacherId]);
  return rowCount > 0;
}

// Mã chia sẻ: 16 ký tự ngẫu nhiên an toàn cho đường dẫn (96 bit), không đoán được
export const newShareCode = () => crypto.randomBytes(12).toString('base64url');

// Bật chia sẻ thì luôn tạo mã mới (link cũ đã tắt không sống lại); tắt thì xoá mã (BR05)
export async function setShare(db, id, teacherId, enabled) {
  const { rows } = await db.query(
    `UPDATE lessons SET share_enabled = $3, share_code = $4 WHERE id = $1 AND teacher_id = $2 RETURNING *`,
    [id, teacherId, enabled, enabled ? newShareCode() : null],
  );
  return rows[0] ? toLesson(rows[0]) : null;
}

// Đánh dấu bài giảng vừa được sửa (khi sửa slide), để danh sách xếp theo thời gian sửa
const touch = (client, lessonId) => client.query('UPDATE lessons SET updated_at = now() WHERE id = $1', [lessonId]);

// ---------- Slide ----------

export class SlideLimitError extends Error {}

// Thêm slide vào cuối (F25), tối đa 10 (BR01)
export async function addSlide(db, lessonId, teacherId, slide) {
  return inTransaction(db, async (client) => {
    const { rows } = await client.query('SELECT id FROM lessons WHERE id = $1 AND teacher_id = $2 FOR UPDATE', [lessonId, teacherId]);
    if (!rows[0]) return null;
    const { rows: [{ n }] } = await client.query('SELECT count(*)::int AS n FROM slides WHERE lesson_id = $1', [lessonId]);
    if (n >= MAX_SLIDES) throw new SlideLimitError(`Mỗi bài giảng tối đa ${MAX_SLIDES} slide`);
    const created = await insertSlide(client, lessonId, n + 1, slide);
    await touch(client, lessonId);
    return created;
  });
}

const SLIDE_FIELDS = { title: 'title', sentence: 'sentence', sentenceVi: 'sentence_vi', vocabulary: 'vocabulary', scene: 'scene' };

// Sửa một slide (F21, F23, F24): chỉ các trường gửi lên
export async function updateSlide(db, lessonId, teacherId, slideId, fields) {
  return inTransaction(db, async (client) => {
    if (!(await lessonRow(client, lessonId, teacherId))) return null;
    const sets = [];
    const params = [slideId, lessonId];
    for (const [key, col] of Object.entries(SLIDE_FIELDS)) {
      if (!(key in fields)) continue;
      const v = key === 'vocabulary' || key === 'scene' ? JSON.stringify(fields[key]) : fields[key];
      sets.push(`${col} = $${params.push(v)}`);
    }
    const { rows } = sets.length
      ? await client.query(`UPDATE slides SET ${sets.join(', ')} WHERE id = $1 AND lesson_id = $2 RETURNING ${SLIDE_COLUMNS}`, params)
      : await client.query(`SELECT ${SLIDE_COLUMNS} FROM slides WHERE id = $1 AND lesson_id = $2`, params);
    if (!rows[0]) return null;
    await touch(client, lessonId);
    return toSlide(rows[0]);
  });
}

// Xoá slide và đánh lại số thứ tự; không xoá slide cuối cùng (BR01: ít nhất 1 slide)
export async function deleteSlide(db, lessonId, teacherId, slideId) {
  return inTransaction(db, async (client) => {
    const { rows } = await client.query('SELECT id FROM lessons WHERE id = $1 AND teacher_id = $2 FOR UPDATE', [lessonId, teacherId]);
    if (!rows[0]) return null;
    const { rows: [{ n }] } = await client.query('SELECT count(*)::int AS n FROM slides WHERE lesson_id = $1', [lessonId]);
    const { rowCount } = await client.query('DELETE FROM slides WHERE id = $1 AND lesson_id = $2', [slideId, lessonId]);
    if (!rowCount) return null;
    if (n <= 1) throw new SlideLimitError('Bài giảng phải còn ít nhất 1 slide');
    await client.query(
      `UPDATE slides s SET position = o.rn FROM
        (SELECT id, row_number() OVER (ORDER BY position) AS rn FROM slides WHERE lesson_id = $1) o
       WHERE s.id = o.id AND s.position <> o.rn`,
      [lessonId],
    );
    await touch(client, lessonId);
    return true;
  });
}

/**
 * Sắp xếp lại thứ tự slide (F25). slideIds: toàn bộ id slide của bài theo thứ tự mới.
 * Ràng buộc (lesson_id, position) kiểm tra lúc kết thúc giao dịch nên đổi chỗ được (docs/02).
 */
export async function reorderSlides(db, lessonId, teacherId, slideIds) {
  return inTransaction(db, async (client) => {
    if (!(await lessonRow(client, lessonId, teacherId))) return null;
    const { rows } = await client.query('SELECT id FROM slides WHERE lesson_id = $1', [lessonId]);
    const current = rows.map((r) => Number(r.id)).sort((a, b) => a - b);
    const wanted = [...slideIds].sort((a, b) => a - b);
    if (current.length !== wanted.length || current.some((id, i) => id !== wanted[i])) {
      throw new SlideLimitError('Danh sách slide không khớp với bài giảng');
    }
    for (const [i, id] of slideIds.entries()) {
      await client.query('UPDATE slides SET position = $1 WHERE id = $2', [i + 1, id]);
    }
    await touch(client, lessonId);
    return slidesOf(client, lessonId);
  });
}

// Tên mô hình dùng trong các slide (để client tải thông tin, kể cả mô hình đã ẩn — BR08)
export const modelIdsOf = (slides) => [...new Set(slides.flatMap((s) => s.scene.objects.map((o) => o.modelId).filter(Boolean)))];
