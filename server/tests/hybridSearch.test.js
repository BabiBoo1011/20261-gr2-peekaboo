// Kiểm thử tìm kết hợp (CV4.4) bằng điểm giả, không cần Ollama hay PostgreSQL. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combineScores, pickModel, createHybridSearcher } from '../src/services/retrieval/hybridSearch.js';
import { buildKeywordIndex } from '../src/services/retrieval/keywordSearch.js';

const keyword = [{ id: 'cat', score: 1, match: { text: 'cat', kind: 'name', how: 'exact' } }];
const semantic = [{ id: 'dog', score: 0.7 }, { id: 'cat', score: 0.6 }, { id: 'pig', score: 0.2 }];

test('điểm = w × từ khoá + (1 − w) × ngữ nghĩa; thiếu điểm từ khoá thì tính 0', () => {
  const r = combineScores(keyword, semantic, { weight: 0.5 });
  assert.deepEqual(r.map((x) => [x.id, x.score]), [['cat', 0.8], ['dog', 0.35], ['pig', 0.1]]);
  assert.equal(r[0].match.how, 'exact');
  assert.equal(r[1].keyword, 0);
});

test('w = 0 chỉ còn ngữ nghĩa, w = 1 chỉ còn từ khoá', () => {
  assert.equal(combineScores(keyword, semantic, { weight: 0 })[0].id, 'dog');
  assert.equal(combineScores(keyword, semantic, { weight: 1 })[0].id, 'cat');
});

test('ngưỡng (BR09): dưới ngưỡng thì không chọn mô hình nào', () => {
  const r = combineScores(keyword, semantic, { weight: 0.5 });
  assert.equal(pickModel(r, { threshold: 0.8 }), 'cat');
  assert.equal(pickModel(r, { threshold: 0.81 }), null);
  assert.equal(pickModel([], { threshold: 0 }), null);
});

test('bộ tìm kết hợp gộp từ khoá thật với ngữ nghĩa giả', async () => {
  const models = [
    { id: 'cat', nameEn: 'cat', nameVi: 'con mèo', tagsEn: ['kitten'], tagsVi: [] },
    { id: 'dog', nameEn: 'dog', nameVi: 'con chó', tagsEn: ['puppy'], tagsVi: [] },
  ];
  const semanticSearcher = { search: async () => [{ id: 'dog', score: 0.6 }, { id: 'cat', score: 0.5 }] };
  const hybrid = createHybridSearcher({ keywordIndex: buildKeywordIndex(models), semanticSearcher, params: { weight: 0.5, threshold: 0.5 } });
  const found = await hybrid.find('con meo');
  assert.equal(found.modelId, 'cat'); // 0,5 × 0,9 + 0,5 × 0,5 = 0,7
  assert.equal(found.results[0].score, 0.7);
  // Không khớp từ khoá nào: điểm cao nhất chỉ còn 0,5 × 0,6 = 0,3 < ngưỡng 0,5 → không chọn
  const none = await hybrid.find('helicopter');
  assert.equal(none.modelId, null);
  assert.deepEqual([none.results[0].id, none.results[0].score], ['dog', 0.3]);
});
