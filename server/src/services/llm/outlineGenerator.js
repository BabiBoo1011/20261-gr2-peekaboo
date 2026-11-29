// Sinh dàn ý bài giảng (CV3.2): gọi LLM với JSON Schema, kiểm tra nội dung (CV3.3),
// tự sửa lỗi nhỏ, còn lỗi lớn thì gửi lại danh sách lỗi cho LLM sửa; tối đa 3 lần (BR03).
import fs from 'node:fs';
import path from 'node:path';
import { getProvider } from './provider.js';
import { buildSystemPrompt, buildUserPrompt, buildOutlineFormat } from './outlinePrompt.js';
import { checkOutline, preprocessRequest } from './outlineCheck.js';
import { buildNameMap, slideVi } from '../../../../shared/vietnamese.js';

export const MAX_ATTEMPTS = 3; // BR03
const OUTLINE_SCHEMA = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, '../../../../shared/schemas/outline.schema.json'), 'utf8'),
);

// Lỗi khi đã thử đủ số lần mà dàn ý vẫn còn lỗi lớn; log ghi lại từng lần thử (dùng cho RQ3)
export class OutlineGenerationError extends Error {
  constructor(message, log, durationMs) {
    super(message);
    this.name = 'OutlineGenerationError';
    this.log = log;
    this.attempts = log.length;
    this.durationMs = durationMs;
  }
}

function feedback(errors) {
  return `Your JSON has these problems:\n${errors.map((e) => `- ${e.message}`).join('\n')}\nFix them and reply with the full corrected JSON.`;
}

/**
 * input: { request, grade?, slideCount? }
 * deps:  { models (thư viện, không gồm mô hình bị ẩn), provider? (nhà cung cấp LLM, mặc định theo LLM_PROVIDER;
 *          kiểm thử truyền nhà cung cấp giả), model? (mặc định provider.defaultModel), temperature? }
 * Trả về { outline, vietnamese, provider, model, attempts, durationMs, warnings, fixes, log }
 * vietnamese[i] = { sentenceVi, vocabulary: [{ en, vi }] } của slide i, ghép từ thư viện (CV3.2a)
 */
export async function generateOutline(input, { models, provider = getProvider(), model = provider.defaultModel, temperature = 0.2 }) {
  const started = Date.now();
  const pre = preprocessRequest(input.request);
  const format = buildOutlineFormat(OUTLINE_SCHEMA, models);
  const messages = [
    { role: 'system', content: buildSystemPrompt(models) },
    { role: 'user', content: buildUserPrompt({ ...input, request: pre.request }) },
  ];
  const names = buildNameMap(models);
  const log = [];

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const t0 = Date.now();
    let content;
    try {
      content = await provider.chat({ model, messages, format, options: { temperature } });
    } catch (err) {
      // Lỗi gọi LLM (Ollama tắt, quá thời gian): gắn thêm thông tin để vẫn ghi được nhật ký (CV3.4)
      Object.assign(err, { log, attempts: attempt, durationMs: Date.now() - started });
      throw err;
    }
    let parsed = null;
    let result;
    try {
      parsed = JSON.parse(content);
      result = checkOutline(parsed, { models, slideCount: input.slideCount });
    } catch {
      result = { outline: null, fixes: [], errors: [{ slide: null, code: 'INVALID_JSON', message: 'Your reply is not valid JSON.' }] };
    }
    log.push({ attempt, durationMs: Date.now() - t0, raw: parsed ?? content, fixes: result.fixes, errors: result.errors });

    if (!result.errors.length) {
      return {
        outline: result.outline,
        vietnamese: result.outline.slides.map((slide) => slideVi(slide, names)),
        provider: provider.name,
        model,
        attempts: attempt,
        durationMs: Date.now() - started,
        warnings: pre.warnings,
        fixes: result.fixes,
        log,
      };
    }
    messages.push({ role: 'assistant', content }, { role: 'user', content: feedback(result.errors) });
  }
  throw new OutlineGenerationError(`Không sinh được dàn ý hợp lệ sau ${MAX_ATTEMPTS} lần thử`, log, Date.now() - started);
}
