// Đo thuộc tính phục vụ sắp xếp cảnh cho mô hình đã chuẩn hoá (CV1.4).
// - bbox: kích thước hộp bao [rộng, cao, sâu] (mét), cho mọi vật.
// - surface: mặt đặt đồ (vai trò "đỡ") – bắn tia từ trên xuống.
// - under: khoảng trống dưới gầm (vai trò "gầm") – bắn tia từ sàn lên.
// - container: lòng chứa (vai trò "chứa") – so độ cao đáy lòng với miệng.
// Vai trò của từng vật lấy từ cột "Vai trò" trong docs/07-danh-sach-vat.md.
// Trường "manual" trong catalog.json liệt kê các thuộc tính nhập tay (ví dụ ["container"]):
// những thuộc tính này được giữ nguyên, không đo lại.
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
// Các hàm đo dùng chung với server (nhập mô hình mới, CV6.9)
import { round, worldTriangles, measureSurface, measureUnder, measureContainer } from '../shared/modelGeometry.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const MODELS = path.join(ROOT, 'assets/models');
const CATALOG = path.join(MODELS, 'catalog.json');
const DOC = path.join(ROOT, 'docs/07-danh-sach-vat.md');

// Vai trò từ docs/07: cột | STT | id | EN | VI | Tệp nguồn | Vai trò | Ghi chú |
const roles = new Map(
  fs.readFileSync(DOC, 'utf8').split('\n')
    .filter((l) => /^\| \d+ \| /.test(l))
    .map((l) => l.split('|').map((c) => c.trim()))
    .map((c) => [c[2], c[6]]),
);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const catalog = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
const report = [];

for (const item of catalog) {
  const manual = new Set(item.manual ?? []);
  const file = path.join(MODELS, 'processed', `${item.id}.glb`);
  if (!fs.existsSync(file)) { report.push(`${item.id.padEnd(16)} bỏ qua: chưa có tệp đã chuẩn hoá`); continue; }

  const doc = await io.read(file);
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const b = getBounds(scene);
  item.bbox = [0, 1, 2].map((i) => round(b.max[i] - b.min[i]));
  for (const f of ['surface', 'under', 'container']) if (!manual.has(f)) delete item[f];
  delete item.measureNote;

  const role = roles.get(item.id) ?? '';
  const notes = [];
  if (/đỡ|gầm|chứa/.test(role)) {
    const tris = worldTriangles(doc);
    if (role.includes('đỡ') && !manual.has('surface')) {
      const s = measureSurface(tris, b);
      if (s) item.surface = { y: s.y, size: s.size }; else notes.push('không đo được mặt đỡ');
    }
    if (role.includes('gầm') && !manual.has('under')) {
      const u = measureUnder(tris, b);
      if (u) item.under = { height: u.height, size: u.size }; else notes.push('không thấy khoảng trống dưới gầm');
    }
    if (role.includes('chứa') && !manual.has('container')) {
      const c = measureContainer(tris, b);
      if (c) item.container = c; else notes.push('không thấy lòng chứa');
    }
  }
  if (manual.size) notes.push(`nhập tay: ${[...manual].join(', ')}`);
  if (notes.length) item.measureNote = notes.join('; ');

  const parts = [`bbox ${item.bbox.join(' × ')}`];
  if (item.surface) parts.push(`mặt đỡ y=${item.surface.y} (${item.surface.size.join('×')})`);
  if (item.under) parts.push(`gầm cao ${item.under.height} (${item.under.size.join('×')})`);
  if (item.container) parts.push(`lòng đáy=${item.container.floorY} miệng=${item.container.rimY} (${item.container.size.join('×')})`);
  if (notes.length) parts.push(`⚠ ${notes.join('; ')}`);
  report.push(`${item.id.padEnd(16)} [${role || '-'}] ${parts.join(' | ')}`);
}

fs.writeFileSync(CATALOG, JSON.stringify(catalog, null, 2) + '\n');
console.log(report.join('\n'));
