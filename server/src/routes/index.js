// Khai báo các API, tất cả bắt đầu bằng /api. Quyền theo docs/03, mục 2 (kiểm tra ở server, NFR03).
import express, { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';
import { getModels, getModel, searchModels } from '../controllers/modelController.js';
import { postGenerate, getGenerationJob } from '../controllers/generationController.js';
import { register, login, me } from '../controllers/authController.js';
import * as lessons from '../controllers/lessonController.js';
import { uploadFile, createModel, patchModel, putPreview } from '../controllers/adminModelController.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { loginLimit } from '../middlewares/loginLimit.js';

export const apiRouter = Router();
const teacher = [requireAuth, requireRole('TEACHER')];
const admin = [requireAuth, requireRole('SYSTEM_ADMIN')];

apiRouter.get('/health', getHealth);

// Tài khoản (F01, F02)
apiRouter.post('/auth/register', register);
apiRouter.post('/auth/login', loginLimit, login);
apiRouter.get('/auth/me', requireAuth, me);

// Thư viện mô hình (F41, F23); /search đặt trước /:id
apiRouter.get('/models', requireAuth, getModels);
apiRouter.get('/models/search', ...teacher, searchModels);
apiRouter.get('/models/:id', getModel);

// Sinh bài giảng chạy nền, lưu bài khi xong (F10–F14)
apiRouter.post('/lessons/generate', ...teacher, postGenerate);
apiRouter.get('/generation-jobs/:jobId', ...teacher, getGenerationJob);

// Bài giảng và slide của giáo viên (F20–F25, F31); /order đặt trước /:slideId
apiRouter.get('/lessons', ...teacher, lessons.list);
apiRouter.get('/lessons/:id', ...teacher, lessons.get);
apiRouter.patch('/lessons/:id', ...teacher, lessons.patch);
apiRouter.delete('/lessons/:id', ...teacher, lessons.remove);
apiRouter.put('/lessons/:id/share', ...teacher, lessons.share);
apiRouter.post('/lessons/:id/slides', ...teacher, lessons.addSlide);
apiRouter.put('/lessons/:id/slides/order', ...teacher, lessons.reorder);
apiRouter.patch('/lessons/:id/slides/:slideId', ...teacher, lessons.patchSlide);
apiRouter.delete('/lessons/:id/slides/:slideId', ...teacher, lessons.removeSlide);

// Khách xem bài giảng được chia sẻ (F32)
apiRouter.get('/shared/:shareCode', lessons.getShared);

// Quản trị thư viện (F40, F42)
apiRouter.post('/admin/models', ...admin, uploadFile, createModel);
apiRouter.patch('/admin/models/:id', ...admin, patchModel);
apiRouter.put('/admin/models/:id/preview', ...admin, express.raw({ type: 'image/png', limit: '1mb' }), putPreview);
