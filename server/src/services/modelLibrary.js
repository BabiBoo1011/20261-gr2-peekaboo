// Thư viện mô hình 3D.
// - listModels(): đọc assets/models/catalog.json — dùng cho dòng lệnh, thực nghiệm RQ1, RQ3 và kiểm thử
//   (không cần CSDL, kết quả lặp lại được).
// - listLibrary(), getLibraryModel()…: đọc bảng models — dùng cho ứng dụng web (giai đoạn 6), gồm cả mô hình
//   quản trị viên tải lên (F40) và cờ ẩn (F42, BR08). Bảng được nạp từ catalog bằng npm run import-models.
import fs from 'node:fs/promises';
import path from 'node:path';
import { MODELS_DIR } from '../config.js';

const files = (id) => ({ file: `/models/${id}.glb`, preview: `/previews/${id}.png` });

export async function listModels() {
  const catalog = JSON.parse(await fs.readFile(path.join(MODELS_DIR, 'catalog.json'), 'utf8'));
  return catalog.map((item) => ({
    id: item.id,
    nameEn: item.nameEn,
    nameVi: item.nameVi,
    topic: item.topic,
    tagsEn: item.tagsEn,
    tagsVi: item.tagsVi,
    bbox: item.bbox,
    // Thuộc tính đặt vật (CV1.4): có mặt đỡ, có gầm, có lòng chứa
    placement: {
      ...(item.surface && { surface: item.surface }),
      ...(item.under && { under: item.under }),
      ...(item.container && { container: item.container }),
    },
    credit: item.credit,
    ...files(item.id),
  }));
}

// Một dòng bảng models → cùng dạng với listModels(), thêm isHidden
export function toModel(row) {
  return {
    id: row.id,
    nameEn: row.name_en,
    nameVi: row.name_vi,
    topic: row.topic,
    tagsEn: row.tags_en,
    tagsVi: row.tags_vi,
    bbox: row.bbox.map(Number),
    placement: row.placement ?? {},
    credit: { author: row.author, license: row.license, url: row.source_url, ...(row.attribution && { attribution: row.attribution }) },
    isHidden: row.is_hidden,
    ...files(row.id),
  };
}

/**
 * Danh sách mô hình trong CSDL. includeHidden: chỉ quản trị viên (BR08).
 * topic: lọc theo chủ đề; q: tìm trong tên và thẻ hai thứ tiếng (không phân biệt hoa thường).
 */
export async function listLibrary(db, { includeHidden = false, topic = null, q = null } = {}) {
  const where = [];
  const params = [];
  if (!includeHidden) where.push('NOT is_hidden');
  if (topic) where.push(`topic = $${params.push(topic)}`);
  if (q) {
    const p = `$${params.push(`%${q.trim()}%`)}`;
    where.push(`(name_en ILIKE ${p} OR name_vi ILIKE ${p} OR id ILIKE ${p}
      OR array_to_string(tags_en, ' ') ILIKE ${p} OR array_to_string(tags_vi, ' ') ILIKE ${p})`);
  }
  const { rows } = await db.query(
    `SELECT * FROM models ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY topic, created_at, id`,
    params,
  );
  return rows.map(toModel);
}

// Một mô hình kể cả khi bị ẩn (bài giảng cũ vẫn hiển thị, BR08); null nếu không có
export async function getLibraryModel(db, id) {
  const { rows } = await db.query('SELECT * FROM models WHERE id = $1', [id]);
  return rows[0] ? toModel(rows[0]) : null;
}

// Các mô hình theo danh sách id (kể cả bị ẩn), dùng khi mở một bài giảng
export async function getModelsByIds(db, ids) {
  if (!ids.length) return [];
  const { rows } = await db.query('SELECT * FROM models WHERE id = ANY($1)', [[...new Set(ids)]]);
  return rows.map(toModel);
}

// Thư viện cho bước sinh bài: mô hình không bị ẩn; CSDL chưa nạp thì báo cách sửa
export async function libraryForGeneration(db) {
  const models = await listLibrary(db);
  if (!models.length) throw new Error('Thư viện mô hình trong CSDL đang trống; chạy npm run import-models');
  return models;
}
