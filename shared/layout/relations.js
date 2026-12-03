// Hàm kiểm tra quan hệ không gian (CV5.6): cho vị trí các vật trong cảnh, xác định có thoả giới từ không.
// Dùng cho chấm tự động RQ2 và cho kéo vật (F37). Định nghĩa CHỈ dựa vào hộp bao và vùng đặt vật,
// viết độc lập với luật đặt vật (place.js), để chấm RQ2 không "tự chấm bài của mình" theo cùng một công thức.
// Hướng tính theo góc nhìn người xem: +Z là phía trước, +X là bên phải. Chi tiết: docs/10, mục 8.
import { worldBox, placementBox } from './frame.js';
import { TEXT_CARD_BBOX } from './place.js';
import { findOverlaps } from './overlap.js';

export const TOL = 0.02; // sai số cho phép khi so độ cao, mặt tiếp xúc (2 cm)
export const NEAR_MIN = 0.3; // hai vật "gần nhau" khi khoảng hở ≤ max(NEAR_MIN, NEAR_RATIO × chiều lớn nhất của vật lớn hơn)
export const NEAR_RATIO = 0.5;

const center = (b, i) => (b.min[i] + b.max[i]) / 2;
const overlapLen = (a, b, i) => Math.min(a.max[i], b.max[i]) - Math.max(a.min[i], b.min[i]);
const inside1D = (v, b, i) => v >= b.min[i] - 1e-6 && v <= b.max[i] + 1e-6;
const maxDim = (b) => Math.max(...b.max.map((v, i) => v - b.min[i]));
const near = (gap, a, b) => gap <= Math.max(NEAR_MIN, NEAR_RATIO * Math.max(maxDim(a), maxDim(b))) + 1e-6;

/**
 * Mỗi giới từ là danh sách điều kiện có tên (để biết sai ở đâu).
 * S: hộp bao vật được đặt, A: hộp bao vật mốc, anchor: { model, obj } của vật mốc.
 */
const RULES = {
  // Tâm đáy vật nằm trong đáy lòng chứa; đáy vật ở đáy lòng; ít nhất nửa chiều cao vật thấp hơn miệng
  in: (S, A, anchor) => {
    const c = placementBox(anchor.model?.placement, 'container', anchor.obj);
    if (!c) return { hasContainer: false };
    const below = Math.min(S.max[1], c.max[1]) - S.min[1];
    return {
      hasContainer: true,
      centerInside: inside1D(center(S, 0), c, 0) && inside1D(center(S, 2), c, 2),
      restsOnFloor: Math.abs(S.min[1] - c.min[1]) <= TOL,
      mostlyInside: below >= 0.5 * (S.max[1] - S.min[1]) - 1e-6,
    };
  },
  // Đáy vật nằm trên mặt đỡ (hoặc nóc hộp bao nếu chưa đo mặt đỡ); tâm vật nằm trong mặt đỡ
  on: (S, A, anchor) => {
    const top = placementBox(anchor.model?.placement, 'surface', anchor.obj) ?? { min: [A.min[0], A.max[1], A.min[2]], max: A.max };
    return {
      restsOnTop: Math.abs(S.min[1] - top.min[1]) <= TOL,
      centerInside: inside1D(center(S, 0), top, 0) && inside1D(center(S, 2), top, 2),
    };
  },
  // Đỉnh vật thấp hơn mặt dưới của vật mốc (đỉnh gầm); tâm vật nằm trong mặt bằng của vật mốc.
  // Vật mốc không có gầm thì chỉ có "under" khi chính nó được nâng khỏi sàn (ví dụ đang nằm trên bàn).
  under: (S, A, anchor) => {
    const u = placementBox(anchor.model?.placement, 'under', anchor.obj);
    const ceiling = u ? u.max[1] : A.min[1];
    return {
      belowAnchor: (u || A.min[1] > TOL) && S.max[1] <= ceiling + TOL,
      centerInside: inside1D(center(S, 0), A, 0) && inside1D(center(S, 2), A, 2),
    };
  },
  // Cả vật ở phía +Z so với mặt trước vật mốc; cùng dải ngang (giao theo X); gần; không lơ lửng trên vật mốc
  'in front of': (S, A) => ({
    inFront: S.min[2] >= A.max[2] - TOL,
    sameColumn: overlapLen(S, A, 0) > 0,
    near: near(S.min[2] - A.max[2], S, A),
    onGround: S.min[1] < A.max[1],
  }),
  behind: (S, A) => ({
    behind: S.max[2] <= A.min[2] + TOL,
    sameColumn: overlapLen(S, A, 0) > 0,
    near: near(A.min[2] - S.max[2], S, A),
    onGround: S.min[1] < A.max[1],
  }),
  // Bên trái hoặc bên phải (tách nhau theo X); cùng hàng (giao theo Z); gần; không lơ lửng trên vật mốc
  'next to': (S, A) => {
    const gap = Math.max(S.min[0] - A.max[0], A.min[0] - S.max[0]);
    return {
      beside: gap >= -TOL,
      sameRow: overlapLen(S, A, 2) > 0,
      near: near(gap, S, A),
      onGround: S.min[1] < A.max[1],
    };
  },
};

// between: hai vật mốc ở hai bên vật được đặt theo trục X, cả ba cùng hàng, vật được đặt gần cả hai
function betweenRule(S, A, B) {
  const [left, right] = center(A, 0) <= center(B, 0) ? [A, B] : [B, A];
  const gapL = S.min[0] - left.max[0];
  const gapR = right.min[0] - S.max[0];
  return {
    leftOfSubject: gapL >= -TOL,
    rightOfSubject: gapR >= -TOL,
    sameRow: overlapLen(S, A, 2) > 0 && overlapLen(S, B, 2) > 0,
    near: near(gapL, S, left) && near(gapR, S, right),
  };
}

/**
 * Kiểm tra một quan hệ trên cảnh.
 * relation: { subject, relation, object, object2? } (tên vật như trong dàn ý)
 * objects: scene.objects; models: Map id mô hình → mục thư viện
 * Trả về { ok, checks: { tên điều kiện: true/false }, overlaps } — ok khi mọi điều kiện đúng và không chồng lấn (BR10).
 */
export function checkRelation(relation, objects, models) {
  const pose = (key) => {
    const obj = objects.find((o) => o.key === key);
    if (!obj) throw new Error(`Cảnh không có vật "${key}"`);
    const model = obj.modelId ? models.get(obj.modelId) ?? null : null;
    return { obj, model, box: worldBox({ bbox: model?.bbox ?? TEXT_CARD_BBOX, position: obj.position, scale: obj.scale, rotationY: obj.rotationY }) };
  };
  const s = pose(relation.subject);
  const a = pose(relation.object);
  let checks;
  if (relation.relation === 'between') {
    checks = betweenRule(s.box, a.box, pose(relation.object2).box);
  } else if (RULES[relation.relation]) {
    checks = RULES[relation.relation](s.box, a.box, { model: a.model, obj: { position: a.obj.position, scale: a.obj.scale } });
  } else {
    throw new Error(`Giới từ không hỗ trợ: ${relation.relation}`);
  }
  const keys = [relation.subject, relation.object, relation.object2].filter(Boolean);
  const overlaps = findOverlaps(objects.filter((o) => keys.includes(o.key)), models);
  return { ok: Object.values(checks).every(Boolean) && overlaps.length === 0, checks, overlaps };
}
