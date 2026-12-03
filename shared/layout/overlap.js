// Kiểm tra chồng lấn giữa các vật trong cảnh (CV5.5, BR10), bằng hộp bao.
// Hộp bao của cái bàn bao cả khoảng trống dưới gầm, của cái hộp bao cả lòng hộp, nên vật nằm dưới gầm
// hoặc trong lòng vẫn "chạm" hộp bao. Vì vậy mỗi mô hình có các KHOẢNG TRỐNG (lấy từ vùng đặt vật, CV1.4):
// phần giao của hai hộp bao nằm gọn trong khoảng trống của một trong hai vật thì không tính là chồng lấn.
// Chi tiết: docs/10-thiet-ke-sap-xep-canh.md, mục 7.
import { worldBox, placementBox } from './frame.js';
import { TEXT_CARD_BBOX } from './place.js';

// Bỏ qua phần giao mỏng hơn 2 mm (hai vật chạm mặt nhau, sai số làm tròn)
export const OVERLAP_TOLERANCE = 0.002;

// Phần giao của hai hộp; null nếu không giao (hoặc chỉ chạm mặt, mỏng hơn tolerance)
export function intersectBoxes(a, b, tolerance = OVERLAP_TOLERANCE) {
  const min = [0, 1, 2].map((i) => Math.max(a.min[i], b.min[i]));
  const max = [0, 1, 2].map((i) => Math.min(a.max[i], b.max[i]));
  return max.every((v, i) => v - min[i] > tolerance) ? { min, max } : null;
}

const contains = (outer, inner, eps = 1e-6) =>
  [0, 1, 2].every((i) => inner.min[i] >= outer.min[i] - eps && inner.max[i] <= outer.max[i] + eps);

/**
 * Khoảng trống của một vật trong cảnh: lòng chứa, gầm, và phần không gian phía trên mặt đỡ
 * (mặt đỡ có thể thấp hơn đỉnh hộp bao, ví dụ nóc giá sách có gờ). Vật bị xoay thì bỏ qua (tính chặt hơn).
 */
export function freeSpaces(model, { position = [0, 0, 0], scale = 1, rotationY = 0 } = {}) {
  if (!model?.placement || rotationY % 360 !== 0) return [];
  const spaces = [];
  for (const role of ['container', 'under']) {
    const box = placementBox(model.placement, role, { position, scale });
    if (box) spaces.push(box);
  }
  const top = placementBox(model.placement, 'surface', { position, scale });
  if (top) spaces.push({ min: top.min, max: [top.max[0], Infinity, top.max[2]] });
  return spaces;
}

/**
 * Tìm các cặp vật chồng lấn trong cảnh.
 * objects: scene.objects ({ key, modelId, position, rotationY, scale }); models: Map id → mục thư viện.
 * Vật không có mô hình (modelId = null) là thẻ chữ thay thế, không có khoảng trống.
 * Trả về [{ a, b, size: [x, y, z] }] — size là kích thước phần giao (mét); mảng rỗng = không chồng lấn.
 */
export function findOverlaps(objects, models) {
  const items = objects.map((o) => {
    const model = o.modelId ? models.get(o.modelId) : null;
    const pose = { position: o.position, scale: o.scale, rotationY: o.rotationY };
    return { key: o.key, box: worldBox({ bbox: model?.bbox ?? TEXT_CARD_BBOX, ...pose }), spaces: freeSpaces(model, pose) };
  });
  const overlaps = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const inter = intersectBoxes(items[i].box, items[j].box);
      if (!inter) continue;
      if ([...items[i].spaces, ...items[j].spaces].some((space) => contains(space, inter))) continue;
      overlaps.push({ a: items[i].key, b: items[j].key, size: inter.max.map((v, k) => Math.round((v - inter.min[k]) * 1000) / 1000) });
    }
  }
  return overlaps;
}
