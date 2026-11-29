// Kiểm thử bộ kiểm tra nội dung dàn ý (CV3.3). Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { checkOutline, preprocessRequest, buildSentence } from '../src/services/llm/outlineCheck.js';
import { EXAMPLE_OUTLINE } from '../src/services/llm/outlinePrompt.js';

const models = await listModels();
const check = (outline, slideCount) => checkOutline(outline, { models, slideCount });
const codes = (items) => items.map((x) => x.code).sort();
// Dàn ý một slide với quan hệ cho trước
const one = (relation, extra = {}) => ({
  title: 'Test',
  slides: [{ title: 'T', sentence: buildSentence(relation), vocabulary: [], scene: { objects: [relation.subject, relation.object, relation.object2].filter(Boolean), relations: [relation] }, ...extra }],
});

test('ví dụ mẫu không có lỗi, không cần sửa', () => {
  const r = check(EXAMPLE_OUTLINE, 2);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.fixes, []);
  assert.deepEqual(r.outline, EXAMPLE_OUTLINE);
});

test('câu mẫu dạng cố định', () => {
  assert.equal(buildSentence({ subject: 'cat', relation: 'under', object: 'table' }), 'The cat is under the table.');
  assert.equal(buildSentence({ subject: 'ball', relation: 'between', object: 'chair', object2: 'box' }), 'The ball is between the chair and the box.');
});

test('lỗi nhỏ được tự sửa: vật trùng, vật thừa, vật thiếu, object2 thừa, câu lệch', () => {
  const outline = {
    title: 'Test',
    slides: [
      { title: 'On', sentence: 'The apple is on the table.', vocabulary: [], scene: { objects: ['apple', 'banana', 'table', 'table'], relations: [{ subject: 'apple', relation: 'on', object: 'table' }] } },
      { title: 'Behind', sentence: 'The monkey is behind the tree.', vocabulary: [], scene: { objects: ['monkey'], relations: [{ subject: 'monkey', relation: 'behind', object: 'table', object2: 'chair' }] } },
    ],
  };
  const r = check(outline);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(codes(r.fixes), ['DUPLICATE_OBJECT', 'EXTRA_OBJECT', 'EXTRA_OBJECT2', 'MISSING_OBJECT', 'SENTENCE']);
  assert.deepEqual(r.outline.slides[0].scene.objects, ['apple', 'table']);
  assert.deepEqual(r.outline.slides[1].scene.objects, ['monkey', 'table']);
  assert.equal(r.outline.slides[1].sentence, 'The monkey is behind the table.');
  assert.deepEqual(r.outline.slides[1].vocabulary, ['monkey', 'table', 'behind']);
  assert.equal(outline.slides[0].scene.objects.length, 4, 'không sửa vào dàn ý gốc');
});

test('lỗi lớn: vật làm mốc sai vai trò (in the bed)', () => {
  const r = check(one({ subject: 'pillow', relation: 'in', object: 'bed' }));
  assert.deepEqual(codes(r.errors), ['WRONG_PLACE']);
  assert.match(r.errors[0].message, /cannot be "in" the bed\. Use one of: .*box/);
});

test('lỗi lớn: between thiếu vật thứ hai, vật đặt cạnh chính nó', () => {
  assert.deepEqual(codes(check(one({ subject: 'ball', relation: 'between', object: 'chair' })).errors), ['BETWEEN_NEEDS_TWO']);
  assert.deepEqual(codes(check(one({ subject: 'cat', relation: 'next to', object: 'cat' })).errors), ['SAME_OBJECT']);
});

test('lỗi lớn: không có quan hệ, vật không có trong thư viện', () => {
  const noRelation = one({ subject: 'cat', relation: 'under', object: 'table' });
  noRelation.slides[0].scene.relations = [];
  assert.deepEqual(codes(check(noRelation).errors), ['NO_RELATION']);
  assert.deepEqual(codes(check(one({ subject: 'cat', relation: 'under', object: 'tree' })).errors), ['UNKNOWN_OBJECT']);
});

test('số slide: thừa thì cắt (kể cả slide thừa có lỗi), thiếu thì sinh lại', () => {
  const ok = { subject: 'cat', relation: 'under', object: 'table' };
  const bad = { subject: 'pillow', relation: 'in', object: 'bed' };
  const three = { title: 'T', slides: [one(ok).slides[0], one(ok).slides[0], one(bad).slides[0]] };
  const trimmed = check(three, 2);
  assert.equal(trimmed.outline.slides.length, 2);
  assert.deepEqual(codes(trimmed.fixes), ['TOO_MANY_SLIDES']);
  assert.deepEqual(trimmed.errors, []);
  assert.deepEqual(codes(check(three, 4).errors), ['TOO_FEW_SLIDES', 'WRONG_PLACE']);
});

test('giới từ trong yêu cầu: đổi từ đồng nghĩa, cảnh báo từ không hỗ trợ', () => {
  const r = preprocessRequest('Dạy beside, inside và at cho lớp 3; thêm Below');
  assert.equal(r.request, 'Dạy next to, in và at cho lớp 3; thêm under');
  assert.deepEqual(r.unsupported, ['at']);
  assert.equal(r.warnings.length, 4);
  // Không bắt nhầm chữ nằm trong từ khác (cat, nearby, overall)
  assert.deepEqual(preprocessRequest('The cat is nearby, overall fine').unsupported, []);
  assert.deepEqual(preprocessRequest('Bài học về in, on, under').warnings, []);
});
