// API thư viện mô hình (docs/03, mục 2.6; F41, F23). Mô hình bị ẩn chỉ quản trị viên thấy trong danh sách,
// nhưng vẫn mở được theo id để bài giảng cũ hiển thị bình thường (BR08).
import { getLibraryModel, listLibrary } from '../services/modelLibrary.js';
import { buildKeywordIndex, keywordSearch } from '../services/retrieval/keywordSearch.js';
import { createSemanticSearcher } from '../services/retrieval/semanticSearch.js';
import { createHybridSearcher } from '../services/retrieval/hybridSearch.js';
import { getProvider } from '../services/llm/provider.js';
import { TOPICS } from '../../../shared/constants.js';

const text = (v, max = 80) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

export async function getModels(req, res) {
  const topic = TOPICS.includes(req.query.topic) ? req.query.topic : null;
  const includeHidden = req.user.role === 'SYSTEM_ADMIN';
  res.json(await listLibrary(req.app.locals.db, { includeHidden, topic, q: text(req.query.q) }));
}

export async function getModel(req, res) {
  const model = await getLibraryModel(req.app.locals.db, String(req.params.id));
  if (!model) return res.status(404).json({ error: 'Không tìm thấy mô hình', code: 'NOT_FOUND' });
  res.json(model);
}

/**
 * Gợi ý mô hình cho một khái niệm (F23, hộp thoại đổi mô hình): tìm kết hợp từ khoá và ngữ nghĩa như khi sinh bài.
 * Ollama hoặc vector chưa sẵn sàng thì chỉ tìm theo từ khoá (semantic: false trong kết quả).
 */
export async function searchModels(req, res) {
  const q = text(req.query.q);
  if (!q) return res.status(400).json({ error: 'Cần nhập từ cần tìm', code: 'VALIDATION_ERROR' });
  const db = req.app.locals.db;
  const models = await listLibrary(db);
  const byId = new Map(models.map((m) => [m.id, m]));
  const keywordIndex = buildKeywordIndex(models);
  let results;
  let semantic = true;
  try {
    const searcher = createHybridSearcher({ keywordIndex, semanticSearcher: await createSemanticSearcher({ db, provider: getProvider(), models }) });
    results = await searcher.search(q, { limit: 5 });
  } catch {
    semantic = false;
    results = keywordSearch(keywordIndex, q, { limit: 5 });
  }
  res.json({
    semantic,
    results: results.filter((r) => byId.has(r.id)).map((r) => ({ ...byId.get(r.id), score: r.score })),
  });
}
