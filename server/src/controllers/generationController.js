// API sinh bài giảng (docs/03, mục 2.2). Cần đăng nhập vai trò giáo viên (CV6.1); mỗi giáo viên chỉ xem được
// công việc của mình. Sinh xong thì lưu bài vào bảng lessons, slides (CV6.3) và trả lessonId.
// Nhật ký sinh được ghi vào bảng generations, gắn với bài giảng nếu lưu được (CV3.4, dữ liệu RQ3).
import { libraryForGeneration } from '../services/modelLibrary.js';
import { generateLesson } from '../services/lessonGenerator.js';
import { saveGeneration } from '../services/generationLog.js';
import { createLesson } from '../services/lessons.js';
import { startJob, getJob } from '../services/generationJobs.js';
import { getProvider } from '../services/llm/provider.js';
import { MAX_SLIDES } from '../../../shared/constants.js';

const DEFAULT_SLIDES = 3;

// Kiểm tra dữ liệu gửi lên; trả về { input } hoặc { error }
export function parseGenerateBody(body = {}) {
  const request = typeof body.request === 'string' ? body.request.trim() : '';
  if (!request) return { error: 'Cần nhập mô tả bài giảng' };
  if (request.length > 1000) return { error: 'Mô tả bài giảng tối đa 1000 ký tự' };
  const grade = body.grade == null || body.grade === '' ? undefined : Number(body.grade);
  if (grade !== undefined && !(Number.isInteger(grade) && grade >= 1 && grade <= 5)) return { error: 'Khối lớp phải từ 1 đến 5' };
  const slideCount = body.slideCount == null || body.slideCount === '' ? DEFAULT_SLIDES : Number(body.slideCount);
  if (!(Number.isInteger(slideCount) && slideCount >= 1 && slideCount <= MAX_SLIDES)) return { error: `Số slide phải từ 1 đến ${MAX_SLIDES}` }; // BR01
  return { input: { request, grade, slideCount } };
}

// Ghi nhật ký; lỗi CSDL không làm hỏng công việc sinh
async function log(entry, db) {
  try {
    await saveGeneration(entry, db);
  } catch (err) {
    console.warn(`Không ghi được nhật ký sinh: ${err.message}`);
  }
}

export async function postGenerate(req, res) {
  const { input, error } = parseGenerateBody(req.body);
  if (error) return res.status(400).json({ error, code: 'VALIDATION_ERROR' });
  const db = req.app.locals.db;
  const teacherId = Number(req.user.id);
  const models = await libraryForGeneration(db);
  const model = getProvider().defaultModel;
  const jobId = startJob(async (setStep) => {
    try {
      const result = await generateLesson(input, { models, db, onStep: setStep });
      const lessonId = await createLesson(db, teacherId, result.lesson);
      await log({ lessonId, input, result: result.generation }, db);
      return { lessonId, timings: result.timings, warnings: result.generation.warnings };
    } catch (err) {
      await log({ input, model, error: err }, db);
      throw err;
    }
  }, { ownerId: teacherId });
  res.status(202).json({ jobId });
}

export function getGenerationJob(req, res) {
  const job = getJob(req.params.jobId, Number(req.user.id));
  if (!job) return res.status(404).json({ error: 'Không tìm thấy công việc sinh', code: 'NOT_FOUND' });
  res.json(job);
}
