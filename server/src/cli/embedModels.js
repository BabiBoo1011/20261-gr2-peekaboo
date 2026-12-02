// Tạo vector ngữ nghĩa cho toàn bộ thư viện và lưu vào CSDL (CV4.2).
// Cần: Ollama đang chạy có mô hình bge-m3; đã chạy npm run import-models.
// Cách dùng (trong thư mục server): npm run embed-models   (thêm --kind name hoặc --kind full để chỉ tạo một loại)
// Chạy lại mỗi khi tên hoặc thẻ trong catalog.json thay đổi (sau import-models).
import { parseArgs } from 'node:util';
import { listModels } from '../services/modelLibrary.js';
import { getProvider } from '../services/llm/provider.js';
import { EMBEDDING_KINDS, buildEmbeddings, saveEmbeddings } from '../services/retrieval/embeddings.js';
import { pool } from '../db/pool.js';

const { values } = parseArgs({ options: { kind: { type: 'string' }, model: { type: 'string' } } });
const kinds = values.kind ? [values.kind] : EMBEDDING_KINDS;
if (!kinds.every((k) => EMBEDDING_KINDS.includes(k))) {
  console.error(`--kind phải là một trong: ${EMBEDDING_KINDS.join(', ')}`);
  process.exit(1);
}

let exitCode = 0;
try {
  const provider = getProvider();
  const embeddingModel = values.model ?? provider.defaultEmbeddingModel;
  const models = await listModels();
  const t0 = Date.now();
  const rows = await buildEmbeddings(models, { provider, embeddingModel, kinds });
  const seconds = ((Date.now() - t0) / 1000).toFixed(1);
  const saved = await saveEmbeddings(rows, pool);
  console.log(`✓ ${embeddingModel}: tạo ${saved} vector (${models.length} mô hình × ${kinds.join(', ')}, ${rows[0].vector.length} chiều) trong ${seconds} giây, đã lưu vào model_embeddings.`);
} catch (err) {
  console.error(`✗ Không tạo được vector: ${err.message}`);
  exitCode = 1;
} finally {
  await pool.end();
}
process.exit(exitCode);
