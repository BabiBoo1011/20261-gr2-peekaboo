// Tự chọn góc camera (CV5.7, BR11): thấy được toàn bộ các vật, và thấy rõ quan hệ (vật được đặt ít bị che).
// Chi tiết: docs/10-thiet-ke-sap-xep-canh.md, mục 9.
import { worldBox, CAMERA_ELEVATION_DEG, CAMERA_AZIMUTH_DEG } from './frame.js';
import { TEXT_CARD_BBOX } from './place.js';
import { freeSpaces } from './overlap.js';

export const CAMERA_FOV_DEG = 45; // góc nhìn dọc; client phải dùng cùng giá trị
export const CAMERA_ASPECT = 16 / 9; // khung slide
export const FIT_PADDING = 1.15; // chừa 15% quanh cảnh

// Góc nhìn mặc định theo giới từ: nhìn thấp hơn để thấy dưới gầm, cao hơn để thấy vào trong lòng chứa
export const ELEVATION_BY_RELATION = { under: 15, in: 45 };

// Các góc thử khi góc mặc định làm vật được đặt bị che (độ cao, góc lệch sang +X)
const CANDIDATES = [
  [null, CAMERA_AZIMUTH_DEG], [null, -CAMERA_AZIMUTH_DEG], [null, 0], [null, 45], [null, -45],
  [30, CAMERA_AZIMUTH_DEG], [15, CAMERA_AZIMUTH_DEG], [45, CAMERA_AZIMUTH_DEG], [60, CAMERA_AZIMUTH_DEG], [60, 0],
  [5, CAMERA_AZIMUTH_DEG], [5, 0], // gần sát sàn: nhìn vào gầm thấp (gầm giường)
];

const rad = (d) => (d * Math.PI) / 180;
const round = (x) => Math.round(x * 1000) / 1000;
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const corners = (b) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1 ? b.max[0] : b.min[0], k & 2 ? b.max[1] : b.min[1], k & 4 ? b.max[2] : b.min[2]]);

// Khoảng trống dùng khi tính bị che. Khác với kiểm tra chồng lấn ở một điểm: vùng gầm đo ở CV1.4 chỉ lấy phần giữa
// (tránh chân bàn), nhưng chân bàn, chân ghế rất mảnh nên khi nhìn thì cả khoảng dưới mặt bàn coi như trống.
function sceneItems(objects, models) {
  return objects.map((o) => {
    const model = o.modelId ? models.get(o.modelId) ?? null : null;
    const pose = { position: o.position, scale: o.scale, rotationY: o.rotationY };
    const box = worldBox({ bbox: model?.bbox ?? TEXT_CARD_BBOX, ...pose });
    const spaces = freeSpaces(model, pose);
    if (model?.placement?.under && spaces.length) {
      spaces.push({ min: box.min, max: [box.max[0], box.min[1] + model.placement.under.height * o.scale, box.max[2]] });
    }
    // Ngăn có trần (giá sách) để mở phía trước: lòng ngăn kéo dài tới mặt trước của hộp bao
    const c = model?.placement?.container;
    if (c && c.rimY < model.bbox[1] - 0.01 && spaces.length) {
      const inner = spaces[0];
      spaces.push({ min: inner.min, max: [inner.max[0], inner.max[1], box.max[2]] });
    }
    // Phía trên mặt đỡ để trống tới mặt trước (mặt ghế: lưng ghế ở phía sau, phía trước mở)
    const top = spaces.find((s) => s.max[1] === Infinity);
    if (top) spaces.push({ min: top.min, max: [top.max[0], Infinity, box.max[2]] });
    return { key: o.key, box, spaces };
  });
}

/**
 * Đặt camera nhìn vào tâm cảnh từ góc (độ cao, góc lệch), đủ xa để hình cầu bao cảnh nằm trọn trong khung hình.
 * Trả về { position, target }
 */
export function frameScene(boxes, { elevation = CAMERA_ELEVATION_DEG, azimuth = CAMERA_AZIMUTH_DEG, fov = CAMERA_FOV_DEG, aspect = CAMERA_ASPECT } = {}) {
  const min = [0, 1, 2].map((i) => Math.min(...boxes.map((b) => b.min[i])));
  const max = [0, 1, 2].map((i) => Math.max(...boxes.map((b) => b.max[i])));
  const target = min.map((v, i) => (v + max[i]) / 2);
  const radius = Math.hypot(...max.map((v, i) => (v - min[i]) / 2));
  const vHalf = rad(fov) / 2;
  const hHalf = Math.atan(Math.tan(vHalf) * aspect);
  const distance = (radius * FIT_PADDING) / Math.sin(Math.min(vHalf, hHalf));
  const [el, az] = [rad(elevation), rad(azimuth)];
  const dir = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
  return { position: target.map((v, i) => round(v + distance * dir[i])), target: target.map(round) };
}

/**
 * Điểm có nằm trong khung hình của camera không (BR11). Trả về true nếu mọi điểm đều thấy được.
 */
export function inView(camera, points, { fov = CAMERA_FOV_DEG, aspect = CAMERA_ASPECT } = {}) {
  const forward = norm(sub(camera.target, camera.position));
  const right = norm(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const tv = Math.tan(rad(fov) / 2), th = tv * aspect;
  return points.every((p) => {
    const d = sub(p, camera.position);
    const z = dot(d, forward);
    return z > 0 && Math.abs(dot(d, right) / z) <= th + 1e-6 && Math.abs(dot(d, up) / z) <= tv + 1e-6;
  });
}

// Đoạn thẳng từ camera tới điểm có bị vật khác che không: điểm trên đoạn nằm trong hộp bao của vật khác
// mà không nằm trong khoảng trống của vật đó (dưới gầm, trong lòng, trên mặt đỡ) thì bị che
function blocked(from, to, others, steps = 60) {
  for (let k = 1; k < steps; k++) {
    const t = k / steps;
    const p = from.map((v, i) => v + (to[i] - v) * t);
    for (const o of others) {
      const inBox = [0, 1, 2].every((i) => p[i] > o.box.min[i] + 1e-6 && p[i] < o.box.max[i] - 1e-6);
      if (inBox && !o.spaces.some((s) => [0, 1, 2].every((i) => p[i] >= s.min[i] && p[i] <= s.max[i]))) return true;
    }
  }
  return false;
}

/**
 * Độ lộ của một vật nhìn từ camera: tỉ lệ trong 9 điểm mẫu (tâm và 8 góc thu vào 80% về tâm) không bị vật khác che.
 */
export function visibility(camera, items, key) {
  const self = items.find((x) => x.key === key);
  const others = items.filter((x) => x.key !== key);
  const c = self.box.min.map((v, i) => (v + self.box.max[i]) / 2);
  const samples = [c, ...corners(self.box).map((p) => p.map((v, i) => c[i] + (v - c[i]) * 0.8))];
  return samples.filter((p) => !blocked(camera.position, p, others)).length / samples.length;
}

/**
 * Chọn camera cho cảnh (CV5.7): thử góc mặc định theo giới từ trước, rồi các góc khác;
 * lấy góc làm vật được đặt lộ nhiều nhất (bằng nhau thì giữ góc thử trước). Mọi góc thử đều thấy đủ mọi vật (BR11).
 * Trả về { position, target, elevation, azimuth, visibility }
 */
export function chooseCamera(objects, models, { relation = null, subject = null, fov = CAMERA_FOV_DEG, aspect = CAMERA_ASPECT } = {}) {
  const items = sceneItems(objects, models);
  const boxes = items.map((x) => x.box);
  const baseElevation = ELEVATION_BY_RELATION[relation] ?? CAMERA_ELEVATION_DEG;
  let best = null;
  for (const [el, az] of CANDIDATES) {
    const elevation = el ?? baseElevation;
    const camera = frameScene(boxes, { elevation, azimuth: az, fov, aspect });
    const vis = subject ? visibility(camera, items, subject) : 1;
    if (!best || vis > best.visibility + 1e-9) best = { ...camera, elevation, azimuth: az, visibility: round(vis) };
    if (vis === 1) break;
  }
  return best;
}
