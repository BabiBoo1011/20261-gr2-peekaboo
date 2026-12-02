// Kiểm thử tìm theo từ khoá (CV4.1). Ví dụ tự soạn, không lấy từ phần đánh giá của bộ RQ1. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { analyze, singular, foldDiacritics } from '../src/services/retrieval/text.js';
import { buildKeywordIndex, keywordSearch } from '../src/services/retrieval/keywordSearch.js';

const index = buildKeywordIndex(await listModels());
const top = (q) => keywordSearch(index, q)[0];

test('chuẩn hoá: số ít, bỏ dấu, bỏ loại từ và từ thừa', () => {
  assert.deepEqual(['cats', 'boxes', 'strawberries', 'mice', 'glasses', 'bus', 'tomatoes'].map(singular),
    ['cat', 'box', 'strawberry', 'mouse', 'glass', 'bus', 'tomato']);
  assert.equal(foldDiacritics('Đĩa bánh mì'), 'Dia banh mi');
  assert.deepEqual(analyze('Cái Bàn Học').tokens, ['bàn', 'học']);
  assert.deepEqual(analyze('the Teddy-Bears').tokens, ['teddy', 'bear']);
  assert.deepEqual(analyze('cái').tokens, ['cái']);
  assert.equal(analyze('con meo').accented, false);
});

test('trùng tên được 1 điểm, trùng thẻ 0,9 điểm', () => {
  assert.deepEqual([top('Elephant').id, top('Elephant').score], ['elephant', 1]);
  assert.deepEqual([top('con voi').id, top('con voi').score], ['elephant', 1]);
  assert.equal(top('kitten').id, 'cat');
  assert.equal(top('kitten').score, 0.9);
});

test('số nhiều và viết hoa vẫn khớp', () => {
  assert.equal(top('Apples').id, 'apple');
  assert.equal(top('Teddy Bears').id, 'teddy-bear');
});

test('gõ không dấu khớp bản bỏ dấu; có dấu khác thì không khớp nhầm', () => {
  assert.deepEqual([top('con ga con').id, top('con ga con').match.how], ['chick', 'folded']);
  assert.equal(top('qua dua hau').id, 'watermelon');
  assert.equal(keywordSearch(index, 'bạn').length, 0); // "bạn" không phải "bàn"
});

test('khớp một phần được điểm thấp hơn hẳn trùng hẳn', () => {
  const r = top('bag');
  assert.equal(r.id, 'school-bag');
  assert.equal(r.match.how, 'partial');
  assert.ok(r.score < 0.5);
});

test('không có từ nào chung thì không trả về gì', () => {
  assert.deepEqual(keywordSearch(index, 'helicopter'), []);
  assert.deepEqual(keywordSearch(index, 'the a of'), []);
});
