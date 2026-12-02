// Tìm mô hình theo ngữ nghĩa (CV4.3): tạo vector cho câu tìm rồi so độ tương đồng cosin
// với vector của từng mô hình (đã nạp vào bộ nhớ, quyết định 2 giai đoạn 4). Điểm trong [-1, 1], thực tế 0,3–0,8.
import { loadEmbeddings } from './embeddings.js';

const norm = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));

export function cosine(a, b, normA = norm(a), normB = norm(b)) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return normA && normB ? dot / (normA * normB) : 0;
}

// Chỉ mục: vector của các mô hình được phép (không gồm mô hình bị ẩn), kèm độ dài tính sẵn
export function buildSemanticIndex(vectors, modelIds = [...vectors.keys()]) {
  const missing = modelIds.filter((id) => !vectors.has(id));
  const entries = modelIds.filter((id) => vectors.has(id)).map((id) => ({ id, vector: vectors.get(id), norm: norm(vectors.get(id)) }));
  return { entries, missing };
}

/**
 * Xếp hạng mô hình theo độ tương đồng với vector của câu tìm.
 * Trả về [{ id, score }] điểm giảm dần (bằng điểm thì theo id), tối đa limit kết quả.
 */
export function semanticSearch(index, queryVector, { limit = 5 } = {}) {
  const qn = norm(queryVector);
  const results = index.entries.map((e) => ({ id: e.id, score: Math.round(cosine(queryVector, e.vector, qn, e.norm) * 1000) / 1000 }));
  results.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return results.slice(0, limit);
}

/**
 * Bộ tìm theo ngữ nghĩa dùng được ngay: nạp vector từ CSDL một lần, tạo vector cho câu tìm qua nhà cung cấp LLM.
 * Vector của câu tìm được nhớ lại (cùng câu không gọi Ollama lần hai), hữu ích khi chạy thực nghiệm RQ1.
 */
export async function createSemanticSearcher({ db, provider, models, kind = 'full', embeddingModel = provider.defaultEmbeddingModel }) {
  const vectors = await loadEmbeddings(db, { kind, embeddingModel });
  const index = buildSemanticIndex(vectors, models.map((m) => m.id));
  if (!index.entries.length) {
    throw new Error(`Chưa có vector loại "${kind}" của ${embeddingModel} trong CSDL; chạy npm run embed-models trước`);
  }
  const cache = new Map();
  async function embedQuery(query) {
    const key = query.trim();
    if (!cache.has(key)) cache.set(key, (await provider.embed({ texts: [key], model: embeddingModel }))[0]);
    return cache.get(key);
  }
  return {
    kind,
    embeddingModel,
    missing: index.missing, // mô hình chưa có vector (cần chạy lại embed-models)
    search: async (query, options) => (query.trim() ? semanticSearch(index, await embedQuery(query), options) : []),
  };
}
