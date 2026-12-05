import { JWT_SECRET, PORT } from './config.js';
import { createApp } from './app.js';

// Thiếu khoá ký token thì không đăng nhập được: dừng ngay và báo cách sửa
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('✗ Chưa đặt JWT_SECRET (ít nhất 32 ký tự) trong server/.env, xem server/.env.example');
  process.exit(1);
}

createApp().listen(PORT, () => console.log(`Server Peekaboo chạy tại http://localhost:${PORT}`));
