// Sinh trọn một bài giảng (CV5.10, mốc M4): mô tả → dàn ý (giai đoạn 3) → mô hình (giai đoạn 4) → cảnh 3D (giai đoạn 5).
// Các bước đặt tên như công việc sinh ở docs/03, mục 2.2: outline → retrieval → layout → done.
import { generateOutline } from './llm/outlineGenerator.js';
import { getProvider } from './llm/provider.js';
import { createObjectResolver, resolveOutline } from './retrieval/objectResolver.js';
import { createHybridSearcher } from './retrieval/hybridSearch.js';
import { buildKeywordIndex } from './retrieval/keywordSearch.js';
import { createSemanticSearcher } from './retrieval/semanticSearch.js';
import { layoutScene } from '../../../shared/layout/index.js';
import { pool } from '../db/pool.js';

// Bộ tìm kết hợp chỉ tạo khi có vật không trùng tên thư viện; cần CSDL có vector (embed-models).
// Không tạo được (chưa nạp vector, CSDL tắt) thì vật đó không được gắn mô hình, slide hiện thẻ chữ (BR09).
function searcherFactory(models, provider, db) {
  return async () => {
    try {
      return createHybridSearcher({ keywordIndex: buildKeywordIndex(models), semanticSearcher: await createSemanticSearcher({ db, provider, models }) });
    } catch {
      return { find: async () => ({ modelId: null, results: [] }) };
    }
  };
}

/**
 * input: { request, grade?, slideCount? }
 * deps:  { models, provider?, model?, db?, onStep?(step) }
 * Trả về { lesson: { title, grade, request, slides: [...] }, generation } — generation là kết quả generateOutline
 * (dùng để ghi nhật ký vào bảng generations).
 */
export async function generateLesson(input, { models, provider = getProvider(), model, db = pool, onStep = () => {} }) {
  const started = Date.now();
  onStep('outline');
  const generation = await generateOutline(input, { models, provider, ...(model && { model }) });

  onStep('retrieval');
  const byId = new Map(models.map((m) => [m.id, m]));
  const resolve = createObjectResolver({ models, getSearcher: searcherFactory(models, provider, db) });
  const resolved = await resolveOutline(generation.outline, resolve);

  onStep('layout');
  const slides = generation.outline.slides.map((slide, i) => {
    const names = new Map(resolved[i].map((o) => [o.name, o.modelId ? byId.get(o.modelId) : null]));
    const layout = layoutScene(slide.scene.relations[0], names);
    const vi = generation.vietnamese[i];
    return {
      position: i + 1,
      title: slide.title,
      sentence: slide.sentence,
      sentenceVi: vi.sentenceVi,
      vocabulary: vi.vocabulary,
      scene: layout.scene,
      layout: { status: layout.status, placedAs: layout.placedAs, visibility: layout.visibility, ok: layout.check.ok },
      models: resolved[i],
    };
  });

  return {
    lesson: { title: generation.outline.title, grade: input.grade ?? null, request: input.request, slides },
    generation,
    timings: { totalMs: Date.now() - started, outlineMs: generation.durationMs },
  };
}
