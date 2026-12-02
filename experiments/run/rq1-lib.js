// Hàm dùng chung cho thực nghiệm RQ1 (CV4.5 chọn tham số, CV4.6/CV8.1 đánh giá).
// Mỗi khái niệm chỉ tính điểm từ khoá và ngữ nghĩa MỘT lần, sau đó thử mọi trọng số và ngưỡng trên điểm đã có.
import fs from 'node:fs';
import path from 'node:path';
import { keywordSearch } from '../../server/src/services/retrieval/keywordSearch.js';
import { combineScores, pickModel } from '../../server/src/services/retrieval/hybridSearch.js';

export const DATA_FILE = path.resolve(import.meta.dirname, '../data/rq1-concepts.json');
export const RESULTS_DIR = path.resolve(import.meta.dirname, '../results');

// Đọc bộ khái niệm RQ1; split: 'tune' (chọn tham số) hoặc 'test' (đánh giá, chỉ chạy ở CV8.1)
export function loadConcepts(split) {
  const all = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')).concepts;
  return split ? all.filter((c) => c.split === split) : all;
}

// Tính điểm từ khoá và ngữ nghĩa của mọi mô hình cho từng khái niệm
export async function scoreConcepts(concepts, { keywordIndex, semanticSearcher }) {
  const scored = [];
  for (const c of concepts) {
    scored.push({
      ...c,
      keyword: keywordSearch(keywordIndex, c.query, { limit: Infinity }),
      semantic: await semanticSearcher.search(c.query, { limit: Infinity }),
    });
  }
  return scored;
}

/**
 * Chỉ số của một bộ tham số trên các khái niệm đã tính điểm:
 *   top1, top3           tỉ lệ khái niệm có trong thư viện mà mô hình đúng đứng thứ 1 / trong 3 đầu (chưa áp ngưỡng)
 *   accepted             tỉ lệ khái niệm có trong thư viện được CHỌN ĐÚNG sau khi áp ngưỡng
 *   absentRejected       tỉ lệ khái niệm không có trong thư viện bị từ chối đúng (dưới ngưỡng)
 *   objective            (accepted + absentRejected) / 2 — tiêu chí chọn tham số (quyết định 4 giai đoạn 4)
 * threshold = null: không áp ngưỡng (luôn chọn top-1).
 */
export function evaluate(scored, { weight, threshold = null }) {
  let present = 0, absent = 0, top1 = 0, top3 = 0, accepted = 0, absentRejected = 0;
  const byType = {};
  const rows = [];
  for (const c of scored) {
    const ranked = combineScores(c.keyword, c.semantic, { weight });
    const pick = threshold === null ? ranked[0]?.id ?? null : pickModel(ranked, { threshold });
    const t = (byType[c.type] ??= { n: 0, top1: 0, correct: 0 });
    t.n++;
    let correct;
    if (c.expected.length) {
      present++;
      const isTop1 = c.expected.includes(ranked[0]?.id);
      if (isTop1) { top1++; t.top1++; }
      if (ranked.slice(0, 3).some((r) => c.expected.includes(r.id))) top3++;
      correct = c.expected.includes(pick);
      if (correct) accepted++;
    } else {
      absent++;
      correct = pick === null;
      if (correct) absentRejected++;
    }
    if (correct) t.correct++;
    rows.push({ id: c.id, query: c.query, type: c.type, expected: c.expected, pick, top: ranked.slice(0, 3).map((r) => [r.id, r.score]), correct });
  }
  const rate = (a, n) => (n ? a / n : 0);
  const m = {
    weight, threshold,
    present, absent,
    top1: rate(top1, present), top3: rate(top3, present),
    accepted: rate(accepted, present), absentRejected: rate(absentRejected, absent),
  };
  m.objective = (m.accepted + m.absentRejected) / 2;
  return { metrics: m, byType, rows };
}

// Dãy số từ a đến b, bước step (làm tròn để tránh sai số dấu phẩy động)
export const range = (a, b, step) => Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => Math.round((a + i * step) * 1000) / 1000);
