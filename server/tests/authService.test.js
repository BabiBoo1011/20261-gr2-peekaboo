// Kiểm thử phần xác thực không cần CSDL (CV6.1): kiểm tra dữ liệu, băm mật khẩu, token, phân quyền.
// Chạy: npm test (trong thư mục server)
process.env.JWT_SECRET ??= 'khoa-chi-dung-cho-kiem-thu-dai-hon-32-ky-tu';
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const jwt = (await import('jsonwebtoken')).default;
const auth = await import('../src/services/auth.js');
const { requireAuth, requireRole } = await import('../src/middlewares/auth.js');

test('đăng ký: email chuẩn hoá chữ thường, tên bỏ khoảng trắng hai đầu', () => {
  const { input } = auth.parseRegisterBody({ email: '  Co.Lan@Example.COM ', displayName: ' Cô Lan ', password: '12345678' });
  assert.deepEqual(input, { email: 'co.lan@example.com', displayName: 'Cô Lan', password: '12345678' });
});

test('đăng ký: từ chối dữ liệu sai, mật khẩu dưới 8 ký tự (BR12)', () => {
  const ok = { email: 'a@b.vn', displayName: 'A', password: '12345678' };
  assert.match(auth.parseRegisterBody({ ...ok, email: 'khong-phai-email' }).error, /Email/);
  assert.match(auth.parseRegisterBody({ ...ok, displayName: '   ' }).error, /tên hiển thị/);
  assert.match(auth.parseRegisterBody({ ...ok, displayName: 'x'.repeat(101) }).error, /100/);
  assert.match(auth.parseRegisterBody({ ...ok, password: '1234567' }).error, /ít nhất 8/);
  assert.match(auth.parseRegisterBody({ ...ok, password: 12345678 }).error, /ít nhất 8/);
  assert.match(auth.parseRegisterBody({ ...ok, password: 'ă'.repeat(40) }).error, /72 byte/);
  assert.match(auth.parseRegisterBody(undefined).error, /Email/);
});

test('đăng nhập: cần đủ email và mật khẩu', () => {
  assert.ok(auth.parseLoginBody({ email: 'a@b.vn', password: 'x' }).input);
  assert.ok(auth.parseLoginBody({ email: 'a@b.vn' }).error);
  assert.ok(auth.parseLoginBody({ password: 'x' }).error);
});

test('mật khẩu băm bằng bcrypt, so khớp đúng; không có hash thì luôn sai', async () => {
  const hash = await auth.hashPassword('mat-khau-dung');
  assert.match(hash, /^\$2[aby]\$10\$/);
  assert.equal(await auth.verifyPassword('mat-khau-dung', hash), true);
  assert.equal(await auth.verifyPassword('mat-khau-sai', hash), false);
  assert.equal(await auth.verifyPassword('bat-ky', null), false);
});

test('token: chứa id, hết hạn sau 7 ngày; token sai, hết hạn, khác khoá đều bị từ chối', () => {
  const token = auth.signToken({ id: 42, role: 'TEACHER' });
  assert.equal(auth.verifyToken(token), 42);
  const { iat, exp } = jwt.decode(token);
  assert.equal(exp - iat, 7 * 24 * 3600);
  assert.equal(auth.verifyToken('abc'), null);
  assert.equal(auth.verifyToken(jwt.sign({}, process.env.JWT_SECRET, { subject: '42', expiresIn: -10 })), null);
  assert.equal(auth.verifyToken(jwt.sign({}, 'khoa-khac', { subject: '42' })), null);
  assert.equal(auth.verifyToken(jwt.sign({}, process.env.JWT_SECRET, { subject: 'admin' })), null);
});

test('thông tin trả cho client không có mật khẩu', () => {
  const u = auth.publicUser({ id: '7', email: 'a@b.vn', display_name: 'A', role: 'TEACHER', password_hash: 'x', is_locked: false });
  assert.deepEqual(u, { id: 7, email: 'a@b.vn', displayName: 'A', role: 'TEACHER' });
});

// Gọi middleware với yêu cầu giả; CSDL giả chỉ trả tài khoản theo id
function run(mw, { header, users = {}, user } = {}) {
  const db = { query: async (sql, [id]) => ({ rows: users[id] ? [users[id]] : [] }) };
  const req = { get: () => header, app: { locals: { db } }, user };
  const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  let passed = false;
  return Promise.resolve(mw(req, res, () => { passed = true; })).then(() => ({ passed, status: res.statusCode, code: res.body?.code, req }));
}

test('requireAuth: thiếu, sai token → 401; tài khoản bị khoá → 403; hợp lệ → gắn req.user', async () => {
  const teacher = { id: '1', role: 'TEACHER', is_locked: false };
  const users = { 1: teacher, 2: { id: '2', role: 'TEACHER', is_locked: true } };
  assert.equal((await run(requireAuth, { users })).status, 401);
  assert.equal((await run(requireAuth, { users, header: 'Bearer sai' })).status, 401);
  assert.equal((await run(requireAuth, { users, header: `Token ${auth.signToken({ id: 1 })}` })).status, 401);
  assert.equal((await run(requireAuth, { users, header: `Bearer ${auth.signToken({ id: 9 })}` })).status, 401, 'tài khoản đã xoá');
  const locked = await run(requireAuth, { users, header: `Bearer ${auth.signToken({ id: 2 })}` });
  assert.deepEqual([locked.passed, locked.status, locked.code], [false, 403, 'ACCOUNT_LOCKED']);
  const ok = await run(requireAuth, { users, header: `Bearer ${auth.signToken({ id: 1 })}` });
  assert.equal(ok.passed, true);
  assert.equal(ok.req.user, teacher);
});

test('requireRole: sai vai trò → 403 FORBIDDEN', async () => {
  const onlyTeacher = requireRole('TEACHER');
  assert.equal((await run(onlyTeacher, { user: { role: 'TEACHER' } })).passed, true);
  const admin = await run(onlyTeacher, { user: { role: 'SYSTEM_ADMIN' } });
  assert.deepEqual([admin.passed, admin.status, admin.code], [false, 403, 'FORBIDDEN']);
});
