// CV4.6 / CV8.1: đánh giá RQ1 — kết hợp từ khoá và ngữ nghĩa có chọn đúng mô hình 3D tốt hơn từng cách riêng không?
//
// Cách chạy (cần Ollama và CSDL đã có vector, xem README):
//   npm --prefix server run rq1-eval                         chạy trên phần chỉnh tham số (kết quả sơ bộ, CV4.6)
//   npm --prefix server run rq1-eval -- --split test --final  chạy trên phần đánh giá (CHỈ ở CV8.1, sau khi đã chốt tham số)
//
// So sánh 5 cách, mỗi cách dùng trọng số và ngưỡng đã chọn trên phần chỉnh tham số:
//   từ khoá (w = 1), ngữ nghĩa và kết hợp với vector mô tả đầy đủ (experiments/results/rq1-tune.json),
//   ngữ nghĩa và kết hợp với vector tên đơn lẻ (rq1-tune-name.json; chưa có tệp này thì chỉ báo top-1, top-3).
// Kết quả ghi ra experiments/results/rq1-eval-<split>.json (khác tệp rq1-tune.json của CV4.5).
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { listModels } from '../../server/src/services/modelLibrary.js';
import { getProvider } from '../../server/src/services/llm/provider.js';
import { buildKeywordIndex } from '../../server/src/services/retrieval/keywordSearch.js';
import { createSemanticSearcher } from '../../server/src/services/retrieval/semanticSearch.js';
import { DEFAULT_PARAMS } from '../../server/src/services/retrieval/hybridSearch.js';
import { pool } from '../../server/src/db/pool.js';
import { loadConcepts, scoreConcepts, evaluate, RESULTS_DIR } from './rq1-lib.js';

const pct = (x) => (x === null ? '–' : `${(x * 100).toFixed(1)}%`);

// Danh sách cách so sánh. tune: nội dung rq1-tune.json (vector mô tả đầy đủ);
// tuneName: nội dung rq1-tune-name.json (vector tên đơn lẻ) hoặc null nếu chưa dò
export function methods(tune, tuneName = null) {
  return [
    { key: 'keyword', name: 'Chỉ từ khoá', vector: 'full', weight: 1, threshold: tune.baselines.keywordOnly.threshold },
    { key: 'semantic-full', name: 'Chỉ ngữ nghĩa (mô tả đầy đủ)', vector: 'full', weight: 0, threshold: tune.baselines.semanticOnly.threshold },
    { key: 'hybrid-full', name: 'Kết hợp (mô tả đầy đủ)', vector: 'full', weight: DEFAULT_PARAMS.weight, threshold: DEFAULT_PARAMS.threshold },
    { key: 'semantic-name', name: 'Chỉ ngữ nghĩa (tên đơn lẻ)', vector: 'name', weight: 0, threshold: tuneName?.baselines.semanticOnly.threshold ?? null },
    { key: 'hybrid-name', name: 'Kết hợp (tên đơn lẻ)', vector: 'name', weight: tuneName?.chosen.weight ?? DEFAULT_PARAMS.weight, threshold: tuneName?.chosen.threshold ?? null },
  ];
}

async function main() {
  const { values } = parseArgs({ options: { split: { type: 'string', default: 'tune' }, final: { type: 'boolean', default: false } } });
  if (!['tune', 'test'].includes(values.split)) throw new Error('--split phải là tune hoặc test');
  if (values.split === 'test' && !values.final) {
    throw new Error('Phần đánh giá chỉ chạy ở CV8.1, sau khi đã chốt mọi tham số. Thêm --final nếu đúng là lúc đó.');
  }
  const tuneFile = path.join(RESULTS_DIR, 'rq1-tune.json');
  if (!fs.existsSync(tuneFile)) throw new Error('Chưa có experiments/results/rq1-tune.json; chạy npm run rq1-tune trước');
  const tune = JSON.parse(fs.readFileSync(tuneFile, 'utf8'));
  const tuneNameFile = path.join(RESULTS_DIR, 'rq1-tune-name.json');
  const tuneName = fs.existsSync(tuneNameFile) ? JSON.parse(fs.readFileSync(tuneNameFile, 'utf8')) : null;

  const models = await listModels();
  const concepts = loadConcepts(values.split);
  const keywordIndex = buildKeywordIndex(models);
  const scoredBy = {};
  for (const kind of ['full', 'name']) {
    const semanticSearcher = await createSemanticSearcher({ db: pool, provider: getProvider(), models, kind });
    scoredBy[kind] = await scoreConcepts(concepts, { keywordIndex, semanticSearcher });
  }

  const results = methods(tune, tuneName).map((m) => {
    const r = evaluate(scoredBy[m.vector], { weight: m.weight, threshold: m.threshold });
    const noThreshold = m.threshold === null;
    return {
      ...m,
      metrics: { ...r.metrics, accepted: noThreshold ? null : r.metrics.accepted, absentRejected: noThreshold ? null : r.metrics.absentRejected, objective: noThreshold ? null : r.metrics.objective },
      byType: r.byType,
      errors: noThreshold ? undefined : r.rows.filter((x) => !x.correct),
    };
  });

  const { present, absent } = results[0].metrics;
  console.log(`RQ1 trên phần ${values.split === 'tune' ? 'chỉnh tham số (sơ bộ)' : 'đánh giá'}: ${concepts.length} khái niệm (${present} có, ${absent} không có trong thư viện)\n`);
  console.log('| Cách | w | Ngưỡng | Top-1 | Top-3 | Chọn đúng | Nhận ra không có | Tiêu chí |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of results) {
    const m = r.metrics;
    console.log(`| ${r.name} | ${r.weight} | ${r.threshold ?? '–'} | ${pct(m.top1)} | ${pct(m.top3)} | ${pct(m.accepted)} | ${pct(m.absentRejected)} | ${pct(m.objective)} |`);
  }
  const types = Object.keys(results[0].byType);
  console.log(`\nTop-1 theo loại khái niệm (loại "absent": số khái niệm bị từ chối đúng):\n\n| Cách | ${types.join(' | ')} |\n| --- | ${types.map(() => '---').join(' | ')} |`);
  for (const r of results) {
    console.log(`| ${r.name} | ${types.map((t) => `${t === 'absent' ? (r.threshold === null ? '–' : r.byType[t].correct) : r.byType[t].top1}/${r.byType[t].n}`).join(' | ')} |`);
  }

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const out = path.join(RESULTS_DIR, `rq1-eval-${values.split}.json`);
  fs.writeFileSync(out, JSON.stringify({
    description: `RQ1 trên phần ${values.split} của bộ khái niệm (CV4.6${values.split === 'test' ? ', CV8.1' : ''}).`,
    createdAt: new Date().toISOString(),
    setup: { split: values.split, concepts: concepts.length, present, absent, embeddingModel: getProvider().defaultEmbeddingModel, tuneFile: 'experiments/results/rq1-tune.json' },
    results,
  }, null, 2) + '\n');
  console.log(`\nĐã ghi ${path.relative(process.cwd(), out)}`);
}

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
