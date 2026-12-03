// Quy ước chung của bộ sắp xếp cảnh 3D (CV5.1). Chi tiết: docs/10-thiet-ke-sap-xep-canh.md
// Dùng chung cho server (sinh bài, chấm RQ2) và client (đổi giới từ F35, kéo vật F37).
// Đơn vị mét, +Y hướng lên, mặt trước mô hình nhìn về +Z, gốc toạ độ của mô hình ở tâm đáy.

export const UP = [0, 1, 0];
export const FRONT = [0, 0, 1]; // phía người xem
export const RIGHT = [1, 0, 0]; // bên phải người xem

// Hướng của giới từ chỉ phương, tính theo góc nhìn người xem (vật mốc luôn có rotationY = 0)
export const DIRECTION = {
  'in front of': FRONT,
  behind: [0, 0, -1],
  'next to': RIGHT,
};

// Hằng số kích thước, khoảng hở, camera (docs/10, mục 3)
export const GAP_MIN = 0.05;
export const GAP_RATIO = 0.1;
export const MIN_VISIBLE_RATIO = 0.25;
export const MAX_GROW = 3; // phóng to vật nhỏ tối đa 3 lần (bút chì cạnh hươu cao cổ không thành cây bút dài 1 m)
export const MAX_SHRINK = 4;
export const BEHIND_PEEK = 0.4;
export const FIT_MARGIN = 0.9;
export const CAMERA_ELEVATION_DEG = 30;
export const CAMERA_AZIMUTH_DEG = 25;

const round = (x) => Math.round(x * 1e6) / 1e6;

/**
 * Hộp bao thẳng trục của một vật trong cảnh.
 * bbox: [rộng, cao, sâu] (kích thước thật), position: tâm đáy [x, y, z], scale, rotationY (độ).
 * Xoay khác 0 thì lấy hộp thẳng trục bao quanh hộp đã xoay.
 * Trả về { min: [x, y, z], max: [x, y, z] }
 */
export function worldBox({ bbox, position = [0, 0, 0], scale = 1, rotationY = 0 }) {
  const [w, h, d] = bbox.map((v) => v * scale);
  const a = (rotationY * Math.PI) / 180;
  const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hx = (w * c + d * s) / 2;
  const hz = (w * s + d * c) / 2;
  const [x, y, z] = position;
  return { min: [round(x - hx), round(y), round(z - hz)], max: [round(x + hx), round(y + h), round(z + hz)] };
}

/**
 * Vùng đặt vật của vật mốc trong cảnh (vật mốc rotationY = 0), dạng hộp { min, max }:
 *   surface   mặt đỡ (hộp mỏng ở độ cao surface.y, cao 0), cho "on"
 *   under     khoảng trống dưới gầm, từ sàn tới under.height, cho "under"
 *   container lòng chứa, từ floorY tới rimY, cho "in"
 * Trả về null nếu vật mốc không có vùng đó.
 */
export function placementBox(placement, role, { position = [0, 0, 0], scale = 1 } = {}) {
  const p = placement?.[role];
  if (!p) return null;
  const [x, y, z] = position;
  const [w, d] = p.size.map((v) => v * scale);
  const [y0, y1] = {
    surface: () => [p.y, p.y],
    under: () => [0, p.height],
    container: () => [p.floorY, p.rimY],
  }[role]().map((v) => v * scale);
  return { min: [round(x - w / 2), round(y + y0), round(z - d / 2)], max: [round(x + w / 2), round(y + y1), round(z + d / 2)] };
}

// Kích thước của hộp [rộng, cao, sâu]
export const boxSize = (box) => box.max.map((v, i) => round(v - box.min[i]));

// Khoảng hở giữa hai vật đặt cạnh nhau (docs/10, mục 3): theo vật nhỏ hơn
export function gapBetween(bboxA, bboxB) {
  const smaller = Math.min(Math.max(...bboxA), Math.max(...bboxB));
  return Math.max(GAP_MIN, GAP_RATIO * smaller);
}
