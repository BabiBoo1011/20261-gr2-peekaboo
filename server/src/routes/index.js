// Khai báo các API, tất cả bắt đầu bằng /api
import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';
import { getModels } from '../controllers/modelController.js';
import { postGenerate, getGenerationJob } from '../controllers/generationController.js';

export const apiRouter = Router();

apiRouter.get('/health', getHealth);
apiRouter.get('/models', getModels);
// Sinh bài giảng chạy nền (mốc M4: chưa cần đăng nhập, chưa lưu bài)
apiRouter.post('/lessons/generate', postGenerate);
apiRouter.get('/generation-jobs/:jobId', getGenerationJob);
