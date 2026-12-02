// Tìm mô hình trong thư viện từ dòng lệnh (giai đoạn 4).
// Cách dùng (trong thư mục server):
//   npm run search -- "con meo"                     tìm kết hợp (CV4.4; cần Ollama và đã chạy embed-models)
//   npm run search -- "con meo" --mode keyword      chỉ tìm theo từ khoá (CV4.1; không cần Ollama, CSDL)
//   npm run search -- "con meo" --mode semantic     chỉ tìm theo ngữ nghĩa (CV4.3)
//   thêm --kind name để dùng vector tên đơn lẻ, --limit 10 để xem nhiều kết quả hơn
import { parseArgs } from 'node:util';
import { listModels } from '../services/modelLibrary.js';
import { buildKeywordIndex, keywordSearch } from '../services/retrieval/keywordSearch.js';
import { createSemanticSearcher } from '../services/retrieval/semanticSearch.js';
import { createHybridSearcher } from '../services/retrieval/hybridSearch.js';
import { getProvider } from '../services/llm/provider.js';
import { pool } from '../db/pool.js';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    mode: { type: 'string', default: 'hybrid' },
    kind: { type: 'string', default: 'full' },
    limit: { type: 'string', default: '5' },
  },
});
const query = positionals.join(' ').trim();
if (!query) {
  console.error('Cần nhập từ cần tìm, ví dụ: npm run search -- "con meo"');
  process.exit(1);
}
const limit = Number(values.limit);
const matchNote = (m) => (m ? `${m.how} ${m.kind}: ${m.text}` : '');

let exitCode = 0;
try {
  const models = await listModels();
  const keywordIndex = buildKeywordIndex(models);
  const semantic = () => createSemanticSearcher({ db: pool, provider: getProvider(), models, kind: values.kind });
  let lines;
  if (values.mode === 'keyword') {
    lines = keywordSearch(keywordIndex, query, { limit }).map((r) => `  ${r.score.toFixed(3)}  ${r.id.padEnd(16)} ${matchNote(r.match)}`);
  } else if (values.mode === 'semantic') {
    lines = (await (await semantic()).search(query, { limit })).map((r) => `  ${r.score.toFixed(3)}  ${r.id}`);
  } else if (values.mode === 'hybrid') {
    const hybrid = createHybridSearcher({ keywordIndex, semanticSearcher: await semantic() });
    const { modelId, results } = await hybrid.find(query, { limit });
    const { weight, threshold } = hybrid.params;
    console.log(`Điểm = ${weight} × từ khoá + ${Math.round((1 - weight) * 100) / 100} × ngữ nghĩa; ngưỡng ${threshold} (chọn ở CV4.5)`);
    lines = results.map((r) => `  ${r.score.toFixed(3)}  ${r.id.padEnd(16)} từ khoá ${r.keyword.toFixed(3)}  ngữ nghĩa ${r.semantic.toFixed(3)}  ${matchNote(r.match)}`);
    lines.push(modelId ? `→ Chọn: ${modelId}` : '→ Không có mô hình nào đạt ngưỡng: hiện thẻ chữ thay thế (BR09)');
  } else {
    throw new Error('--mode phải là hybrid, keyword hoặc semantic');
  }
  console.log(lines.length ? lines.join('\n') : `Không tìm thấy mô hình nào cho "${query}".`);
} catch (err) {
  console.error(`✗ ${err.message}`);
  exitCode = 1;
} finally {
  await pool.end();
}
process.exit(exitCode);
