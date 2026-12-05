// Kiểm thử API bài giảng, slide, chia sẻ và quản trị thư viện (giai đoạn 6) trên PostgreSQL thật.
// Cần CSDL tạm đã chạy schema.sql, đặt qua TEST_DATABASE_URL; không đặt thì bỏ qua.
// Kiểm thử XOÁ SẠCH các bảng nên KHÔNG trỏ vào CSDL thật. Tệp tải lên ghi vào một thư mục tạm.
import os from 'node:os';
import path from 'node:path';
import fsSync from 'node:fs';
process.env.JWT_SECRET ??= 'khoa-chi-dung-cho-kiem-thu-dai-hon-32-ky-tu';
process.env.UPLOADS_DIR = fsSync.mkdtempSync(path.join(os.tmpdir(), 'peekaboo-uploads-'));
const { test, before, after } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs/promises');
const pg = (await import('pg')).default;
const { createApp } = await import('../src/app.js');
const { signToken, hashPassword } = await import('../src/services/auth.js');
const { createUser } = await import('../src/services/users.js');
const { readCatalog, importModels } = await import('../src/services/modelImport.js');
const { listModels } = await import('../src/services/modelLibrary.js');
const { createLesson } = await import('../src/services/lessons.js');
const { newSlide } = await import('../../shared/slideEdit.js');
const { MODELS_DIR } = await import('../src/config.js');

const URL_ = process.env.TEST_DATABASE_URL;
const skip = !URL_ && 'chưa đặt TEST_DATABASE_URL';
let db, server, base, tokA, tokB, tokAdmin, lessonId, library;

before(async () => {
  if (skip) return;
  db = new pg.Pool({ connectionString: URL_ });
  await db.query('TRUNCATE users, lessons, slides, generations, models, model_embeddings RESTART IDENTITY CASCADE');
  await importModels(await readCatalog(), db);
  const mk = async (email, role) => createUser(db, { email, displayName: email, passwordHash: await hashPassword('matkhau123'), role });
  const [a, b, admin] = [await mk('a@x.vn', 'TEACHER'), await mk('b@x.vn', 'TEACHER'), await mk('qtv@x.vn', 'SYSTEM_ADMIN')];
  [tokA, tokB, tokAdmin] = [a, b, admin].map((u) => signToken(u));
  library = await listModels();
  const m = (id) => library.find((x) => x.id === id);
  const slides = [newSlide({ subject: m('cat'), relation: 'under', object: m('table') }, library).slide,
    newSlide({ subject: m('book'), relation: 'on', object: m('desk') }, library).slide];
  lessonId = await createLesson(db, Number(a.id), { title: 'Prepositions in the classroom', grade: 3, request: 'in, on, under', slides });
  server = createApp({ db }).listen(0);
  base = `http://localhost:${server.address().port}`;
});
after(async () => {
  if (skip) return;
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  await db.end();
  const { pool } = await import('../src/db/pool.js');
  await pool.end();
  // Windows có thể còn giữ tệp vừa phục vụ một lúc: thử xoá lại vài lần
  await fs.rm(process.env.UPLOADS_DIR, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

async function call(method, p, { body, token, raw, type } = {}) {
  const headers = { ...(token && { Authorization: `Bearer ${token}` }) };
  if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (type) headers['Content-Type'] = type;
  const res = await fetch(base + p, { method, headers, body: raw ?? (body instanceof FormData ? body : body && JSON.stringify(body)) });
  return { status: res.status, body: res.status === 204 ? null : await res.json().catch(() => null) };
}

test('danh sách: chỉ bài của mình, có số slide, ảnh bìa; tìm theo tiêu đề', { skip }, async () => {
  const a = await call('GET', '/api/lessons', { token: tokA });
  assert.equal(a.status, 200);
  assert.equal(a.body.length, 1);
  assert.equal(a.body[0].slideCount, 2);
  assert.deepEqual(a.body[0].coverModels.sort(), ['cat', 'table']);
  assert.equal((await call('GET', '/api/lessons?q=classroom', { token: tokA })).body.length, 1);
  assert.equal((await call('GET', '/api/lessons?q=animals', { token: tokA })).body.length, 0);
  assert.equal((await call('GET', '/api/lessons', { token: tokB })).body.length, 0);
  assert.equal((await call('GET', '/api/lessons', { token: tokAdmin })).status, 403);
});

test('mở bài: kèm slide và thông tin mô hình; bài của người khác, id sai → 404 (BR04)', { skip }, async () => {
  const r = await call('GET', `/api/lessons/${lessonId}`, { token: tokA });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.slides.map((s) => s.position), [1, 2]);
  assert.deepEqual(r.body.models.map((m) => m.id).sort(), ['book', 'cat', 'desk', 'table']);
  assert.equal((await call('GET', `/api/lessons/${lessonId}`, { token: tokB })).status, 404);
  assert.equal((await call('GET', '/api/lessons/abc', { token: tokA })).status, 404);
});

test('sửa tiêu đề, khối lớp; dữ liệu sai → 400; người khác → 404', { skip }, async () => {
  const r = await call('PATCH', `/api/lessons/${lessonId}`, { token: tokA, body: { title: ' Giới từ ', grade: 4 } });
  assert.deepEqual([r.status, r.body.title, r.body.grade], [200, 'Giới từ', 4]);
  assert.equal((await call('PATCH', `/api/lessons/${lessonId}`, { token: tokA, body: { title: '' } })).status, 400);
  assert.equal((await call('PATCH', `/api/lessons/${lessonId}`, { token: tokA, body: { grade: 7 } })).status, 400);
  assert.equal((await call('PATCH', `/api/lessons/${lessonId}`, { token: tokB, body: { title: 'x' } })).status, 404);
});

test('slide: thêm theo quan hệ, sửa chữ, cảnh sai hoặc mô hình lạ → 400', { skip }, async () => {
  const add = await call('POST', `/api/lessons/${lessonId}/slides`, { token: tokA, body: { relation: 'between', subjectId: 'ball', objectId: 'box', object2Id: 'chair' } });
  assert.equal(add.status, 201);
  assert.equal(add.body.position, 3);
  assert.equal(add.body.sentence, 'The ball is between the box and the chair.');
  assert.equal((await call('POST', `/api/lessons/${lessonId}/slides`, { token: tokA, body: { relation: 'on', subjectId: 'ball', objectId: 'ball' } })).status, 400);
  assert.equal((await call('POST', `/api/lessons/${lessonId}/slides`, { token: tokA, body: { relation: 'above', subjectId: 'ball', objectId: 'box' } })).status, 400);
  assert.equal((await call('POST', `/api/lessons/${lessonId}/slides`, { token: tokB, body: { relation: 'on', subjectId: 'ball', objectId: 'box' } })).status, 404);

  const id = add.body.id;
  const p = await call('PATCH', `/api/lessons/${lessonId}/slides/${id}`, { token: tokA, body: { title: 'Between', sentenceVi: '', vocabulary: [{ en: 'ball', vi: 'quả bóng' }] } });
  assert.deepEqual([p.status, p.body.title, p.body.sentenceVi, p.body.vocabulary.length], [200, 'Between', null, 1]);
  const scene = structuredClone(add.body.scene);
  scene.objects[0].scale = -1;
  assert.equal((await call('PATCH', `/api/lessons/${lessonId}/slides/${id}`, { token: tokA, body: { scene } })).status, 400);
  scene.objects[0].scale = 1;
  scene.objects[0].modelId = 'khong-co';
  const unknown = await call('PATCH', `/api/lessons/${lessonId}/slides/${id}`, { token: tokA, body: { scene } });
  assert.deepEqual([unknown.status, /khong-co/.test(unknown.body.error)], [400, true]);
  scene.objects[0].modelId = 'ball';
  scene.objects[0].position = [0.1, 0, 0.2]; // chỉnh vị trí bằng chuột (F24)
  assert.deepEqual((await call('PATCH', `/api/lessons/${lessonId}/slides/${id}`, { token: tokA, body: { scene } })).body.scene.objects[0].position, [0.1, 0, 0.2]);
});

test('sắp xếp lại, xoá slide; không quá 10 slide, không xoá slide cuối (BR01)', { skip }, async () => {
  const { body: lesson } = await call('GET', `/api/lessons/${lessonId}`, { token: tokA });
  const ids = lesson.slides.map((s) => s.id);
  const r = await call('PUT', `/api/lessons/${lessonId}/slides/order`, { token: tokA, body: { slideIds: [ids[2], ids[0], ids[1]] } });
  assert.deepEqual(r.body.map((s) => s.id), [ids[2], ids[0], ids[1]]);
  assert.deepEqual(r.body.map((s) => s.position), [1, 2, 3]);
  assert.equal((await call('PUT', `/api/lessons/${lessonId}/slides/order`, { token: tokA, body: { slideIds: [ids[0], ids[1]] } })).status, 400);

  for (let i = 0; i < 7; i++) await call('POST', `/api/lessons/${lessonId}/slides`, { token: tokA, body: { relation: 'on', subjectId: 'ball', objectId: 'table' } });
  const full = await call('POST', `/api/lessons/${lessonId}/slides`, { token: tokA, body: { relation: 'on', subjectId: 'ball', objectId: 'table' } });
  assert.deepEqual([full.status, /tối đa 10/.test(full.body.error)], [400, true]);

  assert.equal((await call('DELETE', `/api/lessons/${lessonId}/slides/${ids[0]}`, { token: tokA })).status, 204);
  const after = (await call('GET', `/api/lessons/${lessonId}`, { token: tokA })).body.slides;
  assert.equal(after.length, 9);
  assert.deepEqual(after.map((s) => s.position), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (const s of after.slice(1)) await call('DELETE', `/api/lessons/${lessonId}/slides/${s.id}`, { token: tokA });
  const last = await call('DELETE', `/api/lessons/${lessonId}/slides/${after[0].id}`, { token: tokA });
  assert.deepEqual([last.status, /ít nhất 1/.test(last.body.error)], [400, true]);
});

test('chia sẻ: khách xem được khi bật; tắt thì link hết hiệu lực; bật lại tạo mã mới (BR05)', { skip }, async () => {
  const on = await call('PUT', `/api/lessons/${lessonId}/share`, { token: tokA, body: { enabled: true } });
  assert.equal(on.body.shareEnabled, true);
  const code = on.body.shareCode;
  assert.match(code, /^[\w-]{16}$/);
  const guest = await call('GET', `/api/shared/${code}`);
  assert.equal(guest.status, 200);
  assert.ok(guest.body.slides.length && guest.body.models.length);
  assert.equal(guest.body.request, undefined, 'khách không thấy mô tả gốc');
  assert.equal((await call('PUT', `/api/lessons/${lessonId}/share`, { token: tokB, body: { enabled: true } })).status, 404);
  await call('PUT', `/api/lessons/${lessonId}/share`, { token: tokA, body: { enabled: false } });
  assert.equal((await call('GET', `/api/shared/${code}`)).status, 404);
  const again = await call('PUT', `/api/lessons/${lessonId}/share`, { token: tokA, body: { enabled: true } });
  assert.notEqual(again.body.shareCode, code);
  assert.equal((await call('GET', `/api/shared/${code}`)).status, 404);
  assert.equal((await call('GET', '/api/shared/khong-co-ma-nay')).status, 404);
  assert.equal((await call('PUT', `/api/lessons/${lessonId}/share`, { token: tokA, body: { enabled: 'yes' } })).status, 400);
});

test('thư viện: lọc theo chủ đề, tìm theo tên tiếng Việt; gợi ý mô hình (từ khoá khi chưa có vector)', { skip }, async () => {
  const animals = await call('GET', '/api/models?topic=animals', { token: tokA });
  assert.ok(animals.body.length > 5 && animals.body.every((m) => m.topic === 'animals'));
  assert.ok((await call('GET', '/api/models?q=mèo', { token: tokA })).body.some((m) => m.id === 'cat'));
  const s = await call('GET', '/api/models/search?q=cat', { token: tokA });
  assert.equal(s.body.results[0].id, 'cat');
  assert.equal(s.body.semantic, false);
  assert.equal((await call('GET', '/api/models/search?q=cat', { token: tokAdmin })).status, 403);
});

function uploadForm(overrides = {}, file = null) {
  const form = new FormData();
  const fields = { nameEn: 'Toy Ball', nameVi: 'bóng đồ chơi', topic: 'toys', tagsEn: 'ball, toy', tagsVi: 'bóng', sourceUrl: 'https://example.com', author: 'Thử', license: 'CC0', size: '0.3', ...overrides };
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  if (file) form.append('file', new Blob([file.data]), file.name);
  return form;
}

test('quản trị: tải mô hình lên → chuẩn hoá, dùng được ngay; trùng mã → 409; tệp lớn, sai loại → 400', { skip }, async () => {
  const glb = await fs.readFile(path.join(MODELS_DIR, 'processed', 'ball.glb'));
  const r = await call('POST', '/api/admin/models', { token: tokAdmin, body: uploadForm({}, { data: glb, name: 'ball.glb' }) });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.model.id, 'toy-ball');
  assert.equal(r.body.model.bbox[1], 0.3);
  assert.ok(Array.isArray(r.body.warnings));
  const file = await fetch(`${base}/models/toy-ball.glb`);
  assert.equal(file.status, 200);
  assert.ok((await call('GET', '/api/models?topic=toys', { token: tokA })).body.some((m) => m.id === 'toy-ball'));

  assert.equal((await call('POST', '/api/admin/models', { token: tokAdmin, body: uploadForm({}, { data: glb, name: 'ball.glb' }) })).status, 409);
  assert.equal((await call('POST', '/api/admin/models', { token: tokAdmin, body: uploadForm({ id: 'x2' }, { data: glb, name: 'ball.obj' }) })).status, 400);
  const big = await call('POST', '/api/admin/models', { token: tokAdmin, body: uploadForm({ id: 'x3' }, { data: Buffer.alloc(2.1 * 1024 * 1024), name: 'big.glb' }) });
  assert.deepEqual([big.status, /2 MB/.test(big.body.error)], [400, true]);
  const broken = await call('POST', '/api/admin/models', { token: tokAdmin, body: uploadForm({ id: 'x4' }, { data: Buffer.from('rác'), name: 'x.glb' }) });
  assert.equal(broken.status, 400);
  assert.equal((await call('POST', '/api/admin/models', { token: tokA, body: uploadForm({ id: 'x5' }, { data: glb, name: 'ball.glb' }) })).status, 403);
});

test('quản trị: ảnh xem trước PNG; ẩn mô hình thì giáo viên không thấy nhưng vẫn mở được theo id (BR08)', { skip }, async () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  assert.equal((await call('PUT', '/api/admin/models/toy-ball/preview', { token: tokAdmin, raw: png, type: 'image/png' })).status, 204);
  assert.equal((await fetch(`${base}/previews/toy-ball.png`)).status, 200);
  assert.equal((await call('PUT', '/api/admin/models/toy-ball/preview', { token: tokAdmin, raw: Buffer.from('abc'), type: 'image/png' })).status, 400);

  const hide = await call('PATCH', '/api/admin/models/toy-ball', { token: tokAdmin, body: { isHidden: true, nameVi: 'quả bóng nhỏ' } });
  assert.deepEqual([hide.status, hide.body.model.isHidden, hide.body.model.nameVi], [200, true, 'quả bóng nhỏ']);
  assert.ok(!(await call('GET', '/api/models', { token: tokA })).body.some((m) => m.id === 'toy-ball'));
  assert.ok((await call('GET', '/api/models', { token: tokAdmin })).body.some((m) => m.id === 'toy-ball'));
  assert.equal((await call('GET', '/api/models/toy-ball')).status, 200);
  assert.equal((await call('PATCH', '/api/admin/models/toy-ball', { token: tokA, body: { isHidden: false } })).status, 403);
  assert.equal((await call('PATCH', '/api/admin/models/khong-co', { token: tokAdmin, body: { isHidden: false } })).status, 404);
  assert.equal((await call('PATCH', '/api/admin/models/toy-ball', { token: tokAdmin, body: { license: 'GPL' } })).status, 400);
});

test('xoá bài: người khác → 404; chủ bài → 204, sau đó không còn', { skip }, async () => {
  assert.equal((await call('DELETE', `/api/lessons/${lessonId}`, { token: tokB })).status, 404);
  assert.equal((await call('DELETE', `/api/lessons/${lessonId}`, { token: tokA })).status, 204);
  assert.equal((await call('GET', `/api/lessons/${lessonId}`, { token: tokA })).status, 404);
});
