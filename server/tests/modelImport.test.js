// Kiểm thử chuyển catalog.json thành dòng của bảng models (CV4.0), không cần PostgreSQL. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readCatalog, toModelRow } from '../src/services/modelImport.js';
import { listModels } from '../src/services/modelLibrary.js';
import { TOPICS } from '../../shared/constants.js';

const catalog = await readCatalog();
const rows = catalog.map(toModelRow);

test('mọi mục thoả ràng buộc của bảng models', () => {
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  for (const r of rows) {
    assert.match(r.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, r.id);
    assert.ok(TOPICS.includes(r.topic), r.id);
    assert.equal(r.bbox.length, 3, r.id);
    assert.ok(r.tags_en.length >= 1, r.id); // BR06
    for (const c of ['name_en', 'name_vi', 'source_url', 'author', 'license']) assert.ok(r[c], `${r.id}: ${c}`);
    if (/BY/.test(r.license)) assert.ok(r.attribution, `${r.id}: CC-BY cần dòng ghi công`); // NFR04
  }
});

test('thuộc tính đặt vật giống listModels(), không mang theo trường phụ', async () => {
  const placement = new Map((await listModels()).map((m) => [m.id, m.placement]));
  for (const r of rows) assert.deepEqual(r.placement, placement.get(r.id), r.id);
  const bookcase = rows.find((r) => r.id === 'bookcase');
  assert.deepEqual(Object.keys(bookcase.placement).sort(), ['container', 'surface']);
  assert.equal('manual' in bookcase.placement, false);
});
