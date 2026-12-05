// Nhập mô hình mới vào thư viện (F40, CV6.9): chuẩn hoá tệp .glb như scripts/normalize-models.js
// (gốc toạ độ ở tâm đáy, đúng kích thước thực), đo hộp bao và thuộc tính đặt vật như scripts/measure-models.js
// (dùng chung shared/modelGeometry.js), ghi vào bảng models và tạo vector ngữ nghĩa.
import fs from 'node:fs/promises';
import path from 'node:path';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup } from '@gltf-transform/functions';
import { round, worldTriangles, measureSurface, measureUnder, measureContainer } from '../../../shared/modelGeometry.js';
import { TOPICS } from '../../../shared/constants.js';
import { UPLOADS_DIR } from '../config.js';
import { buildEmbeddings, saveEmbeddings } from './retrieval/embeddings.js';
import { getLibraryModel } from './modelLibrary.js';

export const MAX_GLB_BYTES = 2 * 1024 * 1024; // NFR02: mỗi tệp mô hình dưới 2 MB
export const LICENSES = ['CC0', 'CC-BY 4.0', 'CC-BY 3.0']; // BR06: chỉ giấy phép cho dùng lại
export const ROLES = ['surface', 'under', 'container']; // đỡ, gầm, chứa (docs/07)
const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const uploadPaths = (id) => ({
  glb: path.join(UPLOADS_DIR, 'models', `${id}.glb`),
  preview: path.join(UPLOADS_DIR, 'previews', `${id}.png`),
});

// id từ tên tiếng Anh: "School Bag" → "school-bag"
export const slugify = (s) => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Thẻ gửi lên dạng mảng hoặc chuỗi cách nhau bởi dấu phẩy
const tags = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []).map((t) => String(t).trim()).filter(Boolean);
const text = (v) => (typeof v === 'string' ? v.trim() : '');

/**
 * Thông tin mô hình (BR06). partial: khi sửa (PATCH) chỉ kiểm tra các trường gửi lên.
 * Trả về { input } (tên cột của bảng models) hoặc { error }.
 */
export function parseModelInfo(body = {}, { partial = false } = {}) {
  const input = {};
  const has = (k) => !partial || k in body;
  if (has('nameEn')) {
    const v = text(body.nameEn);
    if (!v || v.length > 40) return { error: 'Cần tên tiếng Anh (tối đa 40 ký tự)' };
    input.name_en = v.toLowerCase();
  }
  if (has('nameVi')) {
    const v = text(body.nameVi);
    if (!v || v.length > 60) return { error: 'Cần tên tiếng Việt (tối đa 60 ký tự)' };
    input.name_vi = v;
  }
  if (has('topic')) {
    if (!TOPICS.includes(body.topic)) return { error: `Chủ đề phải là một trong: ${TOPICS.join(', ')}` };
    input.topic = body.topic;
  }
  if (has('tagsEn')) {
    input.tags_en = tags(body.tagsEn);
    if (!input.tags_en.length) return { error: 'Cần ít nhất 1 thẻ tiếng Anh' }; // BR06
  }
  if (has('tagsVi')) input.tags_vi = tags(body.tagsVi);
  if ([...input.tags_en ?? [], ...input.tags_vi ?? []].some((t) => t.length > 40)) return { error: 'Mỗi thẻ tối đa 40 ký tự' };
  if (has('sourceUrl')) {
    const v = text(body.sourceUrl);
    if (!/^https?:\/\/\S+$/.test(v)) return { error: 'Nguồn tải phải là đường dẫn http(s)' };
    input.source_url = v;
  }
  if (has('author')) {
    const v = text(body.author);
    if (!v || v.length > 100) return { error: 'Cần tên tác giả' };
    input.author = v;
  }
  if (has('license')) {
    if (!LICENSES.includes(body.license)) return { error: `Giấy phép phải là một trong: ${LICENSES.join(', ')}` };
    input.license = body.license;
  }
  if ('attribution' in body) input.attribution = text(body.attribution) || null;
  if (input.license?.startsWith('CC-BY') && !input.attribution) return { error: 'Giấy phép CC-BY cần dòng ghi công' };
  if ('isHidden' in body) {
    if (typeof body.isHidden !== 'boolean') return { error: 'isHidden phải là true hoặc false' };
    input.is_hidden = body.isHidden;
  }
  return { input };
}

// Thông số chuẩn hoá khi tải lên: id, kích thước thực, trục đo, vai trò đặt vật
export function parseUploadOptions(body = {}) {
  const id = text(body.id) || slugify(text(body.nameEn));
  if (!ID_RE.test(id) || id.length > 40) return { error: 'Mã mô hình chỉ gồm chữ thường, số và dấu gạch ngang' };
  const size = Number(body.size);
  if (!(size >= 0.02 && size <= 5)) return { error: 'Kích thước thực phải từ 0,02 đến 5 mét' };
  const sizeAxis = body.sizeAxis === 'longest' ? 'longest' : 'height';
  const roles = tags(body.roles).filter((r) => ROLES.includes(r));
  return { input: { id, size, sizeAxis, roles } };
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

/**
 * Chuẩn hoá và đo một tệp .glb. Trả về { glb: Uint8Array, bbox, placement, notes }.
 * Tệp hỏng, không có lưới tam giác thì ném lỗi có thông báo dễ hiểu.
 */
export async function processGlb(buffer, { size, sizeAxis = 'height', roles = [] }) {
  let doc;
  try {
    doc = await io.readBinary(new Uint8Array(buffer));
  } catch {
    throw new Error('Không đọc được tệp .glb (tệp hỏng hoặc không phải glTF nhị phân)');
  }
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  if (!scene || !doc.getRoot().listMeshes().length) throw new Error('Tệp .glb không có lưới 3D nào');

  // 1. Gom mọi nút gốc vào một nút bọc ngoài
  const wrapper = doc.createNode('model');
  for (const child of scene.listChildren()) {
    scene.removeChild(child);
    wrapper.addChild(child);
  }
  scene.addChild(wrapper);

  // 2. Tỉ lệ theo kích thước thực (chiều cao hoặc chiều dài nhất)
  let b = getBounds(scene);
  const dim = [0, 1, 2].map((i) => b.max[i] - b.min[i]);
  const measured = sizeAxis === 'longest' ? Math.max(...dim) : dim[1];
  if (!(measured > 0)) throw new Error('Mô hình không có kích thước (hộp bao bằng 0)');
  const s = size / measured;
  wrapper.setScale([s, s, s]);

  // 3. Dời tâm đáy về gốc toạ độ
  b = getBounds(scene);
  wrapper.setTranslation([-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2]);
  await doc.transform(prune(), dedup());

  // 4. Đo hộp bao và thuộc tính đặt vật theo vai trò quản trị viên chọn
  b = getBounds(scene);
  const bbox = [0, 1, 2].map((i) => round(b.max[i] - b.min[i]));
  const placement = {};
  const notes = [];
  if (roles.length) {
    const tris = worldTriangles(doc);
    const measures = { surface: measureSurface, under: measureUnder, container: measureContainer };
    const labels = { surface: 'mặt đỡ', under: 'khoảng trống dưới gầm', container: 'lòng chứa' };
    for (const role of roles) {
      const m = measures[role](tris, b);
      if (!m) { notes.push(`Không đo được ${labels[role]}`); continue; }
      placement[role] = role === 'surface' ? { y: m.y, size: m.size } : role === 'under' ? { height: m.height, size: m.size } : m;
    }
  }
  const glb = await io.writeBinary(doc);
  if (glb.byteLength > MAX_GLB_BYTES) throw new Error('Tệp sau khi chuẩn hoá vượt 2 MB');
  return { glb, bbox, placement, notes };
}

const INFO_COLUMNS = ['name_en', 'name_vi', 'topic', 'tags_en', 'tags_vi', 'source_url', 'author', 'license', 'attribution'];

// Tạo vector ngữ nghĩa cho một mô hình; lỗi (Ollama tắt) trả về thông báo thay vì ném lỗi
export async function embedModel(db, provider, id) {
  try {
    const model = await getLibraryModel(db, id);
    await saveEmbeddings(await buildEmbeddings([model], { provider }), db);
    return null;
  } catch (err) {
    return `Chưa tạo được vector ngữ nghĩa (${err.message}); mô hình vẫn dùng được khi tên trùng, chạy lại embed-models sau`;
  }
}

/**
 * Nhập trọn một mô hình: chuẩn hoá, ghi tệp vào thư mục uploads, thêm dòng vào bảng models, tạo vector.
 * Trả về { model, warnings }. Mã đã có → ném lỗi có code 'CONFLICT'.
 */
export async function importUploadedModel(db, provider, { buffer, info, options }) {
  const exists = await getLibraryModel(db, options.id);
  if (exists) throw Object.assign(new Error(`Đã có mô hình mã "${options.id}"`), { code: 'CONFLICT' });
  const processed = await processGlb(buffer, options);
  const { glb } = uploadPaths(options.id);
  await fs.mkdir(path.dirname(glb), { recursive: true });
  await fs.writeFile(glb, processed.glb);
  try {
    const cols = ['id', ...INFO_COLUMNS, 'bbox', 'placement'];
    const values = [options.id, ...INFO_COLUMNS.map((c) => info[c] ?? null), processed.bbox, JSON.stringify(processed.placement)];
    await db.query(`INSERT INTO models (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')})`, values);
  } catch (err) {
    await fs.rm(glb, { force: true });
    if (err.code === '23505') throw Object.assign(new Error(`Đã có mô hình mã "${options.id}"`), { code: 'CONFLICT' });
    throw err;
  }
  const warnings = [...processed.notes];
  const embedWarning = await embedModel(db, provider, options.id);
  if (embedWarning) warnings.push(embedWarning);
  return { model: await getLibraryModel(db, options.id), warnings };
}

/**
 * Sửa thông tin, ẩn hoặc hiện mô hình (F42). Đổi tên, thẻ thì tạo lại vector. Trả về { model, warnings } hoặc null.
 */
export async function updateModelInfo(db, provider, id, input) {
  const cols = Object.keys(input);
  if (!cols.length) {
    const model = await getLibraryModel(db, id);
    return model && { model, warnings: [] };
  }
  const { rowCount } = await db.query(
    `UPDATE models SET ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')} WHERE id = $1`,
    [id, ...cols.map((c) => input[c])],
  );
  if (!rowCount) return null;
  const warnings = [];
  if (cols.some((c) => ['name_en', 'name_vi', 'tags_en', 'tags_vi'].includes(c))) {
    const w = await embedModel(db, provider, id);
    if (w) warnings.push(w);
  }
  return { model: await getLibraryModel(db, id), warnings };
}

// Lưu ảnh xem trước do trình duyệt của quản trị viên vẽ (Node không vẽ được WebGL, như scripts/render-previews.js)
export async function savePreview(id, png) {
  const { preview } = uploadPaths(id);
  await fs.mkdir(path.dirname(preview), { recursive: true });
  await fs.writeFile(preview, png);
}
