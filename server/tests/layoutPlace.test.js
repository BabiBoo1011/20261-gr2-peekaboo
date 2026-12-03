// Kiểm thử luật đặt vật cho 6 giới từ hai vật (CV5.2), chạy trên mọi cặp vật của thư viện. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { worldBox, placementBox, GAP_MIN, MAX_GROW, MAX_SHRINK } from '../../shared/layout/frame.js';
import { placeTwo, ROLE_OF } from '../../shared/layout/place.js';

const models = await listModels();
const byId = new Map(models.map((m) => [m.id, m]));
const EPS = 1e-3;

function scene(relation, subjectId, objectId) {
  const r = placeTwo({ relation, subject: { key: subjectId, model: byId.get(subjectId) }, object: { key: objectId, model: byId.get(objectId) } });
  const [anchor, subj] = r.objects;
  return {
    ...r,
    anchorBox: worldBox({ bbox: byId.get(objectId).bbox, position: anchor.position }),
    subjBox: worldBox({ bbox: byId.get(subjectId).bbox, position: subj.position, scale: subj.scale }),
    subj,
  };
}
// Mọi cặp (vật được đặt, vật mốc) khác nhau; giới từ in/on/under chỉ với vật mốc có vùng đặt vật tương ứng
function* pairs(relation) {
  for (const o of models) {
    if (ROLE_OF[relation] && !o.placement[ROLE_OF[relation]]) continue;
    for (const s of models) if (s.id !== o.id) yield [s.id, o.id];
  }
}
const overlap1D = (a, b, i) => Math.min(a.max[i], b.max[i]) - Math.max(a.min[i], b.min[i]);

test('ví dụ: con mèo dưới cái bàn, quả táo trên cái bàn, bút chì trong cặp sách', () => {
  const cat = scene('under', 'cat', 'table');
  assert.deepEqual(cat.subj.position, [0, 0, 0]);
  // Mèo dài 0,32 m < 25% chiều rộng bàn nên được phóng to để nhìn rõ, vẫn vừa gầm bàn cao 0,64 m
  assert.ok(cat.subj.scale > 1 && cat.subjBox.max[1] < byId.get('table').placement.under.height);
  assert.deepEqual(cat.warnings, []);
  assert.equal(scene('on', 'apple', 'table').subj.position[1], byId.get('table').placement.surface.y);
  assert.equal(scene('in', 'pencil', 'school-bag').subj.position[1], byId.get('school-bag').placement.container.floorY);
});

for (const relation of ['in', 'on', 'under']) {
  test(`${relation}: vật nằm trong vùng đặt vật của vật mốc (mọi cặp)`, () => {
    let n = 0;
    for (const [s, o] of pairs(relation)) {
      const { subjBox, subj } = scene(relation, s, o);
      const region = placementBox(byId.get(o).placement, ROLE_OF[relation]);
      for (const i of [0, 2]) {
        assert.ok(subjBox.min[i] >= region.min[i] - EPS && subjBox.max[i] <= region.max[i] + EPS, `${s} ${relation} ${o}: trục ${i}`);
      }
      assert.ok(Math.abs(subjBox.min[1] - region.min[1]) < EPS, `${s} ${relation} ${o}: đáy vật`);
      if (relation === 'under') assert.ok(subjBox.max[1] <= region.max[1] + EPS, `${s} under ${o}: chạm mặt dưới`);
      assert.ok(subj.scale <= MAX_GROW + EPS);
      n++;
    }
    assert.ok(n > 100, `chỉ có ${n} cặp`);
  });
}

test('in với ngăn có trần (giá sách): vật vừa cả chiều cao', () => {
  for (const s of models) {
    if (s.id === 'bookcase') continue;
    const { subjBox } = scene('in', s.id, 'bookcase');
    assert.ok(subjBox.max[1] <= byId.get('bookcase').placement.container.rimY + EPS, s.id);
  }
});

const SIDE = { 'in front of': [2, 1], behind: [2, -1], 'next to': [0, 1] };
for (const [relation, [axis, sign]] of Object.entries(SIDE)) {
  test(`${relation}: đúng phía, không chạm vật mốc, khoảng hở ≥ ${GAP_MIN} m (mọi cặp)`, () => {
    for (const [s, o] of pairs(relation)) {
      const { subjBox, anchorBox } = scene(relation, s, o);
      const gap = sign > 0 ? subjBox.min[axis] - anchorBox.max[axis] : anchorBox.min[axis] - subjBox.max[axis];
      assert.ok(gap >= GAP_MIN - EPS, `${s} ${relation} ${o}: hở ${gap}`);
      assert.ok(subjBox.min[1] === 0, `${s} ${relation} ${o}: đứng trên sàn`);
    }
  });
}

test('behind: vật thấp hơn vật mốc thì ló ra bên phải, vẫn chồng một phần theo chiều ngang', () => {
  for (const [s, o] of pairs('behind')) {
    const { subjBox, anchorBox } = scene('behind', s, o);
    if (subjBox.max[1] > anchorBox.max[1]) continue;
    assert.ok(subjBox.max[0] > anchorBox.max[0] + EPS, `${s} behind ${o}: không ló ra`);
    assert.ok(overlap1D(subjBox, anchorBox, 0) > 0, `${s} behind ${o}: lệch hẳn sang bên, không còn ở phía sau`);
  }
});

test('tỉ lệ: phóng to vật quá nhỏ, thu nhỏ vật không vừa và báo cảnh không hợp lý', () => {
  const pencil = scene('on', 'pencil', 'table');
  assert.ok(pencil.subj.scale > 1); // bút chì 18 cm được phóng to để nhìn rõ trên bàn 1,35 m
  assert.deepEqual(pencil.warnings, []);
  const dog = scene('under', 'dog', 'bed'); // gầm giường chỉ cao 9 cm
  assert.ok(dog.subj.scale < 1 / MAX_SHRINK);
  assert.equal(dog.warnings.length, 2);
  assert.match(dog.warnings[1], /Cảnh không hợp lý/);
  // Phóng to bị chặn bởi chỗ đặt: quả bóng dưới ghế chỉ to lên tới mức vừa gầm ghế
  const ball = scene('under', 'ball', 'chair');
  assert.ok(ball.subjBox.max[1] <= byId.get('chair').placement.under.height);
  assert.deepEqual(ball.warnings, []);
});

test('vật không có mô hình dùng thẻ chữ; giới từ lạ thì báo lỗi', () => {
  const r = placeTwo({ relation: 'next to', subject: { key: 'kite', model: null }, object: { key: 'table', model: byId.get('table') } });
  assert.equal(r.objects[1].modelId, null);
  assert.throws(() => placeTwo({ relation: 'between', subject: { key: 'a', model: null }, object: { key: 'b', model: null } }), /chưa có luật/);
});
