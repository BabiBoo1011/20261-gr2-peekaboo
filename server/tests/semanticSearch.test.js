// Kiểm thử tìm theo ngữ nghĩa (CV4.3) bằng vector giả, không cần Ollama hay PostgreSQL. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cosine, buildSemanticIndex, semanticSearch, createSemanticSearcher } from '../src/services/retrieval/semanticSearch.js';

const vectors = new Map([
  ['cat', [1, 0, 0]],
  ['dog', [0.8, 0.6, 0]],
  ['table', [0, 0, 2]], // chưa chuẩn hoá độ dài: cosin vẫn đúng
]);

test('cosin: cùng hướng 1, vuông góc 0, không phụ thuộc độ dài', () => {
  assert.equal(cosine([1, 0], [3, 0]), 1);
  assert.equal(cosine([1, 0], [0, 5]), 0);
  assert.equal(cosine([0, 0], [1, 0]), 0);
});

test('xếp hạng theo độ tương đồng, giới hạn số kết quả', () => {
  const index = buildSemanticIndex(vectors);
  assert.deepEqual(semanticSearch(index, [1, 0.1, 0], { limit: 2 }).map((r) => r.id), ['cat', 'dog']);
  assert.deepEqual(semanticSearch(index, [0, 0, 1])[0], { id: 'table', score: 1 });
});

test('chỉ tìm trong các mô hình được phép; báo mô hình chưa có vector', () => {
  const index = buildSemanticIndex(vectors, ['dog', 'table', 'pig']);
  assert.deepEqual(index.entries.map((e) => e.id), ['dog', 'table']);
  assert.deepEqual(index.missing, ['pig']);
});

test('bộ tìm: nạp vector từ CSDL, nhớ vector của câu tìm', async () => {
  const db = { query: async () => ({ rows: [...vectors].map(([model_id, vector]) => ({ model_id, vector })) }) };
  let calls = 0;
  const provider = { defaultEmbeddingModel: 'fake', embed: async ({ texts }) => { calls++; return texts.map(() => [1, 0, 0]); } };
  const searcher = await createSemanticSearcher({ db, provider, models: [{ id: 'cat' }, { id: 'dog' }] });
  assert.equal((await searcher.search('kitten'))[0].id, 'cat');
  await searcher.search(' kitten ');
  assert.equal(calls, 1);
  assert.deepEqual(await searcher.search('  '), []);
});

test('chưa có vector trong CSDL thì báo chạy embed-models', async () => {
  const db = { query: async () => ({ rows: [] }) };
  const provider = { defaultEmbeddingModel: 'fake', embed: async () => [] };
  await assert.rejects(createSemanticSearcher({ db, provider, models: [{ id: 'cat' }] }), /chạy npm run embed-models trước/);
});
