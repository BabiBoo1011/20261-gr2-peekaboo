// Kiểm thử tự chọn góc camera (CV5.7, BR11). Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { worldBox } from '../../shared/layout/frame.js';
import { placeTwo, placeBetween } from '../../shared/layout/place.js';
import { chooseCamera, frameScene, inView, ELEVATION_BY_RELATION } from '../../shared/layout/camera.js';

const models = await listModels();
const byId = new Map(models.map((m) => [m.id, m]));
const corners = (b) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1 ? b.max[0] : b.min[0], k & 2 ? b.max[1] : b.min[1], k & 4 ? b.max[2] : b.min[2]]);
const points = (objects) => objects.flatMap((o) => corners(worldBox({ bbox: byId.get(o.modelId).bbox, position: o.position, scale: o.scale })));
const two = (relation, s, o) => placeTwo({ relation, subject: { key: s, model: byId.get(s) }, object: { key: o, model: byId.get(o) } });

test('camera nhìn vào tâm cảnh từ phía trước (+Z), cao hơn cảnh, lệch sang phải', () => {
  const cam = frameScene([{ min: [-1, 0, -1], max: [1, 2, 1] }]);
  assert.deepEqual(cam.target, [0, 1, 0]);
  assert.ok(cam.position[2] > 0 && cam.position[1] > 1 && cam.position[0] > 0);
});

test('inView: điểm sau lưng camera hoặc ngoài khung hình thì không thấy', () => {
  const cam = { position: [0, 0, 10], target: [0, 0, 0] };
  assert.equal(inView(cam, [[0, 0, 0]]), true);
  assert.equal(inView(cam, [[0, 0, 20]]), false);
  assert.equal(inView(cam, [[100, 0, 0]]), false);
});

test('BR11: camera thấy đủ mọi vật ở mọi cảnh (mẫu 1/5 cặp vật × 6 giới từ, 1100 bộ ba between)', () => {
  let k = 0;
  for (const relation of ['in', 'on', 'under', 'in front of', 'behind', 'next to']) {
    for (const o of models) {
      for (const s of models) {
        if (s.id === o.id || k++ % 5) continue;
        const p = two(relation, s.id, o.id);
        const cam = chooseCamera(p.objects, byId, { relation: p.placedAs, subject: s.id });
        assert.ok(inView(cam, points(p.objects)), `${s.id} ${relation} ${o.id}`);
      }
    }
  }
  for (let i = 0; i < models.length; i++) {
    for (let j = 0; j < models.length; j += 7) {
      const [s, o, o2] = [models[i], models[j], models[(i * 13 + j * 5 + 3) % models.length]];
      if (new Set([s.id, o.id, o2.id]).size < 3) continue;
      const p = placeBetween({ subject: { key: s.id, model: s }, object: { key: o.id, model: o }, object2: { key: o2.id, model: o2 } });
      assert.ok(inView(chooseCamera(p.objects, byId, { relation: 'between', subject: s.id }), points(p.objects)));
    }
  }
});

test('góc nhìn theo giới từ: thấp để thấy dưới gầm, cao để thấy trong lòng; vật lộ hoàn toàn ở cảnh quen thuộc', () => {
  const under = chooseCamera(two('under', 'cat', 'table').objects, byId, { relation: 'under', subject: 'cat' });
  assert.equal(under.elevation, ELEVATION_BY_RELATION.under);
  assert.equal(under.visibility, 1);
  // Quả bóng trong hộp: ở góc mặc định 45° thành hộp che một phần, nên camera tự nâng lên cao hơn để nhìn vào lòng hộp
  const inside = chooseCamera(two('in', 'ball', 'box').objects, byId, { relation: 'in', subject: 'ball' });
  assert.ok(inside.elevation >= ELEVATION_BY_RELATION.in);
  assert.ok(inside.visibility >= 0.5); // bóng nằm sâu trong hộp, góc nào cũng chỉ thấy được khoảng nửa
  for (const [r, s, o] of [['on', 'apple', 'table'], ['in front of', 'dog', 'sofa'], ['next to', 'ball', 'chair'], ['in', 'book', 'bookcase'], ['on', 'teddy-bear', 'chair']]) {
    assert.equal(chooseCamera(two(r, s, o).objects, byId, { relation: r, subject: s }).visibility, 1, `${s} ${r} ${o}`);
  }
});

test('behind: vật sau vật mốc vẫn lộ ít nhất một nửa (nhờ ló ra và camera chéo)', () => {
  for (const [s, o] of [['cat', 'fridge'], ['ball', 'sofa'], ['dog', 'bookcase'], ['apple', 'box']]) {
    const cam = chooseCamera(two('behind', s, o).objects, byId, { relation: 'behind', subject: s });
    assert.ok(cam.visibility >= 0.5, `${s} behind ${o}: ${cam.visibility}`);
  }
});
