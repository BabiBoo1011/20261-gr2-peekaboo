// Tạo tài khoản quản trị viên (CV6.1). Chạy (trong thư mục server): npm run create-admin
// Nhập email, tên hiển thị, mật khẩu ngay ở terminal (mật khẩu không hiện ra); mật khẩu không nằm trong mã
// hay tệp .env. Email đã có thì thêm "-- --reset" để đặt lại mật khẩu, nâng thành quản trị viên và mở khoá.
import readline from 'node:readline/promises';
import { parseRegisterBody, hashPassword } from '../services/auth.js';
import { createUser, findUserByEmail, resetUser } from '../services/users.js';
import { pool } from '../db/pool.js';

const reset = process.argv.includes('--reset');

// Đọc một dòng không hiện ký tự (mật khẩu)
function askHidden(question) {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) return reject(new Error('Cần chạy trong terminal để nhập mật khẩu'));
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          stdout.write('\n');
          return resolve(value);
        }
        if (ch === '\u0003') {
          stdin.setRawMode(false);
          stdout.write('\n');
          return reject(new Error('Đã huỷ'));
        }
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
        else if (ch >= ' ') value += ch;
      }
    };
    stdin.on('data', onData);
  });
}

let exitCode = 0;
try {
  if (!process.stdin.isTTY) throw new Error('Cần chạy trực tiếp trong terminal để nhập mật khẩu');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const email = await rl.question('Email: ');
  const displayName = (await rl.question('Tên hiển thị [Quản trị viên]: ')) || 'Quản trị viên';
  rl.close();
  const password = await askHidden('Mật khẩu (ít nhất 8 ký tự): ');
  if ((await askHidden('Nhập lại mật khẩu: ')) !== password) throw new Error('Hai lần nhập mật khẩu không khớp');

  const { input, error } = parseRegisterBody({ email, displayName, password });
  if (error) throw new Error(error);
  const fields = { displayName: input.displayName, passwordHash: await hashPassword(input.password), role: 'SYSTEM_ADMIN' };
  const existing = await findUserByEmail(pool, input.email);
  if (existing && !reset) throw new Error(`Email ${input.email} đã có tài khoản; thêm "-- --reset" để đặt lại mật khẩu và nâng thành quản trị viên`);
  if (existing) {
    await resetUser(pool, existing.id, fields);
    console.log(`✓ Đã đặt lại tài khoản quản trị viên ${input.email}`);
  } else {
    await createUser(pool, { email: input.email, ...fields });
    console.log(`✓ Đã tạo tài khoản quản trị viên ${input.email}`);
  }
} catch (err) {
  console.error(`✗ ${err.message}`);
  exitCode = 1;
} finally {
  await pool.end();
}
process.exit(exitCode);
