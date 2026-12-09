// Chép bài giảng mẫu vào một tài khoản giáo viên đã có (CV7.3). Chạy (trong thư mục server):
//   npm run seed-demo -- --email co.lan@example.com
//   npm run seed-demo -- --email co.lan@example.com --export   (xuất bài của tài khoản ra tệp, để làm lại bộ mẫu)
// Tệp mặc định: database/demo-lessons.json (đổi bằng --file). Tài khoản giáo viên tự đăng ký trên trang web trước;
// lệnh này không tạo tài khoản, không cần mật khẩu. Chạy lại không tạo trùng (bài cùng tiêu đề được bỏ qua).
import fs from 'node:fs/promises';
import path from 'node:path';
import { pool } from '../db/pool.js';
import { findUserByEmail } from '../services/users.js';
import { normalizeEmail } from '../services/auth.js';
import { exportLessons, importDemoLessons } from '../services/demoLessons.js';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : null; };
const file = path.resolve(import.meta.dirname, '../../..', opt('file') ?? 'database/demo-lessons.json');

let exitCode = 0;
try {
  const email = normalizeEmail(opt('email'));
  if (!email) throw new Error('Cần --email của tài khoản giáo viên (đăng ký trên trang web trước)');
  const user = await findUserByEmail(pool, email);
  if (!user) throw new Error(`Chưa có tài khoản ${email}; hãy đăng ký trên trang web trước`);
  if (user.role !== 'TEACHER') throw new Error(`${email} không phải tài khoản giáo viên`);

  if (args.includes('--export')) {
    const lessons = await exportLessons(pool, Number(user.id));
    await fs.writeFile(file, `${JSON.stringify(lessons, null, 2)}\n`);
    console.log(`✓ Đã xuất ${lessons.length} bài giảng của ${email} ra ${path.relative(process.cwd(), file)}`);
  } else {
    const lessons = JSON.parse(await fs.readFile(file, 'utf8'));
    const { created, skipped } = await importDemoLessons(pool, Number(user.id), lessons);
    console.log(`✓ Đã chép ${created.length} bài giảng mẫu vào tài khoản ${email}`);
    for (const t of created) console.log(`  + ${t}`);
    for (const t of skipped) console.log(`  = đã có, bỏ qua: ${t}`);
  }
} catch (err) {
  console.error(`✗ ${err.message}`);
  exitCode = 1;
} finally {
  await pool.end();
}
process.exit(exitCode);
