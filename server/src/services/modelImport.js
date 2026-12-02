// Nạp thư viện mô hình từ assets/models/catalog.json vào bảng models (CV4.0).
// catalog.json là nguồn gốc; chạy lại nhiều lần chỉ cập nhật, không tạo trùng.
// Không xoá mô hình đã có trong CSDL mà không còn trong catalog (BR08: chỉ ẩn, không xoá), chỉ báo ra.
import fs from 'node:fs/promises';
import path from 'node:path';
import { MODELS_DIR } from '../config.js';

export async function readCatalog() {
  return JSON.parse(await fs.readFile(path.join(MODELS_DIR, 'catalog.json'), 'utf8'));
}

// Một mục của catalog → một dòng của bảng models
export function toModelRow(item) {
  return {
    id: item.id,
    name_en: item.nameEn,
    name_vi: item.nameVi,
    topic: item.topic,
    tags_en: item.tagsEn ?? [],
    tags_vi: item.tagsVi ?? [],
    bbox: item.bbox,
    // Thuộc tính đặt vật (CV1.4), cùng dạng với placement của listModels()
    placement: {
      ...(item.surface && { surface: item.surface }),
      ...(item.under && { under: item.under }),
      ...(item.container && { container: item.container }),
    },
    source_url: item.credit.url,
    author: item.credit.author,
    license: item.credit.license,
    attribution: item.credit.attribution ?? null,
  };
}

const COLUMNS = ['id', 'name_en', 'name_vi', 'topic', 'tags_en', 'tags_vi', 'bbox', 'placement', 'source_url', 'author', 'license', 'attribution'];
// Khi đã có: cập nhật mọi cột trừ id; giữ nguyên is_hidden (quản trị viên ẩn) và created_at
const UPSERT = `
  INSERT INTO models (${COLUMNS.join(', ')})
  VALUES (${COLUMNS.map((_, i) => `$${i + 1}`).join(', ')})
  ON CONFLICT (id) DO UPDATE SET ${COLUMNS.slice(1).map((c) => `${c} = EXCLUDED.${c}`).join(', ')}
  RETURNING (xmax = 0) AS inserted`;

/**
 * Ghi toàn bộ catalog vào bảng models trong một giao dịch.
 * pool: pg.Pool (hoặc đối tượng có connect() trả về client).
 * Trả về { inserted, updated, notInCatalog: [id…] }
 */
export async function importModels(catalog, pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let inserted = 0;
    for (const item of catalog) {
      const row = toModelRow(item);
      const values = COLUMNS.map((c) => (c === 'placement' ? JSON.stringify(row[c]) : row[c]));
      const { rows } = await client.query(UPSERT, values);
      if (rows[0].inserted) inserted++;
    }
    const ids = catalog.map((item) => item.id);
    const { rows: extra } = await client.query('SELECT id FROM models WHERE NOT (id = ANY($1)) ORDER BY id', [ids]);
    await client.query('COMMIT');
    return { inserted, updated: catalog.length - inserted, notInCatalog: extra.map((r) => r.id) };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
