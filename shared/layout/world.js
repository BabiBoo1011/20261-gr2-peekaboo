// "Cả bài trong một phòng": các slide của bài đứng cạnh nhau dọc tường sau của cùng một căn phòng (mỗi slide một góc),
// chuyển slide thì camera bay sang góc kế bên thay vì đổi sang một cảnh trống khác. Chỉ dời cả cụm vật của slide
// theo trục X; bố cục bên trong mỗi slide (shared/layout) giữ nguyên nên quan hệ không gian không đổi.
// Chi tiết: docs/10-thiet-ke-sap-xep-canh.md, mục 12.
import { worldBox } from './frame.js';
import { TEXT_CARD_BBOX } from './place.js';
import { frameScene } from './camera.js';

const round = (x) => Math.round(x * 1000) / 1000;
// Chỗ chừa mỗi bên của một góc, theo độ rộng cảnh: bên trái rộng hơn để có chỗ cho vật xuất phát của bài tập kéo thả
export const RESERVE_LEFT = 2.2;
export const RESERVE_RIGHT = 1.4;
export const MIN_RESERVE = 0.6;

function sceneSize(scene, models) {
  const boxes = scene.objects.map((o) => worldBox({
    bbox: (o.modelId && models.get(o.modelId)?.bbox) || TEXT_CARD_BBOX, position: o.position, scale: o.scale, rotationY: o.rotationY,
  }));
  const extent = Math.max(0.5, ...boxes.map((b) => Math.max(Math.abs(b.min[0]), Math.abs(b.max[0]), Math.abs(b.min[2]), Math.abs(b.max[2]))));
  const height = Math.max(0.3, ...boxes.map((b) => b.max[1]));
  return { extent, height, boxes };
}

/**
 * scenes: cảnh của các slide theo thứ tự (vật mốc ở gốc toạ độ); models: Map id → mục thư viện.
 * Trả về {
 *   offsets: [x] — dời cảnh slide i theo X một đoạn offsets[i],
 *   bounds:  { left, right, back, front, height, boards: [{ x, y, width }] } — cỡ phòng và chỗ treo bảng trên mỗi góc,
 *   overview: { position, target } — camera nhìn bao quát cả phòng (slide mở đầu, tổng kết)
 * }
 */
export function lessonWorld(scenes, models) {
  const sizes = scenes.map((s) => sceneSize(s, models));
  const offsets = [];
  let x = 0;
  sizes.forEach((s, i) => {
    if (i > 0) x += Math.max(MIN_RESERVE, sizes[i - 1].extent * RESERVE_RIGHT) + Math.max(MIN_RESERVE, s.extent * RESERVE_LEFT);
    offsets.push(round(x));
  });
  const maxExtent = Math.max(...sizes.map((s) => s.extent));
  const wallH = Math.max(1, ...sizes.map((s) => s.height * 1.5), maxExtent * 1.4);
  const first = sizes[0], last = sizes[sizes.length - 1];
  const bounds = {
    left: round(-Math.max(MIN_RESERVE, first.extent * RESERVE_LEFT) - 0.2),
    right: round(offsets[offsets.length - 1] + Math.max(MIN_RESERVE, last.extent * RESERVE_RIGHT) + 0.4),
    back: round(-Math.max(maxExtent * 1.6, 0.8)),
    front: round(Math.max(maxExtent * 3.5, 2)),
    height: round(wallH),
    boards: offsets.map((ox, i) => {
      const width = round(Math.min(wallH * 0.45, sizes[i].extent * 1.6 + 0.3))
      return { x: ox, y: round(Math.max(sizes[i].height + width * 0.3 + 0.1, wallH * 0.7)), width };
    }),
  };
  const all = sizes.flatMap((s, i) => s.boxes.map((b) => ({ min: [b.min[0] + offsets[i], b.min[1], b.min[2]], max: [b.max[0] + offsets[i], b.max[1], b.max[2]] })));
  const overview = frameScene(all, { elevation: 35, azimuth: 15 });
  return { offsets, bounds, overview };
}

// Dời cảnh của một slide sang chỗ của nó trong phòng: vị trí các vật và camera cộng thêm offset theo X
export const shiftScene = (scene, dx) => ({
  ...scene,
  objects: scene.objects.map((o) => ({ ...o, position: [round(o.position[0] + dx), o.position[1], o.position[2]] })),
  camera: scene.camera && {
    position: [round(scene.camera.position[0] + dx), scene.camera.position[1], scene.camera.position[2]],
    target: [round(scene.camera.target[0] + dx), scene.camera.target[1], scene.camera.target[2]],
  },
});

// Camera của một góc trong phòng chung: giữ góc lệch do bộ sắp xếp chọn, nhưng không đứng gần quá MIN_ROOM_DISTANCE
// và không nhìn dốc quá MAX_ROOM_ELEVATION độ, để cảnh nhỏ (quả bóng trong hộp) vẫn thấy tường, đồ vật xung quanh —
// biết mình đang ở đâu trong phòng. Học sinh vẫn tự xoay, phóng to được.
export const MIN_ROOM_DISTANCE = 2.4;
export const MAX_ROOM_ELEVATION = 36;
export function roomCamera(camera, { minDistance = MIN_ROOM_DISTANCE, maxElevation = MAX_ROOM_ELEVATION } = {}) {
  const [dx, dy, dz] = camera.position.map((v, i) => v - camera.target[i]);
  const flat = Math.hypot(dx, dz);
  const len = Math.max(Math.hypot(dx, dy, dz), minDistance);
  const elevation = Math.min(Math.atan2(dy, flat), (maxElevation * Math.PI) / 180);
  const azimuth = Math.atan2(dx, dz);
  const dir = [Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation), Math.cos(elevation) * Math.cos(azimuth)];
  return { position: camera.target.map((v, i) => round(v + dir[i] * len)), target: camera.target };
}
