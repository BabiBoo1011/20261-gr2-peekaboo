// Tìm kết hợp (CV4.4): điểm = w × điểm từ khoá + (1 − w) × điểm ngữ nghĩa.
// Mô hình không khớp từ khoá nào thì điểm từ khoá = 0. Mô hình được chọn tự động khi điểm cao nhất
// đạt ngưỡng; dưới ngưỡng thì coi là không có trong thư viện, hiện thẻ chữ thay thế (BR09).
import { keywordSearch } from './keywordSearch.js';

// Tham số chọn ở CV4.5 trên phần chỉnh tham số của bộ RQ1 (experiments/run/rq1-tune.js,
// kết quả ở experiments/results/rq1-tune.json). Đổi thư viện hoặc mô hình embedding thì chạy lại để chọn lại.
export const DEFAULT_PARAMS = { weight: 0.3, threshold: 0.47 };

const round = (x) => Math.round(x * 1000) / 1000;

/**
 * Gộp hai danh sách điểm (đủ mọi mô hình, hoặc ít nhất mọi mô hình có điểm) thành một danh sách xếp hạng.
 * keyword: [{ id, score, match }], semantic: [{ id, score }]
 * Trả về [{ id, score, keyword, semantic, match }] điểm giảm dần (bằng điểm thì theo id).
 */
export function combineScores(keyword, semantic, { weight = DEFAULT_PARAMS.weight } = {}) {
  const byId = new Map();
  const get = (id) => byId.get(id) ?? byId.set(id, { id, keyword: 0, semantic: 0, match: null }).get(id);
  for (const r of keyword) Object.assign(get(r.id), { keyword: r.score, match: r.match });
  for (const r of semantic) get(r.id).semantic = r.score;
  const results = [...byId.values()].map((r) => ({ ...r, score: round(weight * r.keyword + (1 - weight) * r.semantic) }));
  results.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return results;
}

// Quyết định theo ngưỡng (BR09): trả về id mô hình được chọn, hoặc null khi không có kết quả đạt ngưỡng
export function pickModel(results, { threshold = DEFAULT_PARAMS.threshold } = {}) {
  return results[0] && results[0].score >= threshold ? results[0].id : null;
}

/**
 * Bộ tìm kết hợp. keywordIndex: từ buildKeywordIndex; semanticSearcher: từ createSemanticSearcher.
 * search(query, { limit, weight }) → danh sách xếp hạng; find(query, { weight, threshold }) → { modelId, results }
 */
export function createHybridSearcher({ keywordIndex, semanticSearcher, params = DEFAULT_PARAMS }) {
  async function rank(query, weight) {
    const keyword = keywordSearch(keywordIndex, query, { limit: Infinity });
    const semantic = await semanticSearcher.search(query, { limit: Infinity });
    return combineScores(keyword, semantic, { weight });
  }
  return {
    params,
    search: async (query, { limit = 5, weight = params.weight } = {}) => (await rank(query, weight)).slice(0, limit),
    find: async (query, { weight = params.weight, threshold = params.threshold, limit = 5 } = {}) => {
      const results = await rank(query, weight);
      return { modelId: pickModel(results, { threshold }), results: results.slice(0, limit) };
    },
  };
}
