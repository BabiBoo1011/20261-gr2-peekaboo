// API bài giảng và slide (docs/03, mục 2.3) và xem bài giảng được chia sẻ (mục 2.5). Chỉ chủ bài giảng (BR04).
import * as lessons from '../services/lessons.js';
import { parseLessonPatch, parseSlidePatch, parseNewSlide, parseOrder, parseId } from '../services/lessonInput.js';
import { getModelsByIds, listLibrary } from '../services/modelLibrary.js';
import { newSlide } from '../../../shared/slideEdit.js';

const notFound = (res, what = 'bài giảng') => res.status(404).json({ error: `Không tìm thấy ${what}`, code: 'NOT_FOUND' });
const invalid = (res, error) => res.status(400).json({ error, code: 'VALIDATION_ERROR' });
const ctx = (req) => ({ db: req.app.locals.db, teacherId: Number(req.user.id), lessonId: parseId(req.params.id) });

// Kèm thông tin các mô hình dùng trong bài (kể cả đã ẩn, BR08) để client vẽ và sắp xếp lại cảnh
async function withModels(db, lesson) {
  return { ...lesson, models: await getModelsByIds(db, lessons.modelIdsOf(lesson.slides)) };
}

// Mọi mô hình trong cảnh gửi lên phải có trong thư viện
async function unknownModels(db, scene) {
  const ids = scene.objects.map((o) => o.modelId).filter(Boolean);
  const found = await getModelsByIds(db, ids);
  return ids.filter((id) => !found.some((m) => m.id === id));
}

export async function list(req, res) {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 80) : null;
  res.json(await lessons.listLessons(req.app.locals.db, Number(req.user.id), { q }));
}

export async function get(req, res) {
  const { db, teacherId, lessonId } = ctx(req);
  const lesson = lessonId && (await lessons.getLesson(db, lessonId, teacherId));
  if (!lesson) return notFound(res);
  res.json(await withModels(db, lesson));
}

export async function patch(req, res) {
  const { db, teacherId, lessonId } = ctx(req);
  const { input, error } = parseLessonPatch(req.body);
  if (error) return invalid(res, error);
  const lesson = lessonId && (await lessons.updateLesson(db, lessonId, teacherId, input));
  if (!lesson) return notFound(res);
  res.json(lesson);
}

export async function remove(req, res) {
  const { db, teacherId, lessonId } = ctx(req);
  if (!lessonId || !(await lessons.deleteLesson(db, lessonId, teacherId))) return notFound(res);
  res.status(204).end();
}

// Bật hoặc tắt chia sẻ (F31); bật thì tạo mã mới
export async function share(req, res) {
  const { db, teacherId, lessonId } = ctx(req);
  if (typeof req.body?.enabled !== 'boolean') return invalid(res, 'Cần gửi enabled: true hoặc false');
  const lesson = lessonId && (await lessons.setShare(db, lessonId, teacherId, req.body.enabled));
  if (!lesson) return notFound(res);
  res.json({ shareEnabled: lesson.shareEnabled, shareCode: lesson.shareCode });
}

// Lỗi giới hạn số slide → 400
async function slideOp(res, fn) {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof lessons.SlideLimitError) {
      invalid(res, err.message);
      return undefined;
    }
    throw err;
  }
}

// Thêm slide theo một quan hệ (F25): server sắp xếp cảnh, ghép câu mẫu và nghĩa
export async function addSlide(req, res) {
  const { db, teacherId, lessonId } = ctx(req);
  const { input, error } = parseNewSlide(req.body);
  if (error) return invalid(res, error);
  if (!lessonId) return notFound(res);
  const library = await listLibrary(db);
  const pick = (id) => library.find((m) => m.id === id);
  const [subject, object, object2] = [input.subjectId, input.objectId, input.object2Id].map((id) => id && pick(id));
  if (!subject || !object || (input.relation === 'between' && !object2)) return invalid(res, 'Có vật không có trong thư viện');
  const { slide } = newSlide({ subject, relation: input.relation, object, object2 }, library);
  const created = await slideOp(res, () => lessons.addSlide(db, lessonId, teacherId, slide));
  if (created === undefined) return;
  if (!created) return notFound(res);
  res.status(201).json(created);
}

export async function patchSlide(req, res) {
  const { db, teacherId, lessonId } = ctx(req);
  const slideId = parseId(req.params.slideId);
  const { input, error } = parseSlidePatch(req.body);
  if (error) return invalid(res, error);
  if (input.scene) {
    const unknown = await unknownModels(db, input.scene);
    if (unknown.length) return invalid(res, `Không có mô hình ${unknown.join(', ')} trong thư viện`);
  }
  const slide = lessonId && slideId && (await lessons.updateSlide(db, lessonId, teacherId, slideId, input));
  if (!slide) return notFound(res, 'slide');
  res.json(slide);
}

export async function removeSlide(req, res) {
  const { db, teacherId, lessonId } = ctx(req);
  const slideId = parseId(req.params.slideId);
  const done = await slideOp(res, () => (lessonId && slideId ? lessons.deleteSlide(db, lessonId, teacherId, slideId) : null));
  if (done === undefined) return;
  if (!done) return notFound(res, 'slide');
  res.status(204).end();
}

export async function reorder(req, res) {
  const { db, teacherId, lessonId } = ctx(req);
  const { input, error } = parseOrder(req.body);
  if (error) return invalid(res, error);
  const slides = await slideOp(res, () => (lessonId ? lessons.reorderSlides(db, lessonId, teacherId, input) : null));
  if (slides === undefined) return;
  if (!slides) return notFound(res);
  res.json(slides);
}

// Khách xem bài giảng qua đường liên kết (F32); mã sai hoặc đã tắt chia sẻ → 404 (BR05)
export async function getShared(req, res) {
  const db = req.app.locals.db;
  const code = typeof req.params.shareCode === 'string' && /^[\w-]{8,40}$/.test(req.params.shareCode) ? req.params.shareCode : null;
  const lesson = code && (await lessons.getSharedLesson(db, code));
  if (!lesson) return res.status(404).json({ error: 'Đường liên kết không đúng hoặc bài giảng đã tắt chia sẻ', code: 'NOT_FOUND' });
  res.json(await withModels(db, lesson));
}
