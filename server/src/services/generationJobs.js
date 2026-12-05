// Công việc sinh bài giảng chạy nền (docs/03, mục 2.2): POST trả ngay jobId, client hỏi lại mỗi giây.
// Trạng thái chỉ giữ trong bộ nhớ server; công việc xong được giữ 1 giờ rồi xoá.
import crypto from 'node:crypto';

const JOBS = new Map();
const KEEP_MS = 60 * 60 * 1000;

/**
 * Tạo công việc chạy hàm run(setStep) ở nền. run trả về kết quả; ném lỗi thì công việc thất bại.
 * ownerId: id người tạo; chỉ người này xem được công việc (CV6.1). Trả về jobId.
 */
export function startJob(run, { ownerId } = {}) {
  const id = crypto.randomBytes(6).toString('hex');
  const job = { id, ownerId, status: 'running', step: 'outline', startedAt: Date.now() };
  JOBS.set(id, job);
  Promise.resolve()
    .then(() => run((step) => { job.step = step; }))
    .then((result) => Object.assign(job, { status: 'done', step: 'done', result }))
    .catch((err) => Object.assign(job, { status: 'failed', error: err.message }))
    .finally(() => {
      job.durationMs = Date.now() - job.startedAt;
      setTimeout(() => JOBS.delete(id), KEEP_MS).unref();
    });
  return id;
}

// Trạng thái công việc theo dạng trả cho client; null nếu không có hoặc không phải của ownerId
export function getJob(id, ownerId) {
  const job = JOBS.get(id);
  if (!job || job.ownerId !== ownerId) return null;
  const { status, step, error, result, durationMs, startedAt } = job;
  return { status, step, ...(error && { error }), ...(result && { result }), elapsedMs: durationMs ?? Date.now() - startedAt };
}
