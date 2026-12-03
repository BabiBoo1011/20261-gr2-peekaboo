// Kiểm thử xử lý khi không đặt được vật (CV5.4). Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { worldBox, GAP_MIN } from '../../shared/layout/frame.js';
import { placeTwo, ROLE_OF } from '../../shared/layout/place.js';

const models = await listModels();
const byId = new Map(models.map((m) => [m.id, m]));
const EPS = 1e-3;
const place = (relation, s, o) => placeTwo({
  relation,
  subject: { key: s, model: byId.get(s) ?? null },
  object: { key: o, model: byId.get(o) ?? null },
});

test('on vật không có mặt đỡ: đặt lên nóc hộp bao, vẫn đúng quan hệ', () => {
  const r = place('on', 'cat', 'box');
  const box = byId.get('box');
  assert.equal(r.objects[1].position[1], box.bbox[1]);
  assert.equal(r.placedAs, 'on');
  assert.notEqual(r.status, 'fallback');
  assert.match(r.warnings[0], /lên nóc "box"/);
});

test('in, under vật không có lòng chứa, gầm: tạm đặt bên cạnh, trạng thái fallback, có lời khuyên', () => {
  for (const [relation, anchor, word] of [['in', 'table', 'lòng chứa'], ['under', 'sofa', 'khoảng trống dưới gầm']]) {
    const r = place(relation, 'cat', anchor);
    assert.equal(r.status, 'fallback', relation);
    assert.equal(r.placedAs, 'next to', relation);
    assert.match(r.warnings[0], new RegExp(`không có ${word}.*Nên đổi vật hoặc giới từ`), relation);
    const a = worldBox({ bbox: byId.get(anchor).bbox, position: r.objects[0].position });
    const s = worldBox({ bbox: byId.get('cat').bbox, position: r.objects[1].position, scale: r.objects[1].scale });
    assert.ok(s.min[0] - a.max[0] >= GAP_MIN - EPS, `${relation}: không chạm vật mốc`);
  }
});

test('mọi cặp vật × in, on, under: không bao giờ báo lỗi, luôn có trạng thái', () => {
  const counts = {};
  for (const relation of Object.keys(ROLE_OF)) {
    for (const o of models) {
      for (const s of models) {
        if (s.id === o.id) continue;
        const r = place(relation, s.id, o.id);
        assert.ok(['ok', 'shrunk', 'unreasonable', 'fallback'].includes(r.status));
        // fallback chỉ xảy ra với in, under khi vật mốc thiếu vùng đặt vật
        assert.equal(r.status === 'fallback', relation !== 'on' && !o.placement[ROLE_OF[relation]], `${s.id} ${relation} ${o.id}`);
        counts[r.status] = (counts[r.status] ?? 0) + 1;
      }
    }
  }
  assert.ok(counts.ok > 0 && counts.shrunk > 0 && counts.unreasonable > 0 && counts.fallback > 0);
});

test('trạng thái khi thu nhỏ: shrunk và unreasonable (quyết định 3)', () => {
  assert.equal(place('under', 'dog', 'bed').status, 'unreasonable'); // phải thu còn 16%
  const r = place('in', 'teddy-bear', 'school-bag');
  assert.ok(['shrunk', 'unreasonable'].includes(r.status));
  assert.equal(place('under', 'cat', 'table').status, 'ok');
});

test('vật mốc là thẻ chữ (không có mô hình): on đặt lên nóc thẻ, in thì tạm đặt bên cạnh', () => {
  assert.equal(place('on', 'apple', 'kite').placedAs, 'on');
  assert.equal(place('in', 'apple', 'kite').status, 'fallback');
});
