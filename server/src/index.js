import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CLIENT_DIST, JWT_SECRET, PORT } from './config.js';
import { createApp } from './app.js';

// Thiếu khoá ký token thì không đăng nhập được: dừng ngay và báo cách sửa
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('✗ Chưa đặt JWT_SECRET (ít nhất 32 ký tự) trong server/.env, xem server/.env.example');
  process.exit(1);
}

// Địa chỉ IPv4 trong mạng nội bộ, để thiết bị cùng Wi-Fi mở được (phương án dự phòng, docs/08 mục 5.2)
const lanAddresses = () => Object.values(os.networkInterfaces()).flat()
  .filter((a) => a && a.family === 'IPv4' && !a.internal)
  .map((a) => a.address);

createApp().listen(PORT, () => {
  console.log(`Server Peekaboo chạy tại http://localhost:${PORT}`);
  if (fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
    console.log('Đang phục vụ giao diện từ client/dist (bản build). Khi sửa giao diện, chạy lại npm run build-client.');
    for (const ip of lanAddresses()) console.log(`  Cùng Wi-Fi: http://${ip}:${PORT}`);
  }
});
