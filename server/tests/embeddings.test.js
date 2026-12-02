// Kiểm thử tạo vector ngữ nghĩa cho thư viện (CV4.2) bằng nhà cung cấp giả, không cần Ollama. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { embeddingText, buildEmbeddings, saveEmbeddings } from '../src/services/retrieval/embeddings.js';

const models = await listModels();
const bag = models.find((m) => m.id === 'school-bag');

test('đoạn chữ: tên đơn lẻ và mô tả đầy đủ', () => {
  assert.equal(embeddingText(bag, 'name'), 'school bag');
  const full = embeddingText(bag, 'full');
  for (const part of [bag.nameEn, bag.nameVi, ...bag.tagsEn, ...bag.tagsVi]) assert.ok(full.includes(part), part);
  assert.throws(() => embeddingText(bag, 'abc'));
});

test('mỗi loại gọi embed một lần cho cả thư viện, giữ đúng thứ tự', async () => {
  const calls = [];
  const provider = {
    defaultEmbeddingModel: 'fake-embed',
    embed: async ({ texts, model }) => { calls.push({ n: texts.length, model }); return texts.map((t) => [t.length, 1]); },
  };
  const rows = await buildEmbeddings(models, { provider });
  assert.deepEqual(calls, [{ n: models.length, model: 'fake-embed' }, { n: models.length, model: 'fake-embed' }]);
  assert.equal(rows.length, models.length * 2);
  const r = rows.find((x) => x.model_id === 'school-bag' && x.kind === 'name');
  assert.deepEqual(r.vector, ['school bag'.length, 1]);
});

test('chưa nạp thư viện vào CSDL thì báo lỗi dễ hiểu, không ghi gì', async () => {
  const queries = [];
  const client = {
    query: async (sql) => { queries.push(sql.trim().split(/\s+/)[0]); return { rows: [] }; },
    release: () => {},
  };
  await assert.rejects(
    saveEmbeddings([{ model_id: 'cat', kind: 'name', embedding_model: 'm', vector: [1] }], { connect: async () => client }),
    /chạy npm run import-models trước/,
  );
  assert.ok(!queries.includes('INSERT'));
});
