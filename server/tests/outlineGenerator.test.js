// Kiểm thử mô-đun sinh dàn ý (CV3.2) bằng LLM giả, không cần Ollama. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { generateOutline, OutlineGenerationError, MAX_ATTEMPTS } from '../src/services/llm/outlineGenerator.js';
import { EXAMPLE_OUTLINE } from '../src/services/llm/outlinePrompt.js';

const models = await listModels();

// LLM giả: trả lần lượt các câu trả lời cho trước, ghi lại các lần được gọi
function fakeChat(replies) {
  const calls = [];
  const chat = async (req) => {
    calls.push(structuredClone(req));
    const reply = replies[Math.min(calls.length - 1, replies.length - 1)];
    return typeof reply === 'string' ? reply : JSON.stringify(reply);
  };
  return { chat, calls };
}
const wrongPlace = structuredClone(EXAMPLE_OUTLINE);
wrongPlace.slides[0].scene.relations[0] = { subject: 'cat', relation: 'in', object: 'table' };
wrongPlace.slides[0].sentence = 'The cat is in the table.';

test('đúng ngay lần đầu: 1 lần gọi, gửi kèm schema có danh sách vật', async () => {
  const { chat, calls } = fakeChat([EXAMPLE_OUTLINE]);
  const r = await generateOutline({ request: 'Bài học về under, between', grade: 3, slideCount: 2 }, { models, provider: { name: 'fake', chat } });
  assert.equal(r.attempts, 1);
  assert.equal(calls.length, 1);
  assert.deepEqual(r.outline, EXAMPLE_OUTLINE);
  assert.deepEqual(r.vietnamese.map((v) => v.sentenceVi), ['Con mèo ở dưới cái bàn.', 'Quả bóng ở giữa cái ghế và cái hộp.']);
  const enumNames = calls[0].format.properties.slides.items.properties.scene.properties.objects.items.enum;
  assert.equal(enumNames.length, models.length);
  assert.match(calls[0].messages[1].content, /Grade: 3/);
});

test('lỗi lớn thì sinh lại, gửi kèm danh sách lỗi cho LLM', async () => {
  const { chat, calls } = fakeChat([wrongPlace, EXAMPLE_OUTLINE]);
  const r = await generateOutline({ request: 'x', slideCount: 2 }, { models, provider: { name: 'fake', chat } });
  assert.equal(r.attempts, 2);
  const retry = calls[1].messages;
  assert.equal(retry.at(-2).role, 'assistant');
  assert.match(retry.at(-1).content, /cannot be "in" the table/);
  assert.deepEqual(r.log.map((l) => l.errors.length > 0), [true, false]);
});

test('trả lời không phải JSON cũng được sinh lại', async () => {
  const { chat } = fakeChat(['không phải JSON', EXAMPLE_OUTLINE]);
  const r = await generateOutline({ request: 'x' }, { models, provider: { name: 'fake', chat } });
  assert.equal(r.attempts, 2);
  assert.equal(r.log[0].errors[0].code, 'INVALID_JSON');
});

test(`sau ${MAX_ATTEMPTS} lần vẫn lỗi thì báo lỗi kèm nhật ký (BR03)`, async () => {
  const { chat, calls } = fakeChat([wrongPlace]);
  await assert.rejects(
    generateOutline({ request: 'x' }, { models, provider: { name: 'fake', chat } }),
    (err) => err instanceof OutlineGenerationError && err.log.length === MAX_ATTEMPTS,
  );
  assert.equal(calls.length, MAX_ATTEMPTS);
});

test('giới từ đồng nghĩa được đổi trước khi gửi, kèm cảnh báo', async () => {
  const { chat, calls } = fakeChat([EXAMPLE_OUTLINE]);
  const r = await generateOutline({ request: 'Dạy beside và at' }, { models, provider: { name: 'fake', chat } });
  assert.match(calls[0].messages[1].content, /Dạy next to và at/);
  assert.equal(r.warnings.length, 2);
});
