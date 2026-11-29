// Sinh dàn ý bài giảng từ dòng lệnh (CV3.2, phục vụ mốc M3).
// Cách dùng (trong thư mục server):
//   npm run outline -- "Bài học về in, on, under cho lớp 3" --grade 3 --slides 3
//   thêm --model llama3.1:8b để đổi mô hình, --json để in toàn bộ kết quả dạng JSON
import { parseArgs } from 'node:util';
import { listModels } from '../services/modelLibrary.js';
import { generateOutline, OutlineGenerationError } from '../services/llm/outlineGenerator.js';
import { OLLAMA_MODEL } from '../config.js';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    grade: { type: 'string' },
    slides: { type: 'string' },
    model: { type: 'string', default: OLLAMA_MODEL },
    json: { type: 'boolean', default: false },
  },
});
const request = positionals.join(' ').trim();
if (!request) {
  console.error('Cần nhập mô tả bài giảng, ví dụ: npm run outline -- "Bài học về in, on, under" --grade 3 --slides 3');
  process.exit(1);
}

const input = {
  request,
  grade: values.grade ? Number(values.grade) : undefined,
  slideCount: values.slides ? Number(values.slides) : undefined,
};

try {
  const result = await generateOutline(input, { models: await listModels(), model: values.model });
  if (values.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`${result.outline.title}  (${result.model}, ${result.attempts} lần thử, ${(result.durationMs / 1000).toFixed(1)} giây)`);
    result.outline.slides.forEach((s, i) => {
      const vi = result.vietnamese[i];
      console.log(`  ${i + 1}. ${s.sentence}   [${s.scene.objects.join(', ')}]`);
      console.log(`     ${vi.sentenceVi ?? '(chưa có nghĩa)'}   ${vi.vocabulary.map((w) => `${w.en} = ${w.vi ?? '?'}`).join(', ')}`);
    });
    for (const w of result.warnings) console.log(`  ⚠ ${w}`);
    for (const f of result.fixes) console.log(`  ✎ tự sửa${f.slide ? ` slide ${f.slide}` : ''}: ${f.message}`);
  }
} catch (err) {
  console.error(`✗ ${err.message}`);
  if (err instanceof OutlineGenerationError) {
    for (const l of err.log) console.error(`  lần ${l.attempt}: ${l.errors.map((e) => e.message).join(' | ')}`);
  }
  process.exit(1);
}
