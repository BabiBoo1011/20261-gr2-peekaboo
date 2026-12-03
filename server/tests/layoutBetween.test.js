// Kiểm thử luật đặt vật cho "between" (CV5.3) và hàm đặt vật chung cho 7 giới từ. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { worldBox, GAP_MIN, MAX_GROW } from '../../shared/layout/frame.js';
import { placeBetween, placeRelation } from '../../shared/layout/place.js';
import { PREPOSITIONS } from '../../shared/constants.js';

const models = await listModels();
const byName = new Map(models.map((m) => [m.nameEn, m]));
const EPS = 1e-3;

function between(s, o, o2) {
  const r = placeBetween({ subject: { key: s, model: byName.get(s) }, object: { key: o, model: byName.get(o) }, object2: { key: o2, model: byName.get(o2) } });
  const boxes = r.objects.map((x) => worldBox({ bbox: (byName.get(x.key)?.bbox) ?? [0.4, 0.3, 0.05], position: x.position, scale: x.scale }));
  return { ...r, boxes };
}

test('ví dụ: quả bóng giữa cái ghế và cái hộp', () => {
  const { objects, boxes, warnings } = between('ball', 'chair', 'box');
  assert.deepEqual(objects.map((o) => o.key), ['chair', 'ball', 'box']);
  assert.deepEqual(objects[1].position, [0, 0, 0]);
  assert.ok(objects[0].position[0] < 0 && objects[2].position[0] > 0);
  assert.equal(objects[0].scale, 1);
  assert.equal(objects[2].scale, 1);
  assert.ok(boxes[1].min[0] - boxes[0].max[0] >= GAP_MIN - EPS);
  assert.deepEqual(warnings, []);
});

test('mọi bộ ba vật (mẫu 2000 bộ): trái – giữa – phải, không chạm nhau, cùng trên sàn, cùng hàng', () => {
  // Chọn bộ ba theo bước cố định để kiểm thử chạy nhanh mà vẫn phủ đủ các loại vật
  let n = 0;
  for (let i = 0; i < models.length; i++) {
    for (let j = 0; j < models.length; j += 7) {
      const k = (i * 13 + j * 5 + 3) % models.length;
      const [s, o, o2] = [models[i], models[j], models[k]].map((m) => m.nameEn);
      if (new Set([s, o, o2]).size < 3) continue;
      const { boxes, objects } = between(s, o, o2);
      const [L, M, R] = boxes;
      assert.ok(M.min[0] - L.max[0] >= GAP_MIN - EPS, `${s} giữa ${o} và ${o2}: chạm bên trái`);
      assert.ok(R.min[0] - M.max[0] >= GAP_MIN - EPS, `${s} giữa ${o} và ${o2}: chạm bên phải`);
      assert.ok(boxes.every((b) => b.min[1] === 0), 'đứng trên sàn');
      assert.ok(objects.every((x) => x.position[2] === 0), 'cùng hàng');
      assert.ok(objects[1].scale >= 1 && objects[1].scale <= MAX_GROW + EPS, 'chỉ phóng to, không thu nhỏ');
      n++;
    }
  }
  assert.ok(n > 1000, `chỉ có ${n} bộ`);
});

test('between: vật nhỏ được phóng to theo vật mốc lớn hơn', () => {
  const { objects } = between('pencil', 'apple', 'bed');
  assert.ok(objects[1].scale > 1);
});

test('placeRelation xử lý đủ 7 giới từ, đọc tên vật từ dàn ý', () => {
  for (const relation of PREPOSITIONS) {
    const r = relation === 'between'
      ? { subject: 'ball', relation, object: 'chair', object2: 'box' }
      : { subject: 'cat', relation, object: relation === 'in' ? 'box' : 'table' };
    const out = placeRelation(r, byName);
    assert.equal(out.objects.length, relation === 'between' ? 3 : 2, relation);
    assert.ok(out.objects.some((o) => o.key === r.subject), relation);
  }
  // Vật không có mô hình: thẻ chữ thay thế
  const card = placeRelation({ subject: 'kite', relation: 'between', object: 'chair', object2: 'box' }, byName);
  assert.equal(card.objects[1].modelId, null);
});
