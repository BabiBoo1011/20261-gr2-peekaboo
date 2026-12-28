// Kiểm thử bài tập kéo vật (F37): nhận ra quan hệ, chỗ thả vật, cảnh bắt đầu. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { placeRelation } from '../../shared/layout/place.js';
import { describeRelations, landingRegions, landingPoint, challengeStart, settle } from '../../shared/layout/spatial.js';

const models = await listModels();
const byId = new Map(models.map((m) => [m.id, m]));
const obj = (key, position, scale = 1) => ({ key, modelId: key, position, rotationY: 0, scale });
const TWO = ['in', 'on', 'under', 'in front of', 'behind', 'next to'];
const keyMap = (...keys) => new Map(keys.map((k) => [k, byId.get(k)]));

test('nhận ra đúng giới từ của cảnh do bộ sắp xếp tạo ra', () => {
  const cases = [['ball', 'table'], ['cat', 'box'], ['apple', 'chair'], ['teddy-bear', 'bed']].filter(([a, b]) => byId.has(a) && byId.has(b));
  assert.ok(cases.length >= 2);
  for (const [s, o] of cases) {
    for (const relation of TWO) {
      const placed = placeRelation({ subject: s, relation, object: o }, keyMap(s, o));
      if (placed.status === 'fallback') continue;
      const found = describeRelations(placed.objects, byId, { subject: s, object: o }).relations;
      assert.deepEqual(found, [relation], `${s} ${relation} ${o} → ${found}`);
    }
  }
});

test('vật ở xa thì không thoả giới từ nào', () => {
  const r = describeRelations([obj('table', [0, 0, 0]), obj('ball', [5, 0, 5])], byId, { subject: 'ball', object: 'table' });
  assert.deepEqual(r.relations, []);
});

test('thả theo tia chiếu: trúng mặt bàn thì đứng trên bàn, chĩa xuống gầm thì đứng dưới sàn', () => {
  const objects = [obj('table', [0, 0, 0]), obj('ball', [3, 0, 0])];
  const regions = landingRegions(objects, byId, 'ball');
  const top = byId.get('table').placement.surface.y;
  assert.ok(regions.some((r) => r.key === 'table' && r.kind === 'surface'));
  // Nhìn thẳng từ trên xuống tâm bàn
  const down = landingPoint([0, 5, 0], [0, -1, 0], regions);
  assert.deepEqual(down, { position: [0, top, 0], on: 'table' });
  // Từ phía trước, thấp, nhắm vào sàn dưới gầm: tia cắt mặt phẳng mặt bàn ở ngoài bàn nên rơi xuống sàn
  const eye = [0, 1, 3];
  const under = landingPoint(eye, [0, -1, -3], regions);
  assert.equal(under.on, null);
  assert.deepEqual(under.position.map((v) => Math.abs(v) < 1e-6 ? 0 : v), [0, 0, 0]);
  const objectsUnder = [objects[0], { ...objects[1], position: under.position }];
  assert.deepEqual(describeRelations(objectsUnder, byId, { subject: 'ball', object: 'table' }).relations, ['under']);
  // Nhìn lên trời thì không có chỗ thả
  assert.equal(landingPoint([0, 1, 3], [0, 1, 0], regions), null);
});

test('thả vào lòng hộp: vật rơi xuống đáy lòng', () => {
  const box = byId.get('box');
  if (!box?.placement?.container) return;
  const regions = landingRegions([obj('box', [0, 0, 0]), obj('ball', [3, 0, 0])], byId, 'ball');
  const p = landingPoint([0, 3, 0], [0, -1, 0], regions);
  assert.equal(p.on, 'box');
  assert.equal(p.position[1], box.placement.container.floorY);
});

test('cảnh bắt đầu: vật được đặt ra xa, không thoả giới từ nào, vật mốc giữ nguyên', () => {
  for (const relation of TWO) {
    const placed = placeRelation({ subject: 'ball', relation, object: 'table' }, keyMap('ball', 'table'));
    const scene = { objects: placed.objects, relations: [{ subject: 'ball', relation, object: 'table' }], camera: null };
    const start = challengeStart(scene, byId);
    assert.deepEqual(start.objects[0], placed.objects[0]);
    assert.deepEqual(describeRelations(start.objects, byId, { subject: 'ball', object: 'table' }).relations, []);
    assert.ok(start.camera.position.length === 3);
  }
});

test('nam châm: thả lệch dưới gầm ghế thì trượt vào giữa gầm, hết chạm, thành "under"', () => {
  const chair = obj('chair', [0, 0, 0]);
  const placed = placeRelation({ subject: 'cat', relation: 'under', object: 'chair' }, keyMap('cat', 'chair'));
  const cat = placed.objects[1];
  const w = byId.get('chair').bbox[0];
  const off = { ...cat, position: [w * 0.35, 0, 0.05] };
  const p = settle([chair, off], byId, 'cat', off.position);
  const r = describeRelations([chair, { ...cat, position: p }], byId, { subject: 'cat', object: 'chair' });
  assert.deepEqual(r.relations, ['under']);
  // Thả xa hẳn thì giữ nguyên chỗ thả
  assert.deepEqual(settle([chair, { ...cat, position: [3, 0, 3] }], byId, 'cat', [3, 0, 3]), [3, 0, 3]);
});
