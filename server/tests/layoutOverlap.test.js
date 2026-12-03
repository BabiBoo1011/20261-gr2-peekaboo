// Kiểm thử kiểm tra chồng lấn (CV5.5, BR10). Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { intersectBoxes, findOverlaps } from '../../shared/layout/overlap.js';
import { placeTwo, placeBetween } from '../../shared/layout/place.js';
import { PREPOSITIONS } from '../../shared/constants.js';

const models = await listModels();
const byId = new Map(models.map((m) => [m.id, m]));
const obj = (key, position, scale = 1) => ({ key, modelId: byId.has(key) ? key : null, position, rotationY: 0, scale });

test('phần giao của hai hộp; chạm mặt không tính', () => {
  const a = { min: [0, 0, 0], max: [1, 1, 1] };
  assert.deepEqual(intersectBoxes(a, { min: [0.5, 0.5, 0.5], max: [2, 2, 2] }), { min: [0.5, 0.5, 0.5], max: [1, 1, 1] });
  assert.equal(intersectBoxes(a, { min: [1, 0, 0], max: [2, 1, 1] }), null); // chạm mặt
  assert.equal(intersectBoxes(a, { min: [3, 3, 3], max: [4, 4, 4] }), null);
});

test('vật dưới gầm, trong lòng, trên mặt đỡ không bị tính là chồng lấn', () => {
  const tableTop = byId.get('table').placement.surface.y;
  assert.deepEqual(findOverlaps([obj('table', [0, 0, 0]), obj('cat', [0, 0, 0])], byId), []);
  assert.deepEqual(findOverlaps([obj('table', [0, 0, 0]), obj('apple', [0, tableTop, 0])], byId), []);
  assert.deepEqual(findOverlaps([obj('box', [0, 0, 0]), obj('ball', [0, 0, 0], 0.5)], byId), []);
});

test('phát hiện chồng lấn: con mèo xuyên mặt bàn, hai con vật đứng trùng chỗ', () => {
  const through = findOverlaps([obj('table', [0, 0, 0]), obj('cat', [0, 0.5, 0])], byId); // đầu mèo xuyên mặt bàn
  assert.equal(through.length, 1);
  assert.deepEqual([through[0].a, through[0].b], ['table', 'cat']);
  assert.equal(findOverlaps([obj('cat', [0, 0, 0]), obj('dog', [0.1, 0, 0])], byId).length, 1);
  // Vật thò ra ngoài lòng hộp theo chiều ngang thì vẫn là chồng lấn
  assert.equal(findOverlaps([obj('box', [0, 0, 0]), obj('ball', [0.2, 0, 0])], byId).length, 1);
});

test('thẻ chữ (không có mô hình) cũng được kiểm tra', () => {
  assert.equal(findOverlaps([obj('kite', [0, 0, 0]), obj('cat', [0, 0, 0])], byId).length, 1);
  assert.deepEqual(findOverlaps([obj('kite', [0, 0, 0]), obj('cat', [1, 0, 0])], byId), []);
});

test('mọi cảnh do bộ sắp xếp tạo ra đều không chồng lấn (mọi cặp vật × 6 giới từ; 1100 bộ ba between)', () => {
  let n = 0;
  for (const relation of PREPOSITIONS.filter((p) => p !== 'between')) {
    for (const o of models) {
      for (const s of models) {
        if (s.id === o.id) continue;
        const r = placeTwo({ relation, subject: { key: s.id, model: s }, object: { key: o.id, model: o } });
        const found = findOverlaps(r.objects, byId);
        assert.deepEqual(found, [], `${s.id} ${relation} ${o.id}: ${JSON.stringify(found)}`);
        n++;
      }
    }
  }
  for (let i = 0; i < models.length; i++) {
    for (let j = 0; j < models.length; j += 7) {
      const [s, o, o2] = [models[i], models[j], models[(i * 13 + j * 5 + 3) % models.length]];
      if (new Set([s.id, o.id, o2.id]).size < 3) continue;
      const r = placeBetween({ subject: { key: s.id, model: s }, object: { key: o.id, model: o }, object2: { key: o2.id, model: o2 } });
      assert.deepEqual(findOverlaps(r.objects, byId), [], `${s.id} between ${o.id} and ${o2.id}`);
      n++;
    }
  }
  assert.ok(n > 49000, `chỉ có ${n} cảnh`);
});
