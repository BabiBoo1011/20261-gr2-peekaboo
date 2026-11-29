// Sinh dàn ý bài giảng từ dòng lệnh (CV3.2, phục vụ mốc M3).
// Cách dùng (trong thư mục server):
//   npm run outline -- "Bài học về in, on, under cho lớp 3" --grade 3 --slides 3
//   thêm --model llama3.1:8b để đổi mô hình, --provider để đổi nhà cung cấp LLM (mặc định LLM_PROVIDER),
//   --json để in toàn bộ kết quả dạng JSON,
//   --save để ghi nhật ký lần sinh vào bảng generations (CV3.4, dữ liệu RQ3)
import { parseArgs } from 'node:util';
import { listModels } from '../services/modelLibrary.js';
import { generateOutline, OutlineGenerationError } from '../services/llm/outlineGenerator.js';
import { saveGeneration } from '../services/generationLog.js';
import { pool } from '../db/pool.js';
import { getProvider } from '../services/llm/provider.js';
import { LLM_PROVIDER } from '../config.js';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    grade: { type: 'string' },
    slides: { type: 'string' },
    provider: { type: 'string', default: LLM_PROVIDER },
    model: { type: 'string' },
    json: { type: 'boolean', default: false },
    save: { type: 'boolean', default: false },
  },
});
const request = positionals.join(' ').trim();
if (!request) {
  console.error('Cần nhập mô tả bài giảng, ví dụ: npm run outline -- "Bài học về in, on, under" --grade 3 --slides 3');
  process.exit(1);
}

let provider;
try {
  provider = getProvider(values.provider);
} catch (err) {
  console.error(`✗ ${err.message}`);
  process.exit(1);
}
const model = values.model ?? provider.defaultModel;

const input = {
  request,
  grade: values.grade ? Number(values.grade) : undefined,
  slideCount: values.slides ? Number(values.slides) : undefined,
};

// Ghi nhật ký; lỗi ghi CSDL chỉ báo ra, không làm hỏng kết quả sinh
async function save(entry) {
  if (!values.save) return;
  try {
    const id = await saveGeneration({ input, model, ...entry });
    console.log(`  ✓ đã ghi nhật ký: generations.id = ${id}`);
  } catch (err) {
    console.error(`  ✗ không ghi được nhật ký: ${err.message}`);
  }
}

let exitCode = 0;
try {
  const result = await generateOutline(input, { models: await listModels(), provider, model });
  if (values.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`${result.outline.title}  (${result.provider}/${result.model}, ${result.attempts} lần thử, ${(result.durationMs / 1000).toFixed(1)} giây)`);
    result.outline.slides.forEach((s, i) => {
      const vi = result.vietnamese[i];
      console.log(`  ${i + 1}. ${s.sentence}   [${s.scene.objects.join(', ')}]`);
      console.log(`     ${vi.sentenceVi ?? '(chưa có nghĩa)'}   ${vi.vocabulary.map((w) => `${w.en} = ${w.vi ?? '?'}`).join(', ')}`);
    });
    for (const w of result.warnings) console.log(`  ⚠ ${w}`);
    for (const f of result.fixes) console.log(`  ✎ tự sửa${f.slide ? ` slide ${f.slide}` : ''}: ${f.message}`);
  }
  await save({ result });
} catch (err) {
  console.error(`✗ ${err.message}`);
  if (err instanceof OutlineGenerationError) {
    for (const l of err.log) console.error(`  lần ${l.attempt}: ${l.errors.map((e) => e.message).join(' | ')}`);
  }
  await save({ error: err });
  exitCode = 1;
} finally {
  await pool.end();
}
process.exit(exitCode);
