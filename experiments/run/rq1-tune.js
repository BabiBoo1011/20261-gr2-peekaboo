// CV4.5: chọn trọng số w và ngưỡng của tìm kết hợp trên PHẦN CHỈNH THAM SỐ (split = "tune") của bộ RQ1.
// Không đọc phần đánh giá (split = "test"), để kết quả RQ1 ở CV8.1 không bị lệch.
//
// Cách chạy (cần Ollama và CSDL đã có vector, xem README):  npm --prefix server run rq1-tune
//   thêm -- --kind name để dò cho vector tên đơn lẻ (mặc định: vector mô tả đầy đủ)
//
// Dò lưới w = 0; 0,05; …; 1 và ngưỡng = 0,20; 0,21; …; 0,90.
// Tiêu chí (quyết định 4 giai đoạn 4): tối đa (tỉ lệ chọn đúng khái niệm có + tỉ lệ từ chối đúng khái niệm không có) / 2.
// Nhiều bộ cùng điểm: lấy bộ chọn đúng nhiều hơn; vẫn bằng nhau thì lấy w ở giữa các w đạt điểm cao nhất,
// rồi ngưỡng ở giữa khoảng ngưỡng đạt điểm cao nhất của w đó (xa hai đầu nhất, đỡ nhạy khi dữ liệu thay đổi).
// Kết quả ghi ra experiments/results/rq1-tune.json.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { listModels } from '../../server/src/services/modelLibrary.js';
import { getProvider } from '../../server/src/services/llm/provider.js';
import { buildKeywordIndex } from '../../server/src/services/retrieval/keywordSearch.js';
import { createSemanticSearcher } from '../../server/src/services/retrieval/semanticSearch.js';
import { pool } from '../../server/src/db/pool.js';
import { loadConcepts, scoreConcepts, evaluate, range, RESULTS_DIR } from './rq1-lib.js';

// Tệp kết quả: vector mô tả đầy đủ giữ tên cũ rq1-tune.json, vector tên đơn lẻ ghi ra rq1-tune-name.json
export const tuneFileName = (kind) => (kind === 'full' ? 'rq1-tune.json' : `rq1-tune-${kind}.json`);

const WEIGHTS = range(0, 1, 0.05);
const THRESHOLDS = range(0.2, 0.9, 0.01);
const pct = (x) => `${(x * 100).toFixed(1)}%`;
const median = (xs) => xs[Math.floor((xs.length - 1) / 2)];

// Chọn bộ tham số tốt nhất theo tiêu chí ở đầu tệp
export function chooseParams(grid) {
  const bestObj = Math.max(...grid.map((g) => g.objective));
  const top = grid.filter((g) => Math.abs(g.objective - bestObj) < 1e-9);
  const bestAcc = Math.max(...top.map((g) => g.accepted));
  const tied = top.filter((g) => Math.abs(g.accepted - bestAcc) < 1e-9);
  const w = median([...new Set(tied.map((g) => g.weight))].sort((a, b) => a - b));
  const ts = tied.filter((g) => g.weight === w).map((g) => g.threshold).sort((a, b) => a - b);
  return { chosen: tied.find((g) => g.weight === w && g.threshold === median(ts)), tied: tied.length, thresholdRange: [ts[0], ts.at(-1)] };
}

async function main() {
  const t0 = Date.now();
  const { values } = parseArgs({ options: { kind: { type: 'string', default: 'full' } } });
  if (!['full', 'name'].includes(values.kind)) throw new Error('--kind phải là full hoặc name');
  const kind = values.kind;
  const models = await listModels();
  const concepts = loadConcepts('tune');
  const semanticSearcher = await createSemanticSearcher({ db: pool, provider: getProvider(), models, kind });
  const scored = await scoreConcepts(concepts, { keywordIndex: buildKeywordIndex(models), semanticSearcher });

  const grid = WEIGHTS.flatMap((weight) => THRESHOLDS.map((threshold) => evaluate(scored, { weight, threshold }).metrics));
  const { chosen, tied, thresholdRange } = chooseParams(grid);
  // Mốc so sánh: chỉ ngữ nghĩa (w = 0) và chỉ từ khoá (w = 1), mỗi cách với ngưỡng tốt nhất của nó
  const baseline = (w) => chooseParams(grid.filter((g) => g.weight === w)).chosen;
  const rowsOf = (m) => evaluate(scored, m);

  console.log(`Vector ${kind}. Phần chỉnh tham số: ${concepts.length} khái niệm (${chosen.present} có, ${chosen.absent} không có trong thư viện); ${grid.length} bộ tham số; ${((Date.now() - t0) / 1000).toFixed(1)} giây`);
  console.log('\n| Cách | w | Ngưỡng | Top-1 | Chọn đúng | Từ chối đúng | Tiêu chí |');
  console.log('| --- | --- | --- | --- | --- | --- | --- |');
  for (const [name, m] of [['Chỉ ngữ nghĩa', baseline(0)], ['Chỉ từ khoá', baseline(1)], ['**Kết hợp (chọn)**', chosen]]) {
    console.log(`| ${name} | ${m.weight} | ${m.threshold} | ${pct(m.top1)} | ${pct(m.accepted)} | ${pct(m.absentRejected)} | ${pct(m.objective)} |`);
  }
  console.log(`\n${tied} bộ tham số cùng đạt điểm cao nhất; với w = ${chosen.weight}, ngưỡng từ ${thresholdRange[0]} đến ${thresholdRange[1]} đều như nhau.`);
  // Độ nhạy: tiêu chí khi ngưỡng lệch ±0,10 quanh ngưỡng đã chọn, và khi w lệch ±0,1 (mỗi w lấy ngưỡng tốt nhất của nó)
  const sensitivity = grid
    .filter((g) => g.weight === chosen.weight && Math.abs(g.threshold - chosen.threshold) <= 0.1001)
    .map((g) => ({ threshold: g.threshold, objective: g.objective, accepted: g.accepted, absentRejected: g.absentRejected }));
  console.log(`Độ nhạy theo ngưỡng (w = ${chosen.weight}): ${sensitivity.filter((_, i) => i % 2 === 0).map((s) => `${s.threshold}→${pct(s.objective)}`).join('  ')}`);
  const nearW = WEIGHTS.filter((w) => Math.abs(w - chosen.weight) <= 0.1001).map((w) => chooseParams(grid.filter((g) => g.weight === w)).chosen);
  console.log(`Độ nhạy theo w: ${nearW.map((m) => `w ${m.weight} (ngưỡng ${m.threshold})→${pct(m.objective)}`).join('  ')}`);
  console.log('\nKhái niệm bị xử lý sai với tham số đã chọn:');
  for (const r of rowsOf(chosen).rows.filter((x) => !x.correct)) {
    console.log(`  ${r.id} [${r.type}] "${r.query}" → ${r.pick ?? '∅'} (cần ${r.expected.join('|') || '∅'}); top: ${r.top.map(([id, s]) => `${id} ${s}`).join(', ')}`);
  }

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const out = path.join(RESULTS_DIR, tuneFileName(kind));
  fs.writeFileSync(out, JSON.stringify({
    description: 'CV4.5: chọn trọng số và ngưỡng tìm kết hợp trên phần chỉnh tham số của bộ RQ1 (không dùng phần đánh giá).',
    createdAt: new Date().toISOString(),
    setup: { split: 'tune', concepts: concepts.length, embeddingModel: semanticSearcher.embeddingModel, vectorKind: kind, weights: [WEIGHTS[0], WEIGHTS.at(-1), 0.05], thresholds: [THRESHOLDS[0], THRESHOLDS.at(-1), 0.01] },
    chosen, tied, thresholdRange, sensitivity,
    baselines: { semanticOnly: baseline(0), keywordOnly: baseline(1) },
    byWeight: WEIGHTS.map((w) => chooseParams(grid.filter((g) => g.weight === w)).chosen),
    errors: rowsOf(chosen).rows.filter((x) => !x.correct),
  }, null, 2) + '\n');
  console.log(`\nĐã ghi ${path.relative(process.cwd(), out)}`);
}

// Chỉ chạy khi gọi trực tiếp (kiểm thử chỉ dùng chooseParams)
if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  try {
    await main();
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
