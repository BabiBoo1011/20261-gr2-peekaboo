// Kiểm thử lớp nhà cung cấp LLM (CV3.6, NFR06). Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROVIDERS, getProvider } from '../src/services/llm/provider.js';
import { listModels } from '../src/services/modelLibrary.js';
import { generateOutline } from '../src/services/llm/outlineGenerator.js';
import { EXAMPLE_OUTLINE } from '../src/services/llm/outlinePrompt.js';

test('mọi nhà cung cấp đủ giao diện chung', () => {
  for (const [key, p] of Object.entries(PROVIDERS)) {
    assert.equal(p.name, key);
    assert.equal(typeof p.defaultModel, 'string');
    assert.equal(typeof p.chat, 'function');
    assert.equal(typeof p.embed, 'function');
    assert.equal(typeof p.defaultEmbeddingModel, 'string');
    assert.equal(typeof p.check, 'function');
  }
});

test('mặc định là ollama; tên sai thì báo lỗi kèm danh sách', () => {
  assert.equal(getProvider().name, 'ollama');
  assert.throws(() => getProvider('abc'), /Không có nhà cung cấp LLM "abc"\. Chọn một trong: ollama/);
});

test('đổi nhà cung cấp và mô hình không cần sửa bộ sinh dàn ý', async () => {
  const seen = [];
  const other = { name: 'other', defaultModel: 'other-model', chat: async (req) => { seen.push(req.model); return JSON.stringify(EXAMPLE_OUTLINE); } };
  const models = await listModels();
  const r1 = await generateOutline({ request: 'x' }, { models, provider: other });
  const r2 = await generateOutline({ request: 'x' }, { models, provider: other, model: 'm2' });
  assert.deepEqual([r1.provider, r1.model, r2.model], ['other', 'other-model', 'm2']);
  assert.deepEqual(seen, ['other-model', 'm2']);
});
