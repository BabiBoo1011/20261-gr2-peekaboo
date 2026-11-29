// Kiểm tra bộ đề RQ3 (CV3.5): đúng cấu trúc, đa dạng, và cảnh báo tiền xử lý khớp nhãn. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PREPOSITIONS, TOPICS, MAX_SLIDES } from '../../shared/constants.js';
import { preprocessRequest } from '../src/services/llm/outlineCheck.js';

const data = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../experiments/data/rq3-prompts.json'), 'utf8'));
const prompts = data.prompts;
const TYPES = ['basic', 'no-topic', 'no-preposition', 'synonym', 'unsupported', 'all-7', 'story'];

test('khoảng 20 đề, id không trùng, trường hợp lệ', () => {
  assert.equal(prompts.length, 20);
  assert.equal(new Set(prompts.map((p) => p.id)).size, prompts.length);
  for (const p of prompts) {
    assert.ok(['vi', 'en', 'mixed'].includes(p.lang), p.id);
    assert.ok(p.grade >= 1 && p.grade <= 5, p.id);
    assert.ok(p.slideCount >= 1 && p.slideCount <= MAX_SLIDES, p.id);
    assert.ok(TYPES.includes(p.type), p.id);
    const { prepositions, topics } = p.expected;
    if (prepositions) for (const x of prepositions) assert.ok(PREPOSITIONS.includes(x), `${p.id}: ${x}`);
    if (topics) for (const x of topics) assert.ok(TOPICS.includes(x), `${p.id}: ${x}`);
    // Đủ slide cho các giới từ được yêu cầu
    if (prepositions) assert.ok(prepositions.length <= p.slideCount, p.id);
  }
});

test('đa dạng: đủ 5 khối lớp, cả 3 loại ngôn ngữ, mọi loại đề, mọi giới từ và chủ đề', () => {
  for (let g = 1; g <= 5; g++) assert.ok(prompts.filter((p) => p.grade === g).length >= 3, `lớp ${g}`);
  for (const lang of ['vi', 'en', 'mixed']) assert.ok(prompts.some((p) => p.lang === lang), lang);
  for (const t of TYPES) assert.ok(prompts.some((p) => p.type === t), t);
  const preps = new Set(prompts.flatMap((p) => p.expected.prepositions ?? []));
  assert.deepEqual([...preps].sort(), [...PREPOSITIONS].sort());
  const topics = new Set(prompts.flatMap((p) => p.expected.topics ?? []));
  assert.deepEqual([...topics].sort(), [...TOPICS].sort());
});

test('số cảnh báo tiền xử lý khớp nhãn (A8)', () => {
  for (const p of prompts) {
    assert.equal(preprocessRequest(p.request).warnings.length, p.expected.warnings, `${p.id}: ${p.request}`);
  }
});

test('đề có từ đồng nghĩa: sau khi đổi, yêu cầu chứa đúng các giới từ được nhãn', () => {
  for (const p of prompts.filter((x) => x.type === 'synonym')) {
    const { request } = preprocessRequest(p.request);
    for (const prep of p.expected.prepositions) assert.match(request, new RegExp(`\\b${prep}\\b`), `${p.id}: ${prep}`);
  }
});
