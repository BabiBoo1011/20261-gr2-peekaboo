// Bài tập "đặt vật đúng chỗ" khi trình chiếu (F37): học sinh kéo vật được đặt, hệ thống tự nhận ra vật đang ở
// quan hệ nào với vật mốc rồi chấm đúng/sai. Nhận ra quan hệ = chạy hàm kiểm tra quan hệ (relations.js) với cả
// 7 giới từ; KHÔNG dùng luật đặt vật (place.js), nên vị trí học sinh kéo tới được chấm độc lập như RQ2.
// Chi tiết: docs/10-thiet-ke-sap-xep-canh.md, mục 11.
import { PREPOSITIONS } from '../constants.js';
import { worldBox, placementBox, CAMERA_ELEVATION_DEG, CAMERA_AZIMUTH_DEG } from './frame.js';
import { TEXT_CARD_BBOX } from './place.js';
import { checkRelation, NEAR_MIN, NEAR_RATIO } from './relations.js';
import { frameScene } from './camera.js';
import { findOverlaps } from './overlap.js';

const round = (x) => Math.round(x * 1000) / 1000;
const bboxOf = (models, o) => (o.modelId && models.get(o.modelId)?.bbox) || TEXT_CARD_BBOX;
const boxOf = (models, o) => worldBox({ bbox: bboxOf(models, o), position: o.position, scale: o.scale, rotationY: o.rotationY });

/**
 * Các giới từ đang đúng giữa vật được đặt (subject) và vật mốc (object, object2 nếu có).
 * Trả về { relations: [giới từ], overlaps } — relations rỗng khi vật ở xa hoặc chồng lấn lên vật khác.
 * "between" chỉ xét khi có object2.
 */
export function describeRelations(objects, models, { subject, object, object2 = null }) {
  const relations = [];
  for (const relation of PREPOSITIONS) {
    if (relation === 'between' && !object2) continue;
    const r = relation === 'between' ? { subject, relation, object, object2 } : { subject, relation, object };
    if (checkRelation(r, objects, models).ok) relations.push(relation);
  }
  const keys = [subject, object, object2].filter(Boolean);
  return { relations, overlaps: findOverlaps(objects.filter((o) => keys.includes(o.key)), models) };
}

/**
 * Các mặt có thể thả vật lên khi kéo (ngoài mặt sàn y = 0), của mọi vật trừ vật đang kéo:
 *   container  lòng chứa: tia chiếu được dò ở miệng (lòng hở) hoặc ở đáy (ngăn có trần như giá sách), vật rơi xuống đáy lòng
 *   surface    mặt đỡ; vật chưa đo mặt đỡ và không có lòng chứa thì dùng nóc hộp bao (như rules "on")
 * Trả về [{ key, kind, detectY, landY, min: [x, z], max: [x, z] }] xếp từ cao xuống thấp.
 */
export function landingRegions(objects, models, subjectKey) {
  const regions = [];
  for (const o of objects) {
    if (o.key === subjectKey) continue;
    const model = o.modelId ? models.get(o.modelId) : null;
    const pose = { position: o.position, scale: o.scale };
    const add = (kind, box, detectY, landY) => regions.push({
      key: o.key, kind, detectY: round(detectY), landY: round(landY), min: [box.min[0], box.min[2]], max: [box.max[0], box.max[2]],
    });
    const c = placementBox(model?.placement, 'container', pose);
    const box = boxOf(models, o);
    if (c) {
      const enclosed = model.placement.container.rimY < model.bbox[1] - 0.01;
      add('container', c, enclosed ? c.min[1] : c.max[1], c.min[1]);
    }
    const s = placementBox(model?.placement, 'surface', pose);
    if (s) add('surface', s, s.min[1], s.min[1]);
    else if (!c) add('surface', { min: box.min, max: [box.max[0], box.max[1], box.max[2]] }, box.max[1], box.max[1]);
  }
  return regions.sort((a, b) => b.detectY - a.detectY);
}

/**
 * Chỗ vật rơi xuống khi thả theo tia chiếu từ camera (origin, dir). Dò các mặt từ cao xuống thấp: tia cắt mặt phẳng
 * ngang của mặt nào tại điểm nằm trong mặt đó thì vật đứng ở mặt đó; không thì vật đứng trên sàn.
 * Trả về { position: [x, y, z], on: key | null } hoặc null nếu tia không chạm sàn (nhìn lên trời).
 */
export function landingPoint(origin, dir, regions) {
  const at = (y) => {
    if (Math.abs(dir[1]) < 1e-9) return null;
    const t = (y - origin[1]) / dir[1];
    return t > 0 ? [origin[0] + t * dir[0], y, origin[2] + t * dir[2]] : null;
  };
  for (const r of regions) {
    const p = at(r.detectY);
    if (p && p[0] >= r.min[0] && p[0] <= r.max[0] && p[2] >= r.min[1] && p[2] <= r.max[1]) {
      return { position: [round(p[0]), r.landY, round(p[2])], on: r.key };
    }
  }
  const p = at(0);
  return p ? { position: [round(p[0]), 0, round(p[2])], on: null } : null;
}

/**
 * Cảnh bắt đầu của bài tập: vật được đặt dời ra phía trước bên trái, đủ xa để không thoả giới từ nào;
 * camera lùi ra để thấy cả chỗ xuất phát. Trả về scene mới (giữ nguyên relations).
 */
export function challengeStart(scene, models) {
  const subject = scene.relations[0].subject;
  const others = scene.objects.filter((o) => o.key !== subject);
  const boxes = others.map((o) => boxOf(models, o));
  const s = scene.objects.find((o) => o.key === subject);
  const [sw, , sd] = bboxOf(models, s).map((v) => v * s.scale);
  const minX = Math.min(...boxes.map((b) => b.min[0]));
  const maxZ = Math.max(...boxes.map((b) => b.max[2]));
  const big = Math.max(...boxes.flatMap((b) => b.max.map((v, i) => v - b.min[i])), sw, sd);
  const far = 1.3 * Math.max(NEAR_MIN, NEAR_RATIO * big);
  const moved = { ...s, position: [round(minX - far - sw / 2), 0, round(maxZ + sd / 2 + far * 0.5)] };
  const objects = scene.objects.map((o) => (o.key === subject ? moved : o));
  const camera = frameScene(objects.map((o) => boxOf(models, o)), { elevation: CAMERA_ELEVATION_DEG + 5, azimuth: CAMERA_AZIMUTH_DEG });
  return { ...scene, objects, camera: { position: camera.position, target: camera.target } };
}

/**
 * "Nam châm" khi thả vật (trẻ khó thả chính xác): vật thả xuống mà chạm vào vật khác thì thử trượt dần về tâm của
 * vùng gần nhất cùng độ cao — gầm (khi vật đứng trên sàn), lòng chứa, mặt đỡ — tối đa maxShift (mặc định bằng
 * chiều rộng của vật). Hết chạm thì dừng ở đó; không được thì giữ nguyên chỗ thả để học sinh thấy và kéo lại.
 * Trả về vị trí [x, y, z] (có thể là vị trí cũ).
 */
export function settle(objects, models, key, position, { maxShift = null } = {}) {
  const at = (p) => objects.map((o) => (o.key === key ? { ...o, position: p } : o));
  if (!findOverlaps(at(position), models).length) return position;
  const s = objects.find((o) => o.key === key);
  const limit = maxShift ?? Math.max(...bboxOf(models, s).map((v) => v * s.scale));
  const centers = [];
  for (const o of objects) {
    if (o.key === key) continue;
    const model = o.modelId ? models.get(o.modelId) : null;
    for (const role of ['under', 'container', 'surface']) {
      const b = placementBox(model?.placement, role, { position: o.position, scale: o.scale });
      if (!b || Math.abs(b.min[1] - position[1]) > 0.02) continue;
      centers.push([(b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2]);
    }
  }
  centers.sort((a, b) => Math.hypot(a[0] - position[0], a[2] - position[2]) - Math.hypot(b[0] - position[0], b[2] - position[2]));
  for (const c of centers) {
    const dist = Math.hypot(c[0] - position[0], c[2] - position[2]);
    if (dist > limit) continue;
    for (let k = 1; k <= 10; k++) {
      const t = k / 10;
      const p = [round(position[0] + (c[0] - position[0]) * t), c[1], round(position[2] + (c[2] - position[2]) * t)];
      if (!findOverlaps(at(p), models).length) return p;
    }
  }
  return position;
}
