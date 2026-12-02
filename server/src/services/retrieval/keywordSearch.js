// Tìm mô hình theo từ khoá (CV4.1): so câu tìm với tên và thẻ (tiếng Anh, tiếng Việt) của từng mô hình.
// Điểm trong [0, 1]; điểm của một mô hình = điểm của tên hoặc thẻ khớp tốt nhất.
//
//   Mức khớp                                  Tên    Thẻ
//   Trùng hẳn (sau khi chuẩn hoá)             1,00   0,90
//   Trùng khi bỏ dấu (câu tìm gõ không dấu)   0,90   0,81
//   Trùng một phần: 0,6 × (số từ chung / số từ của cả hai)
//
// Gõ không dấu chỉ được so với bản bỏ dấu khi chính câu tìm không có dấu: "ban" khớp "bàn",
// còn "bạn" thì không khớp "bàn".
import { analyze } from './text.js';

export const WEIGHTS = { name: 1, tag: 0.9, folded: 0.9, partial: 0.6 };

// Tạo chỉ mục một lần cho cả thư viện: mỗi mô hình có danh sách cụm từ đã chuẩn hoá
export function buildKeywordIndex(models) {
  return models.map((m) => ({
    id: m.id,
    terms: [
      ...[m.nameEn, m.nameVi].map((text) => ({ text, kind: 'name', ...analyze(text) })),
      ...[...m.tagsEn, ...m.tagsVi].map((text) => ({ text, kind: 'tag', ...analyze(text) })),
    ],
  }));
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

function overlap(a, b) {
  const A = new Set(a), B = new Set(b);
  const common = [...A].filter((x) => B.has(x)).length;
  return common / new Set([...A, ...B]).size;
}

// Điểm của một cụm từ (tên hoặc thẻ) với câu tìm đã chuẩn hoá
function scoreTerm(q, term) {
  const base = term.kind === 'name' ? WEIGHTS.name : WEIGHTS.tag;
  if (same(q.tokens, term.tokens)) return { score: base, how: 'exact' };
  const qWords = q.accented ? q.tokens : q.folded;
  const tWords = q.accented ? term.tokens : term.folded;
  if (!q.accented && same(q.folded, term.folded)) return { score: base * WEIGHTS.folded, how: 'folded' };
  const ratio = overlap(qWords, tWords);
  return ratio > 0 ? { score: base * WEIGHTS.partial * ratio, how: 'partial' } : null;
}

/**
 * Tìm theo từ khoá. Trả về các mô hình có điểm > 0, điểm giảm dần (bằng điểm thì theo id):
 * [{ id, score, match: { text, kind: 'name' | 'tag', how: 'exact' | 'folded' | 'partial' } }]
 */
export function keywordSearch(index, query, { limit = 5 } = {}) {
  const q = analyze(query);
  if (!q.tokens.length) return [];
  const results = [];
  for (const entry of index) {
    let best = null;
    for (const term of entry.terms) {
      const s = scoreTerm(q, term);
      if (s && (!best || s.score > best.score)) best = { ...s, text: term.text, kind: term.kind };
    }
    if (best) results.push({ id: entry.id, score: Math.round(best.score * 1000) / 1000, match: { text: best.text, kind: best.kind, how: best.how } });
  }
  results.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return results.slice(0, limit);
}
