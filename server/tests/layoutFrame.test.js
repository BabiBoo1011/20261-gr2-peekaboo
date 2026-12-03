// Kiểm thử quy ước hệ toạ độ và hộp bao của bộ sắp xếp cảnh (CV5.1). Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIRECTION, worldBox, placementBox, boxSize, gapBetween, GAP_MIN } from '../../shared/layout/frame.js';
import { listModels } from '../src/services/modelLibrary.js';

const models = new Map((await listModels()).map((m) => [m.id, m]));

test('hướng giới từ theo góc nhìn người xem: trước +Z, sau −Z, cạnh +X', () => {
  assert.deepEqual(DIRECTION['in front of'], [0, 0, 1]);
  assert.deepEqual(DIRECTION.behind, [0, 0, -1]);
  assert.deepEqual(DIRECTION['next to'], [1, 0, 0]);
});

test('hộp bao: gốc ở tâm đáy, có tỉ lệ và vị trí', () => {
  const box = worldBox({ bbox: [2, 1, 0.5], position: [1, 0.5, 0], scale: 2 });
  assert.deepEqual(box, { min: [-1, 0.5, -0.5], max: [3, 2.5, 0.5] });
  assert.deepEqual(boxSize(box), [4, 2, 1]);
});

test('hộp bao khi xoay 90 độ: đổi rộng và sâu', () => {
  assert.deepEqual(boxSize(worldBox({ bbox: [2, 1, 0.5], rotationY: 90 })), [0.5, 1, 2]);
  assert.deepEqual(boxSize(worldBox({ bbox: [2, 1, 0.5], rotationY: -180 })), [2, 1, 0.5]);
});

test('vùng đặt vật của cái bàn: mặt đỡ, gầm; không có lòng chứa', () => {
  const table = models.get('table');
  const top = placementBox(table.placement, 'surface');
  assert.equal(top.min[1], table.placement.surface.y);
  assert.equal(top.max[1], table.placement.surface.y);
  const under = placementBox(table.placement, 'under');
  assert.deepEqual([under.min[1], under.max[1]], [0, table.placement.under.height]);
  assert.deepEqual(boxSize(under).filter((_, i) => i !== 1), table.placement.under.size);
  assert.equal(placementBox(table.placement, 'container'), null);
});

test('vùng đặt vật nằm trong hộp bao của mô hình (91 mô hình)', () => {
  for (const m of models.values()) {
    const box = worldBox({ bbox: m.bbox });
    for (const role of ['surface', 'under', 'container']) {
      const p = placementBox(m.placement, role);
      if (!p) continue;
      for (let i = 0; i < 3; i++) {
        assert.ok(p.min[i] >= box.min[i] - 1e-3 && p.max[i] <= box.max[i] + 1e-3, `${m.id} ${role} trục ${i}`);
      }
    }
  }
});

test('khoảng hở theo vật nhỏ hơn, tối thiểu 5 cm', () => {
  assert.equal(gapBetween([0.1, 0.1, 0.1], [2, 2, 2]), GAP_MIN);
  assert.equal(gapBetween([1, 0.5, 0.5], [2, 2, 2]), 0.1);
});
