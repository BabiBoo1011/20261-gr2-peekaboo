// Thử prompt sinh dàn ý (CV3.1) với Ollama thật trên vài đề bài; in dàn ý và các lỗi nội dung.
// Chạy (trong thư mục server): node tests/try-outline-prompt.js [mô hình ...]   (mặc định qwen2.5:7b llama3.1:8b)
// Không phải kiểm thử tự động: kết quả phụ thuộc mô hình, dùng để xem chất lượng prompt.
import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv';
import { OLLAMA_URL } from '../src/config.js';
import { listModels } from '../src/services/modelLibrary.js';
import { buildSystemPrompt, buildUserPrompt, buildOutlineFormat } from '../src/services/llm/outlinePrompt.js';

const LLMS = process.argv.slice(2).length ? process.argv.slice(2) : ['qwen2.5:7b', 'llama3.1:8b'];
const REQUESTS = [
  { request: 'Bài học về giới từ in, on, under cho học sinh lớp 3, dùng đồ vật trong lớp học', grade: 3, slideCount: 3 },
  { request: 'Dạy behind, in front of và next to với các con vật', grade: 4, slideCount: 3 },
  { request: 'Bài về đồ ăn trên bàn, có giới từ between', grade: 2, slideCount: 2 },
  { request: 'Prepositions in the bedroom for grade 5' },
];

const schema = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../shared/schemas/outline.schema.json'), 'utf8'));
const validate = new Ajv({ allErrors: true }).compile(schema);
const models = await listModels();
const names = new Set(models.map((m) => m.nameEn));
const system = buildSystemPrompt(models);
const format = buildOutlineFormat(schema, models);

// Các luật nội dung mà JSON Schema không kiểm tra được (sẽ thành bộ kiểm tra ở CV3.3)
function contentIssues(outline, expectedSlides) {
  const issues = [];
  if (expectedSlides && outline.slides.length !== expectedSlides) issues.push(`có ${outline.slides.length} slide, cần ${expectedSlides}`);
  outline.slides.forEach((s, i) => {
    const at = `slide ${i + 1}`;
    for (const o of s.scene.objects) if (!names.has(o)) issues.push(`${at}: "${o}" không có trong thư viện`);
    if (new Set(s.scene.objects).size !== s.scene.objects.length) issues.push(`${at}: vật bị trùng`);
    const sentence = ` ${s.sentence.toLowerCase().replace(/[.,!?]/g, ' ')} `;
    for (const o of new Set(s.scene.objects)) if (!sentence.includes(` ${o} `)) issues.push(`${at}: câu không nhắc tới "${o}"`);
    for (const r of s.scene.relations) {
      for (const k of ['subject', 'object', 'object2']) if (r[k] && !s.scene.objects.includes(r[k])) issues.push(`${at}: ${k} "${r[k]}" không nằm trong objects`);
      if ((r.relation === 'between') !== Boolean(r.object2)) issues.push(`${at}: object2 sai với "${r.relation}"`);
      // Vật làm mốc phải có đúng vai trò đặt vật (CV1.4)
      const role = { in: 'container', on: 'surface', under: 'under' }[r.relation];
      const anchor = models.find((m) => m.nameEn === r.object);
      if (role && anchor && !anchor.placement?.[role]) issues.push(`${at}: "${r.object}" không dùng được với "${r.relation}"`);
      if (!s.sentence.toLowerCase().includes(` ${r.relation} `)) issues.push(`${at}: câu không chứa "${r.relation}"`);
    }
    if (!s.scene.relations.length) issues.push(`${at}: không có quan hệ`);
  });
  return issues;
}

let total = 0, clean = 0;
for (const llm of LLMS) {
  for (const req of REQUESTS) {
    const started = Date.now();
    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: llm, stream: false, format, options: { temperature: 0.2 },
        messages: [{ role: 'system', content: system }, { role: 'user', content: buildUserPrompt(req) }],
      }),
    });
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    const outline = JSON.parse((await res.json()).message.content);
    // uniqueItems báo trùng vật ở phần nội dung, nên chỉ ghi lỗi schema khác
    const schemaErrors = validate(outline) ? [] : validate.errors.filter((e) => e.keyword !== 'uniqueItems').map((e) => `sai schema: ${e.instancePath} ${e.message}`);
    const issues = [...schemaErrors, ...(outline.slides ? contentIssues(outline, req.slideCount) : [])];
    total++; if (!issues.length) clean++;
    console.log(`\n=== ${llm} · ${seconds} s · "${req.request}"`);
    for (const s of outline.slides ?? []) console.log(`  - ${s.sentence}   [${s.scene.objects.join(', ')}]`);
    console.log(issues.length ? issues.map((x) => '  ✗ ' + x).join('\n') : '  ✓ không có lỗi');
  }
}
console.log(`\nKhông lỗi: ${clean}/${total}`);
