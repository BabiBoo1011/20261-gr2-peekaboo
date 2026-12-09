// Tạo ứng dụng Express; tách khỏi index.js để kiểm thử gọi API mà không cần mở cổng cố định.
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { CLIENT_DIST, MODELS_DIR, UPLOADS_DIR } from './config.js';
import { pool } from './db/pool.js';
import { apiRouter } from './routes/index.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';

// Bản build của client (CV7.1): khi demo mọi thứ chạy ở một cổng, để đường hầm chỉ cần trỏ tới cổng 3001
// (docs/08, mục 5.2). Tệp trong assets/ có mã băm trong tên nên cho trình duyệt nhớ lâu; index.html thì không.
function serveClient(app, dir) {
  const index = path.join(dir, 'index.html');
  app.use(express.static(dir, {
    index: false,
    setHeaders: (res, file) => {
      res.setHeader('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  }));
  // Mọi đường dẫn màn hình (/, /lessons/12, /s/mã…) trả index.html để React Router xử lý
  app.get(/^\/(?!api\/|models\/|previews\/).*/, (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
}

/**
 * db: kết nối CSDL dùng cho các API cần tài khoản (mặc định pool chung); kiểm thử truyền CSDL tạm.
 * clientDist: thư mục bản build của client; có index.html thì server phục vụ luôn giao diện.
 */
export function createApp({ db = pool, clientDist = CLIENT_DIST } = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Chặn trình duyệt đoán sai loại tệp, chặn trang khác nhúng ứng dụng vào khung (khi mở ra Internet qua đường hầm)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });
  app.locals.db = db;
  app.use(express.json());

  app.use('/api', apiRouter);
  // Tệp mô hình đã chuẩn hoá và ảnh xem trước. Bản quản trị viên tải lên (uploads) đứng trước thư viện gốc,
  // để ảnh xem trước vẽ lại thay được ảnh cũ; ảnh có thể đổi nên không cho trình duyệt nhớ lâu.
  app.use('/models', express.static(path.join(UPLOADS_DIR, 'models'), { maxAge: '1h' }));
  app.use('/models', express.static(path.join(MODELS_DIR, 'processed'), { maxAge: '1h' }));
  app.use('/previews', express.static(path.join(UPLOADS_DIR, 'previews'), { maxAge: 0 }));
  app.use('/previews', express.static(path.join(MODELS_DIR, 'previews'), { maxAge: '1h' }));

  if (clientDist && fs.existsSync(path.join(clientDist, 'index.html'))) serveClient(app, clientDist);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
