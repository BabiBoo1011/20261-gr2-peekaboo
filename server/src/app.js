// Tạo ứng dụng Express; tách khỏi index.js để kiểm thử gọi API mà không cần mở cổng cố định.
import path from 'node:path';
import express from 'express';
import { MODELS_DIR, UPLOADS_DIR } from './config.js';
import { pool } from './db/pool.js';
import { apiRouter } from './routes/index.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';

// db: kết nối CSDL dùng cho các API cần tài khoản (mặc định pool chung); kiểm thử truyền CSDL tạm
export function createApp({ db = pool } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.db = db;
  app.use(express.json());

  app.use('/api', apiRouter);
  // Tệp mô hình đã chuẩn hoá và ảnh xem trước. Bản quản trị viên tải lên (uploads) đứng trước thư viện gốc,
  // để ảnh xem trước vẽ lại thay được ảnh cũ; ảnh có thể đổi nên không cho trình duyệt nhớ lâu.
  app.use('/models', express.static(path.join(UPLOADS_DIR, 'models'), { maxAge: '1h' }));
  app.use('/models', express.static(path.join(MODELS_DIR, 'processed'), { maxAge: '1h' }));
  app.use('/previews', express.static(path.join(UPLOADS_DIR, 'previews'), { maxAge: 0 }));
  app.use('/previews', express.static(path.join(MODELS_DIR, 'previews'), { maxAge: '1h' }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
