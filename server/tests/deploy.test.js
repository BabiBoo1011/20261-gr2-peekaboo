// Kiểm thử phần triển khai (giai đoạn 7) không cần CSDL: server phục vụ bản build của client ở cùng cổng,
// giới hạn đăng nhập sai khi mở ra Internet.
process.env.JWT_SECRET ??= 'khoa-chi-dung-cho-kiem-thu-dai-hon-32-ky-tu';
const { test, after } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs/promises');
const os = await import('node:os');
const path = await import('node:path');
const { createApp } = await import('../src/app.js');
const { createLoginLimiter, MAX_FAILS, WINDOW_MS } = await import('../src/middlewares/loginLimit.js');

const dist = await fs.mkdtemp(path.join(os.tmpdir(), 'peekaboo-dist-'));
await fs.mkdir(path.join(dist, 'assets'));
await fs.writeFile(path.join(dist, 'index.html'), '<!doctype html><div id="root"></div>');
await fs.writeFile(path.join(dist, 'assets', 'index-abc123.js'), 'console.log(1)');
const server = createApp({ db: { query: async () => ({ rows: [] }) }, clientDist: dist }).listen(0);
const base = `http://localhost:${server.address().port}`;
after(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  await fs.rm(dist, { recursive: true, force: true, maxRetries: 5 });
  const { pool } = await import('../src/db/pool.js');
  await pool.end();
});

test('bản build: mọi đường dẫn màn hình trả index.html (React Router), không nhớ đệm', async () => {
  for (const p of ['/', '/lessons/12', '/s/abcDEF123456', '/library']) {
    const r = await fetch(base + p);
    assert.equal(r.status, 200, p);
    assert.match(await r.text(), /id="root"/);
    assert.equal(r.headers.get('cache-control'), 'no-cache');
  }
});

test('bản build: tệp có mã băm được nhớ lâu; API, tệp mô hình không bị nuốt bởi index.html', async () => {
  const js = await fetch(`${base}/assets/index-abc123.js`);
  assert.match(js.headers.get('cache-control'), /immutable/);
  const api = await fetch(`${base}/api/khong-co`);
  assert.equal(api.status, 404);
  assert.match(api.headers.get('content-type'), /json/);
  assert.equal((await fetch(`${base}/models/khong-co.glb`)).status, 404);
  assert.equal((await fetch(`${base}/models/cat.glb`)).status, 200);
});

test('header bảo mật cơ bản khi mở ra Internet', async () => {
  const r = await fetch(`${base}/`);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.equal(r.headers.get('x-powered-by'), null);
});

// Gọi bộ giới hạn với yêu cầu giả
function attempt(limiter, { email = 'a@b.vn', ip = '1.2.3.4', fail = true } = {}) {
  const req = { body: { email }, ip, get: () => undefined };
  const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  let passed = false;
  limiter(req, res, () => { passed = true; });
  if (passed) (fail ? req.loginFailed : req.loginSucceeded)();
  return { passed, status: res.statusCode, code: res.body?.code };
}

test('giới hạn đăng nhập: sai 5 lần thì chặn 429, hết 15 phút thì mở lại; email khác, máy khác không bị ảnh hưởng', () => {
  let t = 0;
  const limiter = createLoginLimiter({ now: () => t });
  for (let i = 0; i < MAX_FAILS; i++) assert.equal(attempt(limiter).passed, true);
  const blocked = attempt(limiter);
  assert.deepEqual([blocked.passed, blocked.status, blocked.code], [false, 429, 'TOO_MANY_REQUESTS']);
  assert.equal(attempt(limiter, { email: 'A@B.VN' }).passed, false, 'email viết hoa vẫn là một');
  assert.equal(attempt(limiter, { email: 'khac@b.vn' }).passed, true);
  assert.equal(attempt(limiter, { ip: '5.6.7.8' }).passed, true);
  t += WINDOW_MS + 1;
  assert.equal(attempt(limiter).passed, true);
});

test('giới hạn đăng nhập: đăng nhập đúng thì xoá số lần sai', () => {
  const limiter = createLoginLimiter();
  for (let i = 0; i < MAX_FAILS - 1; i++) attempt(limiter);
  attempt(limiter, { fail: false });
  for (let i = 0; i < MAX_FAILS; i++) assert.equal(attempt(limiter).passed, true);
});

test('bài giảng mẫu (CV7.3): đúng cấu trúc, cảnh đúng schema và đúng quan hệ, mọi mô hình có trong thư viện gốc', async () => {
  const { checkDemoLessons } = await import('../src/services/demoLessons.js');
  const { listModels } = await import('../src/services/modelLibrary.js');
  const { checkRelation } = await import('../../shared/layout/relations.js');
  const lessons = JSON.parse(await fs.readFile(path.resolve(import.meta.dirname, '../../database/demo-lessons.json'), 'utf8'));
  const library = await listModels();
  const byId = new Map(library.map((m) => [m.id, m]));
  assert.deepEqual(checkDemoLessons(lessons, new Set(byId.keys())), []);
  assert.ok(lessons.length >= 3 && lessons.length <= 5);
  assert.equal(new Set(lessons.map((l) => l.title)).size, lessons.length, 'tiêu đề không trùng (chép lại thì bỏ qua theo tiêu đề)');
  for (const l of lessons) for (const s of l.slides) {
    assert.equal(checkRelation(s.scene.relations[0], s.scene.objects, byId).ok, true, `${l.title}: ${s.sentence}`);
  }
  assert.match(checkDemoLessons([{ title: 'x', request: 'y', slides: [{ scene: { ...lessons[0].slides[0].scene, objects: [{ ...lessons[0].slides[0].scene.objects[0], modelId: 'khong-co' }, ...lessons[0].slides[0].scene.objects.slice(1)] } }] }], new Set(byId.keys()))[0], /khong-co/);
});
