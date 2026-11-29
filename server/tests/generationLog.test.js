// Kiểm thử ghi nhật ký lần sinh (CV3.4) bằng CSDL giả, không cần PostgreSQL. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { generateOutline } from '../src/services/llm/outlineGenerator.js';
import { toGenerationRow, saveGeneration } from '../src/services/generationLog.js';
import { EXAMPLE_OUTLINE } from '../src/services/llm/outlinePrompt.js';

const models = await listModels();
const input = { request: 'Bài học về under, between', grade: 3, slideCount: 2 };
// Nhà cung cấp LLM giả (CV3.6)
const fake = (chat) => ({ name: 'fake', defaultModel: 'fake-model', chat });

test('thành công: ghi dàn ý, số lần thử, chi tiết từng lần', async () => {
  const result = await generateOutline(input, { models, provider: fake(async () => JSON.stringify(EXAMPLE_OUTLINE)), model: 'm1' });
  const row = toGenerationRow({ input, result });
  assert.equal(row.status, 'SUCCESS');
  assert.equal(row.llm_model, 'm1');
  assert.equal(row.attempts, 1);
  assert.equal(row.grade, 3);
  assert.equal(row.slide_count, 2);
  assert.deepEqual(row.outline, EXAMPLE_OUTLINE);
  assert.equal(row.attempt_log.length, 1);
  assert.equal(row.error, null);
});

test('thất bại sau 3 lần: không có dàn ý, ghi lỗi và 3 lần thử', async () => {
  const error = await generateOutline(input, { models, provider: fake(async () => 'không phải JSON') }).catch((e) => e);
  const row = toGenerationRow({ input, model: 'm1', error });
  assert.equal(row.status, 'FAILED');
  assert.equal(row.outline, null);
  assert.equal(row.attempts, 3);
  assert.equal(row.attempt_log.length, 3);
  assert.match(row.error, /3 lần thử/);
});

test('Ollama lỗi ngay lần đầu: vẫn ghi được, tính 1 lần thử', async () => {
  const error = await generateOutline(input, {
    models,
    provider: fake(async () => { throw new Error('Không kết nối được Ollama'); }),
  }).catch((e) => e);
  const row = toGenerationRow({ input, model: 'm1', error });
  assert.equal(row.attempts, 1);
  assert.deepEqual(row.attempt_log, []);
  assert.equal(row.error, 'Không kết nối được Ollama');
});

test('saveGeneration gửi câu INSERT có tham số, JSON được chuyển thành chuỗi', async () => {
  const calls = [];
  const db = { query: async (sql, params) => { calls.push({ sql, params }); return { rows: [{ id: '7' }] }; } };
  const result = await generateOutline(input, { models, provider: fake(async () => JSON.stringify(EXAMPLE_OUTLINE)), model: 'm1' });
  assert.equal(await saveGeneration({ input, result }, db), '7');
  assert.match(calls[0].sql, /^INSERT INTO generations \(lesson_id, .*attempt_log\) VALUES \(\$1, .*\$11\) RETURNING id$/);
  assert.equal(typeof calls[0].params[5], 'string');
  assert.deepEqual(JSON.parse(calls[0].params[5]), EXAMPLE_OUTLINE);
});
