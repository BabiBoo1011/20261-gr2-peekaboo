// Kiểm thử sinh trọn bài giảng (CV5.10) bằng LLM giả, không cần Ollama hay CSDL. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv';
import { listModels } from '../src/services/modelLibrary.js';
import { generateLesson } from '../src/services/lessonGenerator.js';
import { startJob, getJob } from '../src/services/generationJobs.js';
import { parseGenerateBody } from '../src/controllers/generationController.js';
import { EXAMPLE_OUTLINE } from '../src/services/llm/outlinePrompt.js';

const models = await listModels();
const validateScene = new Ajv({ allErrors: true }).compile(
  JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../shared/schemas/scene.schema.json'), 'utf8')),
);
const fake = { name: 'fake', defaultModel: 'fake-model', chat: async () => JSON.stringify(EXAMPLE_OUTLINE), embed: async () => [] };

test('mô tả → dàn ý → mô hình → cảnh: mỗi slide có cảnh đúng cấu trúc, đúng quan hệ, có nghĩa tiếng Việt', async () => {
  const steps = [];
  const { lesson } = await generateLesson({ request: 'x', slideCount: 2 }, { models, provider: fake, db: null, onStep: (s) => steps.push(s) });
  assert.deepEqual(steps, ['outline', 'retrieval', 'layout']);
  assert.equal(lesson.slides.length, 2);
  for (const s of lesson.slides) {
    assert.ok(validateScene(s.scene), JSON.stringify(validateScene.errors));
    assert.equal(s.layout.ok, true);
    assert.ok(s.sentenceVi);
    assert.ok(s.scene.objects.every((o) => o.modelId));
  }
  assert.equal(lesson.slides[0].sentenceVi, 'Con mèo ở dưới cái bàn.');
  assert.deepEqual(lesson.slides[1].scene.objects.map((o) => o.key), ['chair', 'ball', 'box']);
});

test('công việc chạy nền: running → done kèm kết quả; lỗi thì failed kèm thông báo', async () => {
  const id = startJob(async (setStep) => { setStep('layout'); return { ok: 1 }; });
  assert.equal(getJob(id).status, 'running');
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual([getJob(id).status, getJob(id).step, getJob(id).result.ok], ['done', 'done', 1]);
  const bad = startJob(async () => { throw new Error('hỏng'); });
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual([getJob(bad).status, getJob(bad).error], ['failed', 'hỏng']);
  assert.equal(getJob('khong-co'), null);
  // Chỉ người tạo xem được công việc (CV6.1)
  const mine = startJob(async () => 1, { ownerId: 7 });
  assert.equal(getJob(mine, 7).status, 'running');
  assert.equal(getJob(mine, 8), null);
  assert.equal(getJob(mine), null);
});

test('kiểm tra dữ liệu gửi lên: thiếu mô tả, khối lớp, số slide sai thì báo lỗi; mặc định 3 slide', () => {
  assert.match(parseGenerateBody({}).error, /mô tả/);
  assert.match(parseGenerateBody({ request: 'x', grade: 6 }).error, /Khối lớp/);
  assert.match(parseGenerateBody({ request: 'x', slideCount: 11 }).error, /Số slide/);
  assert.deepEqual(parseGenerateBody({ request: ' Bài học ', grade: '3' }).input, { request: 'Bài học', grade: 3, slideCount: 3 });
});
