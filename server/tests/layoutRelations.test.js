// Kiểm thử hàm kiểm tra quan hệ không gian (CV5.6). Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { placeTwo, placeBetween } from '../../shared/layout/place.js';
import { checkRelation } from '../../shared/layout/relations.js';

const models = await listModels();
const byId = new Map(models.map((m) => [m.id, m]));
const TWO = ['in', 'on', 'under', 'in front of', 'behind', 'next to'];
const obj = (key, position, scale = 1) => ({ key, modelId: byId.has(key) ? key : null, position, rotationY: 0, scale });
const check = (relation, s, o, objects, o2) => checkRelation({ subject: s, relation, object: o, ...(o2 && { object2: o2 }) }, objects, byId);

test('cảnh đặt tay: đúng thì ok, sai thì chỉ ra điều kiện sai', () => {
  const table = obj('table', [0, 0, 0]);
  const top = byId.get('table').placement.surface.y;
  assert.equal(check('on', 'apple', 'table', [table, obj('apple', [0, top, 0])]).ok, true);
  const floating = check('on', 'apple', 'table', [table, obj('apple', [0, top + 0.3, 0])]);
  assert.equal(floating.ok, false);
  assert.equal(floating.checks.restsOnTop, false);
  assert.equal(check('under', 'cat', 'table', [table, obj('cat', [0, 0, 0])]).ok, true);
  assert.equal(check('under', 'cat', 'table', [table, obj('cat', [3, 0, 0])]).checks.centerInside, false);
  // Con mèo xuyên mặt bàn: điều kiện "dưới" sai và có chồng lấn
  const through = check('under', 'cat', 'table', [table, obj('cat', [0, 0.5, 0])]);
  assert.equal(through.ok, false);
  assert.equal(through.overlaps.length, 1);
});

test('trước, sau, cạnh: đúng phía, cùng hàng, đủ gần', () => {
  const chair = obj('chair', [0, 0, 0]);
  assert.equal(check('in front of', 'ball', 'chair', [chair, obj('ball', [0, 0, 0.6])]).ok, true);
  assert.equal(check('behind', 'ball', 'chair', [chair, obj('ball', [0, 0, 0.6])]).checks.behind, false);
  assert.equal(check('in front of', 'ball', 'chair', [chair, obj('ball', [0, 0, 5])]).checks.near, false); // quá xa
  assert.equal(check('in front of', 'ball', 'chair', [chair, obj('ball', [2, 0, 0.6])]).checks.sameColumn, false); // lệch hẳn sang bên
  assert.equal(check('next to', 'ball', 'chair', [chair, obj('ball', [-0.5, 0, 0])]).ok, true); // bên trái cũng là "next to"
});

test('mọi cảnh do bộ sắp xếp tạo ra thoả đúng giới từ đã dùng và KHÔNG thoả giới từ khác', () => {
  for (const relation of TWO) {
    for (const o of models) {
      for (const s of models) {
        if (s.id === o.id) continue;
        const p = placeTwo({ relation, subject: { key: s.id, model: s }, object: { key: o.id, model: o } });
        for (const q of TWO) {
          const ok = check(q, s.id, o.id, p.objects).ok;
          assert.equal(ok, q === p.placedAs, `${s.id} ${relation} ${o.id} (đặt theo ${p.placedAs}) — kiểm tra "${q}"`);
        }
      }
    }
  }
});

test('cảnh fallback (tạm đặt bên cạnh) bị chấm sai với giới từ gốc', () => {
  const p = placeTwo({ relation: 'in', subject: { key: 'cat', model: byId.get('cat') }, object: { key: 'table', model: byId.get('table') } });
  assert.equal(p.status, 'fallback');
  assert.equal(check('in', 'cat', 'table', p.objects).ok, false);
  assert.equal(check('in', 'cat', 'table', p.objects).checks.hasContainer, false);
});

test('between: cảnh do bộ sắp xếp tạo ra đều đúng; đổi chỗ để vật ra ngoài thì sai', () => {
  let n = 0;
  for (let i = 0; i < models.length; i++) {
    for (let j = 0; j < models.length; j += 7) {
      const [s, o, o2] = [models[i], models[j], models[(i * 13 + j * 5 + 3) % models.length]];
      if (new Set([s.id, o.id, o2.id]).size < 3) continue;
      const p = placeBetween({ subject: { key: s.id, model: s }, object: { key: o.id, model: o }, object2: { key: o2.id, model: o2 } });
      assert.equal(check('between', s.id, o.id, p.objects, o2.id).ok, true, `${s.id} between ${o.id} and ${o2.id}`);
      n++;
    }
  }
  assert.ok(n > 1000);
  const p = placeBetween({ subject: { key: 'ball', model: byId.get('ball') }, object: { key: 'chair', model: byId.get('chair') }, object2: { key: 'box', model: byId.get('box') } });
  const moved = p.objects.map((x) => (x.key === 'ball' ? { ...x, position: [3, 0, 0] } : x));
  assert.equal(check('between', 'ball', 'chair', moved, 'box').ok, false);
});
