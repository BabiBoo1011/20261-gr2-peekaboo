// Kiểm thử gắn vật trong dàn ý với mô hình (mốc M3). Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { createObjectResolver, resolveOutline } from '../src/services/retrieval/objectResolver.js';
import { EXAMPLE_OUTLINE } from '../src/services/llm/outlinePrompt.js';

const models = await listModels();

test('tên vật trùng tên mô hình: lấy luôn, không cần bộ tìm', async () => {
  let created = 0;
  const resolve = createObjectResolver({ models, getSearcher: async () => { created++; return null; } });
  const slides = await resolveOutline(EXAMPLE_OUTLINE, resolve);
  assert.deepEqual(slides.map((s) => s.map((o) => o.modelId)), [['cat', 'table'], ['ball', 'chair', 'box']]);
  assert.ok(slides.flat().every((o) => o.how === 'name'));
  assert.deepEqual((await resolve('School Bag')).modelId, 'school-bag');
  assert.equal(created, 0);
});

test('không trùng tên: dùng bộ tìm (tạo một lần), dưới ngưỡng thì không gắn', async () => {
  let created = 0;
  const searcher = { find: async (q) => (q === 'kitten' ? { modelId: 'cat', results: [{ id: 'cat', score: 0.8 }] } : { modelId: null, results: [{ id: 'bird', score: 0.3 }] }) };
  const resolve = createObjectResolver({ models, getSearcher: async () => { created++; return searcher; } });
  assert.deepEqual(await resolve('kitten'), { name: 'kitten', modelId: 'cat', how: 'search', score: 0.8 });
  assert.deepEqual(await resolve('kite'), { name: 'kite', modelId: null, how: 'search', score: 0.3 });
  assert.equal(created, 1);
});

test('không có bộ tìm thì vật không trùng tên không được gắn', async () => {
  const resolve = createObjectResolver({ models });
  assert.equal((await resolve('kitten')).modelId, null);
});
