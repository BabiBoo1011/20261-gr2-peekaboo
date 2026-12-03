// Luật đặt vật cho 6 giới từ hai vật (CV5.2): in, on, under, in front of, behind, next to.
// Vật mốc đứng ở gốc toạ độ, giữ kích thước thật; chỉ vật được đặt được dời và đổi tỉ lệ.
// Chi tiết: docs/10-thiet-ke-sap-xep-canh.md, mục 4.
import { DIRECTION, MIN_VISIBLE_RATIO, MAX_GROW, MAX_SHRINK, BEHIND_PEEK, FIT_MARGIN, gapBetween } from './frame.js';

// Kích thước của thẻ chữ thay thế khi vật không có mô hình (BR09)
export const TEXT_CARD_BBOX = [0.4, 0.3, 0.05];

// Giới từ cần vùng đặt vật nào của vật mốc
export const ROLE_OF = { in: 'container', on: 'surface', under: 'under' };

const round = (x) => Math.round(x * 1000) / 1000;
const bboxOf = (model) => model?.bbox ?? TEXT_CARD_BBOX;

/**
 * Tỉ lệ lớn nhất để vật được đặt vừa vùng đặt vật của vật mốc (Infinity nếu không bị giới hạn).
 * - in:    vừa đáy lòng chứa; ngăn có trần (miệng thấp hơn đỉnh vật mốc, như giá sách) thì phải vừa cả chiều cao,
 *          lòng hở phía trên (hộp, bát, cặp) thì chỉ cần ít nhất nửa vật nằm trong lòng.
 * - on:    vừa mặt đỡ (chiều cao không giới hạn).
 * - under: vừa gầm cả mặt bằng lẫn chiều cao.
 */
export function fitScale(relation, subjectBbox, anchor) {
  const role = ROLE_OF[relation];
  if (!role) return Infinity;
  const region = anchor?.placement?.[role];
  if (!region) return null; // vật mốc không có vùng đặt vật cần thiết (xử lý ở CV5.4)
  const [w, h, d] = subjectBbox;
  const limits = [(FIT_MARGIN * region.size[0]) / w, (FIT_MARGIN * region.size[1]) / d];
  if (relation === 'under') limits.push((FIT_MARGIN * region.height) / h);
  if (relation === 'in') {
    const depth = region.rimY - region.floorY;
    const enclosed = region.rimY < bboxOf(anchor)[1] - 0.01;
    limits.push(enclosed ? (FIT_MARGIN * depth) / h : (2 * depth) / h);
  }
  return Math.min(...limits);
}

/**
 * Tỉ lệ của vật được đặt (docs/10, mục 3):
 * 1. kích thước thật; 2. quá nhỏ so với vật mốc thì phóng to tới MIN_VISIBLE_RATIO (không quá MAX_GROW lần);
 * 3. không vừa vùng đặt thì thu nhỏ cho vừa; 4. thu nhỏ quá MAX_SHRINK lần thì báo cảnh không hợp lý.
 * Trả về { scale, warnings }
 */
export function subjectScale(relation, subject, anchor, names = {}) {
  const sb = bboxOf(subject);
  const ab = bboxOf(anchor);
  const warnings = [];
  let scale = 1;
  const minSize = MIN_VISIBLE_RATIO * Math.max(...ab);
  if (Math.max(...sb) < minSize) scale = Math.min(minSize / Math.max(...sb), MAX_GROW);
  const fit = fitScale(relation, sb, anchor);
  if (fit !== null && scale > fit) scale = fit;
  const s = names.subject ?? 'vật', o = names.object ?? 'vật mốc';
  if (scale < 1) warnings.push(`Đã thu nhỏ "${s}" còn ${Math.round(scale * 100)}% để vừa "${relation}" "${o}".`);
  if (scale < 1 / MAX_SHRINK) {
    warnings.push(`Cảnh không hợp lý: "${s}" quá to so với "${o}"; nên đổi vật khác.`);
  }
  // Làm tròn XUỐNG để không vượt giới hạn vừa chỗ đặt vì làm tròn
  return { scale: Math.floor(scale * 1000) / 1000, warnings };
}

/**
 * Vị trí (tâm đáy) của vật được đặt, khi vật mốc ở gốc toạ độ với tỉ lệ 1.
 * subjectBbox đã nhân tỉ lệ.
 */
export function subjectPosition(relation, subjectBbox, anchor) {
  const [sw, sh, sd] = subjectBbox;
  const [aw, ah, ad] = bboxOf(anchor);
  const gap = gapBetween(bboxOf(anchor), subjectBbox);
  switch (relation) {
    case 'in':
      return [0, anchor.placement.container.floorY, 0];
    case 'on':
      return [0, anchor.placement.surface.y, 0];
    case 'under':
      return [0, 0, 0];
    case 'in front of':
      return [0, 0, ad / 2 + gap + sd / 2];
    case 'behind': {
      // Thấp hơn vật mốc thì dời sang +X để BEHIND_PEEK chiều rộng của vật ló ra khỏi cạnh phải vật mốc
      const x = sh <= ah ? aw / 2 + sw * (BEHIND_PEEK - 0.5) : 0;
      return [Math.max(x, 0), 0, -(ad / 2 + gap + sd / 2)];
    }
    case 'next to':
      return [aw / 2 + gap + sw / 2, 0, 0];
    default:
      throw new Error(`Giới từ chưa có luật đặt vật: ${relation}`);
  }
}

// Tên tiếng Việt của vùng đặt vật, dùng trong cảnh báo cho giáo viên
const ROLE_VI = { container: 'lòng chứa', surface: 'mặt đỡ', under: 'khoảng trống dưới gầm' };

/**
 * Trạng thái của cảnh (CV5.4), dùng cho giao diện và cho thống kê RQ2:
 *   ok            đặt đúng quan hệ, giữ hoặc phóng to kích thước
 *   shrunk        đặt đúng quan hệ nhưng phải thu nhỏ vật được đặt
 *   unreasonable  đặt đúng quan hệ nhưng phải thu nhỏ quá MAX_SHRINK lần (quyết định 3)
 *   fallback      vật mốc không có vùng đặt vật cần thiết: không đặt được đúng quan hệ, tạm đặt bên cạnh
 */
const statusOf = (scale) => (scale < 1 / MAX_SHRINK ? 'unreasonable' : scale < 1 ? 'shrunk' : 'ok');

/**
 * Vật mốc không có vùng đặt vật cần thiết (CV5.4):
 * - "on": dùng nóc hộp bao làm mặt đỡ (con mèo trên cái hộp, quả táo trên quyển sách) — vẫn đúng quan hệ;
 * - "in", "under": không có lòng chứa hoặc gầm thì không thể đặt đúng → trả về null, nơi gọi tạm đặt bên cạnh.
 */
function effectiveAnchor(relation, anchor) {
  const role = ROLE_OF[relation];
  if (!role || anchor?.placement?.[role]) return anchor;
  if (relation !== 'on') return null;
  const [w, h, d] = bboxOf(anchor);
  return { ...anchor, bbox: [w, h, d], placement: { ...anchor?.placement, surface: { y: h, size: [w, d] } } };
}

/**
 * Sắp xếp cảnh hai vật.
 * relation: một trong 6 giới từ hai vật; subject, object: { key, model } — model là mục thư viện
 * ({ id, bbox, placement }) hoặc null khi không có mô hình (thẻ chữ thay thế).
 * Trả về { objects: [vật mốc, vật được đặt] theo cấu trúc scene.objects, warnings, status, placedAs }
 * (placedAs: giới từ thực sự dùng để đặt; khác relation khi status = "fallback").
 */
export function placeTwo({ relation, subject, object }) {
  if (!(relation in ROLE_OF) && !(relation in DIRECTION)) throw new Error(`Giới từ chưa có luật đặt vật: ${relation}`);
  const names = { subject: subject.key, object: object.key };
  let anchor = effectiveAnchor(relation, object.model);
  let placedAs = relation;
  const notes = [];
  if (anchor !== object.model && anchor) {
    notes.push(`"${object.key}" chưa có số đo mặt đỡ; đã đặt "${subject.key}" lên nóc "${object.key}".`);
  }
  if (!anchor) {
    placedAs = 'next to';
    anchor = object.model;
    notes.push(`Không đặt được "${subject.key}" ${relation} "${object.key}" vì "${object.key}" không có ${ROLE_VI[ROLE_OF[relation]]}; tạm đặt bên cạnh. Nên đổi vật hoặc giới từ.`);
  }
  const { scale, warnings } = subjectScale(placedAs, subject.model, anchor, names);
  const scaled = bboxOf(subject.model).map((v) => v * scale);
  const position = subjectPosition(placedAs, scaled, anchor).map(round);
  return {
    objects: [
      { key: object.key, modelId: object.model?.id ?? null, position: [0, 0, 0], rotationY: 0, scale: 1 },
      { key: subject.key, modelId: subject.model?.id ?? null, position, rotationY: 0, scale },
    ],
    warnings: [...notes, ...warnings],
    status: placedAs === relation ? statusOf(scale) : 'fallback',
    placedAs,
  };
}

/**
 * Sắp xếp cảnh ba vật cho "between" (CV5.3): ba vật xếp thành hàng ngang theo trục X, nhìn từ phía người xem.
 * Vật được đặt ở giữa, tại gốc toạ độ; vật mốc thứ nhất (object) bên trái, vật mốc thứ hai (object2) bên phải,
 * mỗi bên cách vật được đặt một khoảng hở. Vật mốc giữ kích thước thật; vật được đặt quá nhỏ so với
 * vật mốc lớn hơn thì phóng to như các giới từ khác (không có vùng đặt vật nên không bị thu nhỏ).
 * Trả về { objects: [vật trái, vật được đặt, vật phải], warnings }
 */
export function placeBetween({ subject, object, object2 }) {
  const ob = bboxOf(object.model), o2b = bboxOf(object2.model);
  const bigger = Math.max(...ob) >= Math.max(...o2b) ? object.model : object2.model;
  const { scale, warnings } = subjectScale('between', subject.model, bigger, { subject: subject.key });
  const scaled = bboxOf(subject.model).map((v) => v * scale);
  const sw = scaled[0];
  const left = -(sw / 2 + gapBetween(ob, scaled) + ob[0] / 2);
  const right = sw / 2 + gapBetween(o2b, scaled) + o2b[0] / 2;
  return {
    objects: [
      { key: object.key, modelId: object.model?.id ?? null, position: [round(left), 0, 0], rotationY: 0, scale: 1 },
      { key: subject.key, modelId: subject.model?.id ?? null, position: [0, 0, 0], rotationY: 0, scale },
      { key: object2.key, modelId: object2.model?.id ?? null, position: [round(right), 0, 0], rotationY: 0, scale: 1 },
    ],
    warnings,
    status: statusOf(scale), // không thu nhỏ nên luôn "ok"
    placedAs: 'between',
  };
}

/**
 * Sắp xếp cảnh cho một quan hệ bất kỳ trong 7 giới từ.
 * relation: { subject, relation, object, object2? } như trong dàn ý; models: Map tên vật → mục thư viện (hoặc null).
 */
export function placeRelation(relation, models) {
  const item = (key) => ({ key, model: models.get(key) ?? null });
  if (relation.relation === 'between') {
    return placeBetween({ subject: item(relation.subject), object: item(relation.object), object2: item(relation.object2) });
  }
  return placeTwo({ relation: relation.relation, subject: item(relation.subject), object: item(relation.object) });
}
