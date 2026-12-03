// Bộ sắp xếp cảnh 3D (giai đoạn 5): dựng trọn một cảnh theo cấu trúc shared/schemas/scene.schema.json
// từ một quan hệ trong dàn ý. Ghép các bước: đặt vật (place.js), chọn camera (camera.js),
// rồi tự kiểm tra lại bằng hàm kiểm tra quan hệ (relations.js). Chi tiết: docs/10-thiet-ke-sap-xep-canh.md.
import { placeRelation } from './place.js';
import { chooseCamera } from './camera.js';
import { checkRelation } from './relations.js';

/**
 * relation: { subject, relation, object, object2? } — tên vật như trong dàn ý
 * models: Map tên vật → mục thư viện ({ id, bbox, placement }) hoặc null (thẻ chữ thay thế)
 * Trả về {
 *   scene:   đúng cấu trúc scene.schema.json (units, up, front, objects, relations, camera, warnings),
 *   status:  ok | shrunk | unreasonable | fallback (docs/10, mục 6),
 *   placedAs, visibility (độ lộ của vật được đặt, mục 9), check (kết quả checkRelation với giới từ gốc)
 * }
 */
export function layoutScene(relation, models) {
  const placed = placeRelation(relation, models);
  const byId = new Map([...models.values()].filter(Boolean).map((m) => [m.id, m]));
  const camera = chooseCamera(placed.objects, byId, { relation: placed.placedAs, subject: relation.subject });
  const scene = {
    units: 'm',
    up: '+Y',
    front: '+Z',
    objects: placed.objects,
    relations: [relation],
    camera: { position: camera.position, target: camera.target },
    warnings: placed.warnings,
  };
  return {
    scene,
    status: placed.status,
    placedAs: placed.placedAs,
    visibility: camera.visibility,
    check: checkRelation(relation, placed.objects, byId),
  };
}
