// Kiểm thử tự động cho từng giới từ (CV5.9): dựng trọn cảnh bằng layoutScene rồi kiểm tra
// (1) một ví dụ chuẩn với số đo tính tay từ catalog.json, (2) 10 cảnh của bộ RQ2,
// (3) cảnh bị dời vật thì phải bị chấm sai. Chạy: npm test (trong thư mục server)
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv';
import { listModels } from '../src/services/modelLibrary.js';
import { worldBox, GAP_MIN } from '../../shared/layout/frame.js';
import { inView } from '../../shared/layout/camera.js';
import { checkRelation } from '../../shared/layout/relations.js';
import { layoutScene } from '../../shared/layout/index.js';
import { PREPOSITIONS } from '../../shared/constants.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const validateScene = new Ajv({ allErrors: true }).compile(JSON.parse(fs.readFileSync(path.join(ROOT, 'shared/schemas/scene.schema.json'), 'utf8')));
const rq2 = JSON.parse(fs.readFileSync(path.join(ROOT, 'experiments/data/rq2-scenes.json'), 'utf8')).scenes;
const models = await listModels();
const byName = new Map(models.map((m) => [m.nameEn, m]));
const byId = new Map(models.map((m) => [m.id, m]));
const EPS = 1e-3;

const rel = (subject, relation, object, object2) => ({ subject, relation, object, ...(object2 && { object2 }) });
// Hộp bao của một vật trong cảnh, theo tên vật
function box(scene, key) {
  const o = scene.objects.find((x) => x.key === key);
  return worldBox({ bbox: byId.get(o.modelId).bbox, position: o.position, scale: o.scale });
}
const corners = (b) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1 ? b.max[0] : b.min[0], k & 2 ? b.max[1] : b.min[1], k & 4 ? b.max[2] : b.min[2]]);
const moved = (scene, key, delta) => scene.objects.map((o) => (o.key === key ? { ...o, position: o.position.map((v, i) => v + delta[i]) } : o));

// Ví dụ chuẩn của từng giới từ: điều kiện hình học viết tay, không dùng lại hàm kiểm tra quan hệ
const EXAMPLES = {
  in: [rel('book', 'in', 'bookcase'), (s) => {
    const c = byName.get('bookcase').placement.container;
    const b = box(s, 'book');
    assert.ok(Math.abs(b.min[1] - c.floorY) < EPS, 'đáy sách ở đáy ngăn giữa');
    assert.ok(b.max[1] <= c.rimY + EPS, 'sách thấp hơn trần ngăn');
  }],
  on: [rel('apple', 'on', 'table'), (s) => {
    assert.ok(Math.abs(box(s, 'apple').min[1] - byName.get('table').placement.surface.y) < EPS, 'đáy táo ở mặt bàn');
  }],
  under: [rel('cat', 'under', 'table'), (s) => {
    const b = box(s, 'cat');
    assert.equal(b.min[1], 0, 'mèo đứng trên sàn');
    assert.ok(b.max[1] < byName.get('table').placement.under.height, 'mèo thấp hơn gầm bàn');
  }],
  'in front of': [rel('dog', 'in front of', 'sofa'), (s) => {
    assert.ok(box(s, 'dog').min[2] - box(s, 'sofa').max[2] >= GAP_MIN - EPS, 'chó ở phía trước ghế sô-pha, có khoảng hở');
  }],
  behind: [rel('cat', 'behind', 'fridge'), (s) => {
    const [cat, fridge] = [box(s, 'cat'), box(s, 'fridge')];
    assert.ok(fridge.min[2] - cat.max[2] >= GAP_MIN - EPS, 'mèo ở phía sau tủ lạnh');
    assert.ok(cat.max[0] > fridge.max[0], 'mèo ló ra bên phải tủ lạnh');
  }],
  'next to': [rel('ball', 'next to', 'chair'), (s) => {
    assert.ok(box(s, 'ball').min[0] - box(s, 'chair').max[0] >= GAP_MIN - EPS, 'bóng bên phải ghế');
  }],
  between: [rel('ball', 'between', 'chair', 'box'), (s) => {
    const [chair, ball, b] = [box(s, 'chair'), box(s, 'ball'), box(s, 'box')];
    assert.ok(chair.max[0] < ball.min[0] && ball.max[0] < b.min[0], 'ghế – bóng – hộp từ trái sang phải');
  }],
};

// Dời vật được đặt thế nào để quan hệ chắc chắn sai
const BREAK = {
  in: [0, 1, 0], on: [0, 0.5, 0], under: [0, 1.5, 0],
  'in front of': [0, 0, -3], behind: [0, 0, 3], 'next to': [-3, 0, 2], between: [5, 0, 0],
};

for (const preposition of PREPOSITIONS) {
  describe(`giới từ "${preposition}"`, () => {
    test('ví dụ chuẩn: số đo đúng, cảnh đúng cấu trúc, tự kiểm tra đạt', () => {
      const [relation, assertGeometry] = EXAMPLES[preposition];
      const r = layoutScene(relation, byName);
      assert.ok(validateScene(r.scene), JSON.stringify(validateScene.errors));
      assert.equal(r.check.ok, true);
      assert.equal(r.status, 'ok');
      assertGeometry(r.scene);
    });

    test('10 cảnh của bộ RQ2: đúng quan hệ, không chồng lấn, thấy đủ mọi vật, đúng cấu trúc', () => {
      const scenes = rq2.filter((s) => s.relation.relation === preposition);
      assert.equal(scenes.length, 10);
      for (const s of scenes) {
        const r = layoutScene(s.relation, byName);
        assert.ok(validateScene(r.scene), `${s.id}: ${JSON.stringify(validateScene.errors)}`);
        assert.equal(r.check.ok, true, `${s.id} ${s.sentence}: ${JSON.stringify(r.check.checks)}`);
        assert.deepEqual(r.check.overlaps, [], s.id);
        assert.notEqual(r.status, 'fallback', s.id);
        const points = r.scene.objects.flatMap((o) => corners(box(r.scene, o.key)));
        assert.ok(inView(r.scene.camera, points), `${s.id}: camera không thấy đủ (BR11)`);
        // Vật dưới gầm giường (gầm 9 cm) là ngoại lệ đã biết của độ lộ (docs/10, mục 9)
        if (!(preposition === 'under' && /bed$/.test(s.relation.object))) assert.ok(r.visibility >= 0.5, `${s.id}: vật bị che`);
      }
    });

    test('dời vật được đặt thì bị chấm sai', () => {
      const [relation] = EXAMPLES[preposition];
      const { scene } = layoutScene(relation, byName);
      assert.equal(checkRelation(relation, moved(scene, relation.subject, BREAK[preposition]), byId).ok, false);
    });
  });
}
