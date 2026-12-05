// Đo thuộc tính đặt vật của mô hình 3D đã chuẩn hoá (CV1.4), bằng cách bắn tia thẳng đứng lên các tam giác.
// Tách từ scripts/measure-models.js để dùng chung với server khi quản trị viên nhập mô hình mới (F40, CV6.9).
// Không phụ thuộc thư viện: nhận danh sách tam giác trong toạ độ thế giới và hộp bao { min, max }.
//   surface:   mặt đặt đồ (vai trò "đỡ") – tia từ trên xuống
//   under:     khoảng trống dưới gầm (vai trò "gầm") – tia từ sàn lên
//   container: lòng chứa (vai trò "chứa") – so độ cao đáy lòng với miệng

export const GRID = 31; // số điểm bắn tia mỗi chiều
const BIN = 0.01; // gom độ cao theo bậc 1 cm
export const round = (v) => Math.round(v * 1000) / 1000;

// Toàn bộ tam giác của một tài liệu glTF (gltf-transform) trong toạ độ thế giới
export function worldTriangles(doc) {
  const tris = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = node.getWorldMatrix();
    const tf = (v) => [
      m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
      m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
      m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14],
    ];
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      const idx = prim.getIndices();
      const count = idx ? idx.getCount() : pos.getCount();
      const get = (i) => tf(pos.getElement(idx ? idx.getScalar(i) : i, []));
      for (let i = 0; i + 2 < count; i += 3) tris.push([get(i), get(i + 1), get(i + 2)]);
    }
  }
  return tris;
}

// Tia thẳng đứng tại (x, z): trả về mọi độ cao y mà tia cắt tam giác
function verticalHits(tris, x, z) {
  const hits = [];
  for (const [a, b, c] of tris) {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(d) < 1e-12) continue; // tam giác đứng thẳng, tia không cắt mặt
    const w1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
    const w2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    const w3 = 1 - w1 - w2;
    if (w1 < -1e-9 || w2 < -1e-9 || w3 < -1e-9) continue;
    hits.push(w1 * a[1] + w2 * b[1] + w3 * c[1]);
  }
  return hits;
}

// Lưới điểm trong vùng giữa của hộp bao (frac = tỉ lệ vùng giữa)
function grid(b, frac) {
  const pts = [];
  const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2;
  const hx = ((b.max[0] - b.min[0]) * frac) / 2, hz = ((b.max[2] - b.min[2]) * frac) / 2;
  for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) {
    pts.push([cx - hx + (2 * hx * i) / (GRID - 1), cz - hz + (2 * hz * j) / (GRID - 1)]);
  }
  return pts;
}

// Độ cao gặp nhiều nhất (theo bậc 1 cm); hoà thì lấy bậc cao hơn
function mode(values) {
  const count = new Map();
  for (const v of values) { const k = Math.round(v / BIN); count.set(k, (count.get(k) || 0) + 1); }
  let best = null, bestN = 0;
  for (const [k, n] of count) if (n > bestN || (n === bestN && k > best)) { best = k; bestN = n; }
  return { y: best * BIN, share: bestN / values.length };
}

// Kích thước vùng (rộng theo x, sâu theo z) của các điểm thoả điều kiện
function extent(points) {
  if (!points.length) return [0, 0];
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
  return [round(Math.max(...xs) - Math.min(...xs)), round(Math.max(...zs) - Math.min(...zs))];
}

export function measureSurface(tris, b) {
  const samples = grid(b, 0.9).map(([x, z]) => {
    const h = verticalHits(tris, x, z);
    return h.length ? [x, z, Math.max(...h)] : null; // tia từ trên xuống: điểm chạm cao nhất
  }).filter(Boolean);
  if (samples.length < GRID) return null;
  const m = mode(samples.map((s) => s[2]));
  const on = samples.filter((s) => Math.abs(s[2] - m.y) <= BIN * 1.5);
  return { y: round(m.y), size: extent(on), share: round(on.length / samples.length) };
}

export function measureUnder(tris, b) {
  const samples = grid(b, 0.7).map(([x, z]) => {
    const h = verticalHits(tris, x, z).filter((y) => y > 0.005);
    const blockedAtFloor = verticalHits(tris, x, z).some((y) => y <= 0.005);
    return [x, z, blockedAtFloor || !h.length ? 0 : Math.min(...h)]; // tia từ sàn lên: điểm chạm thấp nhất
  });
  const open = samples.filter((s) => s[2] > 0.03);
  if (open.length < samples.length * 0.4) return null; // phần lớn bị chắn → không có gầm
  // Độ cao gặp nhiều nhất = mặt dưới của mặt bàn / mặt ghế; bỏ qua các thanh ngang nối chân (diện tích nhỏ)
  const m = mode(open.map((s) => s[2]));
  return { height: round(m.y), size: extent(open.filter((s) => s[2] >= m.y - BIN * 1.5)), share: round(open.length / samples.length) };
}

export function measureContainer(tris, b) {
  const rimY = b.max[1];
  const inner = grid(b, 0.5).map(([x, z]) => {
    const h = verticalHits(tris, x, z);
    return h.length ? [x, z, Math.max(...h)] : null;
  }).filter(Boolean);
  if (inner.length < GRID) return null;
  const floor = mode(inner.map((s) => s[2]));
  const height = b.max[1] - b.min[1];
  if (rimY - floor.y < Math.max(0.01, height * 0.3)) return null; // lòng quá nông → không chứa được
  const inside = grid(b, 0.95).map(([x, z]) => {
    const h = verticalHits(tris, x, z);
    return h.length ? [x, z, Math.max(...h)] : null;
  }).filter((s) => s && s[2] < rimY - (rimY - floor.y) * 0.5);
  return { floorY: round(floor.y), rimY: round(rimY), size: extent(inside) };
}
