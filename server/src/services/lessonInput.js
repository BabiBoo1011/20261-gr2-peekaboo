// Kiểm tra dữ liệu gửi lên khi sửa bài giảng và slide (giai đoạn 6). Mỗi hàm trả về { input } hoặc { error }.
import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv';
import { PREPOSITIONS } from '../../../shared/constants.js';

const validateScene = new Ajv({ allErrors: true }).compile(
  JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../../shared/schemas/scene.schema.json'), 'utf8')),
);

const str = (v) => (typeof v === 'string' ? v.trim() : null);

function parseGrade(v) {
  if (v === null || v === '') return { value: null };
  const g = Number(v);
  return Number.isInteger(g) && g >= 1 && g <= 5 ? { value: g } : { error: 'Khối lớp phải từ 1 đến 5' };
}

// PATCH /api/lessons/:id — tiêu đề (1–80 ký tự), khối lớp
export function parseLessonPatch(body = {}) {
  const input = {};
  if ('title' in body) {
    const title = str(body.title);
    if (!title) return { error: 'Cần nhập tiêu đề bài giảng' };
    if (title.length > 80) return { error: 'Tiêu đề bài giảng tối đa 80 ký tự' };
    input.title = title;
  }
  if ('grade' in body) {
    const g = parseGrade(body.grade);
    if (g.error) return g;
    input.grade = g.value;
  }
  return { input };
}

function parseVocabulary(v) {
  if (!Array.isArray(v) || v.length > 12) return { error: 'Từ vựng là danh sách tối đa 12 từ' };
  const out = [];
  for (const w of v) {
    const en = str(w?.en);
    if (!en || en.length > 40) return { error: 'Mỗi từ vựng cần từ tiếng Anh (tối đa 40 ký tự)' };
    const vi = w.vi == null ? null : str(w.vi);
    if (vi !== null && vi.length > 60) return { error: 'Nghĩa tiếng Việt của từ tối đa 60 ký tự' };
    out.push({ en, vi: vi || null });
  }
  return { value: out };
}

// Cảnh phải đúng scene.schema.json; mọi vật trong quan hệ phải có trong cảnh
export function checkScene(scene) {
  if (!validateScene(scene)) {
    const e = validateScene.errors[0];
    return `Cảnh 3D không hợp lệ: ${e.instancePath || '/'} ${e.message}`;
  }
  const keys = new Set(scene.objects.map((o) => o.key));
  if (keys.size !== scene.objects.length) return 'Cảnh 3D có hai vật trùng tên';
  for (const r of scene.relations) {
    for (const k of [r.subject, r.object, r.object2].filter(Boolean)) {
      if (!keys.has(k)) return `Quan hệ nhắc tới "${k}" nhưng cảnh không có vật này`;
    }
  }
  return null;
}

// PATCH /api/lessons/:id/slides/:slideId — chỉ các trường gửi lên
export function parseSlidePatch(body = {}) {
  const input = {};
  if ('title' in body) {
    const title = str(body.title);
    if (!title) return { error: 'Cần nhập tiêu đề slide' };
    if (title.length > 60) return { error: 'Tiêu đề slide tối đa 60 ký tự' };
    input.title = title;
  }
  if ('sentence' in body) {
    const s = str(body.sentence);
    if (s === null || s.length > 200) return { error: 'Câu mẫu tối đa 200 ký tự' };
    input.sentence = s;
  }
  if ('sentenceVi' in body) {
    const s = body.sentenceVi == null ? '' : str(body.sentenceVi);
    if (s === null || s.length > 200) return { error: 'Nghĩa câu mẫu tối đa 200 ký tự' };
    input.sentenceVi = s || null;
  }
  if ('vocabulary' in body) {
    const v = parseVocabulary(body.vocabulary);
    if (v.error) return v;
    input.vocabulary = v.value;
  }
  if ('scene' in body) {
    const error = checkScene(body.scene);
    if (error) return { error };
    input.scene = body.scene;
  }
  return { input };
}

// POST /api/lessons/:id/slides — slide mới theo một quan hệ giữa các mô hình trong thư viện
export function parseNewSlide(body = {}) {
  const relation = body.relation;
  if (!PREPOSITIONS.includes(relation)) return { error: `Giới từ phải là một trong: ${PREPOSITIONS.join(', ')}` };
  const ids = [body.subjectId, body.objectId, ...(relation === 'between' ? [body.object2Id] : [])].map(str);
  if (ids.some((id) => !id)) return { error: relation === 'between' ? 'Cần chọn 3 vật' : 'Cần chọn 2 vật' };
  if (new Set(ids).size !== ids.length) return { error: 'Các vật trong slide phải khác nhau' };
  const [subjectId, objectId, object2Id = null] = ids;
  return { input: { relation, subjectId, objectId, object2Id } };
}

// PUT /api/lessons/:id/slides/order — { slideIds: [số nguyên] }
export function parseOrder(body = {}) {
  const ids = body.slideIds;
  if (!Array.isArray(ids) || !ids.length || !ids.every((x) => Number.isInteger(x) && x > 0) || new Set(ids).size !== ids.length) {
    return { error: 'Cần danh sách id slide theo thứ tự mới' };
  }
  return { input: ids };
}

// :id trong đường dẫn phải là số nguyên dương; sai thì coi như không tìm thấy
export const parseId = (v) => (/^\d{1,15}$/.test(v) ? Number(v) : null);
