// Kiểm thử API tài khoản và phân quyền trên PostgreSQL thật (CV6.1). Cần một CSDL tạm đã chạy schema.sql,
// đặt qua biến TEST_DATABASE_URL; không đặt thì bỏ qua. Kiểm thử xoá sạch bảng users nên KHÔNG trỏ vào CSDL thật.
process.env.JWT_SECRET ??= 'khoa-chi-dung-cho-kiem-thu-dai-hon-32-ky-tu';
const { test, before, after } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const pg = (await import('pg')).default;
const { createApp } = await import('../src/app.js');
const { hashPassword } = await import('../src/services/auth.js');
const { createUser } = await import('../src/services/users.js');

const URL_ = process.env.TEST_DATABASE_URL;
const skip = !URL_ && 'chưa đặt TEST_DATABASE_URL';
let db, server, base;

before(async () => {
  if (skip) return;
  db = new pg.Pool({ connectionString: URL_ });
  await db.query('TRUNCATE users RESTART IDENTITY CASCADE');
  server = createApp({ db }).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => {
  if (skip) return;
  server.close();
  await db.end();
  const { pool } = await import('../src/db/pool.js');
  await pool.end();
});

async function call(method, path, { body, token } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: typeof body === 'string' ? body : body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

const lan = { email: 'Co.Lan@Example.com', displayName: 'Cô Lan', password: 'matkhau123' };

test('đăng ký → 201, có token, không lộ mật khẩu; email trùng (khác hoa thường) → 409', { skip }, async () => {
  const r = await call('POST', '/auth/register', { body: lan });
  assert.equal(r.status, 201);
  assert.ok(r.body.token);
  assert.deepEqual(r.body.user, { id: 1, email: 'co.lan@example.com', displayName: 'Cô Lan', role: 'TEACHER' });
  const dup = await call('POST', '/auth/register', { body: { ...lan, email: 'CO.LAN@example.COM' } });
  assert.deepEqual([dup.status, dup.body.code], [409, 'CONFLICT']);
  const { rows } = await db.query('SELECT password_hash FROM users');
  assert.match(rows[0].password_hash, /^\$2[aby]\$/);
});

test('đăng ký sai dữ liệu → 400; JSON hỏng → 400', { skip }, async () => {
  const r = await call('POST', '/auth/register', { body: { ...lan, email: 'x@y.vn', password: 'ngan' } });
  assert.deepEqual([r.status, r.body.code], [400, 'VALIDATION_ERROR']);
  assert.equal((await call('POST', '/auth/login', { body: '{hỏng' })).status, 400);
});

test('đăng nhập đúng → token dùng được cho /auth/me; sai mật khẩu, sai email → cùng một câu 401', { skip }, async () => {
  const ok = await call('POST', '/auth/login', { body: { email: 'co.lan@EXAMPLE.com', password: lan.password } });
  assert.equal(ok.status, 200);
  const me = await call('GET', '/auth/me', { token: ok.body.token });
  assert.equal(me.body.user.email, 'co.lan@example.com');
  const wrongPass = await call('POST', '/auth/login', { body: { email: lan.email, password: 'sai-mat-khau' } });
  const wrongEmail = await call('POST', '/auth/login', { body: { email: 'khong@co.vn', password: lan.password } });
  assert.equal(wrongPass.status, 401);
  assert.deepEqual(wrongEmail, wrongPass);
});

test('chưa đăng nhập → 401 ở các API cần tài khoản; /health vẫn mở', { skip }, async () => {
  for (const [m, p] of [['GET', '/auth/me'], ['GET', '/models'], ['POST', '/lessons/generate'], ['GET', '/generation-jobs/abc']]) {
    const r = await call(m, p);
    assert.deepEqual([r.status, r.body.code], [401, 'UNAUTHORIZED'], `${m} ${p}`);
  }
  assert.equal((await call('GET', '/health')).status, 200);
});

test('quản trị viên: xem được thư viện, không được sinh bài (chỉ giáo viên) → 403', { skip }, async () => {
  await createUser(db, { email: 'admin@peekaboo.vn', displayName: 'QTV', passwordHash: await hashPassword('admin-pass-1'), role: 'SYSTEM_ADMIN' });
  const { body } = await call('POST', '/auth/login', { body: { email: 'admin@peekaboo.vn', password: 'admin-pass-1' } });
  assert.equal(body.user.role, 'SYSTEM_ADMIN');
  assert.equal((await call('GET', '/models', { token: body.token })).status, 200);
  const gen = await call('POST', '/lessons/generate', { token: body.token, body: { request: 'in, on' } });
  assert.deepEqual([gen.status, gen.body.code], [403, 'FORBIDDEN']);
});

test('tài khoản bị khoá: không đăng nhập được, token cũ cũng hết dùng được → 403 ACCOUNT_LOCKED', { skip }, async () => {
  const { body } = await call('POST', '/auth/login', { body: lan });
  await db.query("UPDATE users SET is_locked = true WHERE email = 'co.lan@example.com'");
  const login = await call('POST', '/auth/login', { body: lan });
  assert.deepEqual([login.status, login.body.code], [403, 'ACCOUNT_LOCKED']);
  const me = await call('GET', '/auth/me', { token: body.token });
  assert.deepEqual([me.status, me.body.code], [403, 'ACCOUNT_LOCKED']);
  await db.query("UPDATE users SET is_locked = false WHERE email = 'co.lan@example.com'");
});
// Quyền xem công việc sinh theo người tạo: kiểm thử ở lessonGenerator.test.js (không gọi LLM thật ở đây)
