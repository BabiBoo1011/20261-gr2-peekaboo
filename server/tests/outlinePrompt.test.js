// Kiểm thử prompt sinh dàn ý (CV3.1). Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv';
import { PREPOSITIONS } from '../../shared/constants.js';
import { listModels } from '../src/services/modelLibrary.js';
import { buildSystemPrompt, buildUserPrompt, buildOutlineFormat, EXAMPLE_OUTLINE } from '../src/services/llm/outlinePrompt.js';

const models = await listModels();
const prompt = buildSystemPrompt(models);
const outlineSchema = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../shared/schemas/outline.schema.json'), 'utf8'));

test('prompt có đủ 7 giới từ', () => {
  for (const p of PREPOSITIONS) assert.ok(prompt.includes(p), `thiếu "${p}"`);
});

test('prompt có tên của mọi vật trong thư viện', () => {
  const missing = models.filter((m) => !prompt.includes(m.nameEn)).map((m) => m.nameEn);
  assert.deepEqual(missing, []);
});

test('prompt liệt kê vật có mặt đỡ, có gầm, có lòng chứa', () => {
  assert.match(prompt, /"on": put the thing on one of: .*\btable\b/);
  assert.match(prompt, /"under": put the thing under one of: .*\bbed\b/);
  assert.match(prompt, /"in": put the thing in one of: .*\bbox\b/);
  // Con mèo không có lòng chứa nên không được nằm trong danh sách "in"
  assert.doesNotMatch(prompt.match(/"in": put the thing in one of: (.*)/)[1], /\bcat\b/);
});

test('ví dụ mẫu hợp lệ theo outline.schema.json', () => {
  const validate = new Ajv().compile(outlineSchema);
  assert.ok(validate(EXAMPLE_OUTLINE));
});

test('ví dụ mẫu chỉ dùng vật có trong thư viện', () => {
  const names = new Set(models.map((m) => m.nameEn));
  for (const slide of EXAMPLE_OUTLINE.slides) {
    for (const o of slide.scene.objects) assert.ok(names.has(o), `"${o}" không có trong thư viện`);
  }
});

test('schema gửi cho Ollama chỉ nhận tên vật có trong thư viện', () => {
  const format = buildOutlineFormat(outlineSchema, models);
  const validate = new Ajv().compile(format);
  assert.ok(validate(EXAMPLE_OUTLINE), 'ví dụ mẫu phải hợp lệ');
  const invented = structuredClone(EXAMPLE_OUTLINE);
  invented.slides[0].scene.objects = ['cat', 'tree'];
  assert.equal(validate(invented), false, 'vật "tree" phải bị từ chối');
  const badRelation = structuredClone(EXAMPLE_OUTLINE);
  badRelation.slides[0].scene.relations[0].object = 'house';
  assert.equal(validate(badRelation), false, 'quan hệ trỏ tới "house" phải bị từ chối');
  // Tệp schema dùng chung không bị sửa
  assert.equal(outlineSchema.properties.slides.items.properties.scene.properties.objects.items.enum, undefined);
});

test('schema gửi cho Ollama đặt "scene" trước "sentence"', () => {
  const order = Object.keys(buildOutlineFormat(outlineSchema, models).properties.slides.items.properties);
  assert.ok(order.indexOf('scene') < order.indexOf('sentence'), order.join(', '));
});

test('prompt người dùng ghi rõ khối lớp và số slide', () => {
  const user = buildUserPrompt({ request: ' Bài học về in, on, under ', grade: 3, slideCount: 4 }).split('\n');
  assert.equal(user[0], 'Teacher request: Bài học về in, on, under');
  assert.equal(user[1], 'Grade: 3');
  assert.equal(user.at(-1), 'Number of slides: 4');
  assert.equal(buildUserPrompt({ request: 'Animals' }), 'Teacher request: Animals');
});

test('lớp 1–2 có luật riêng: vật quen thuộc, ưu tiên in, on, under', () => {
  assert.match(buildUserPrompt({ request: 'x', grade: 1 }), /very common objects.*Prefer in, on and under/s);
  assert.match(buildUserPrompt({ request: 'x', grade: 2 }), /very common objects/);
  assert.doesNotMatch(buildUserPrompt({ request: 'x', grade: 4 }), /very common objects/);
});
