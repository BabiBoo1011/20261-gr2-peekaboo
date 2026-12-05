// Kiểm thử nhập mô hình mới (F40, CV6.9) không cần CSDL: kiểm tra thông tin, chuẩn hoá và đo tệp .glb.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { parseModelInfo, parseUploadOptions, processGlb, slugify } from '../src/services/modelUpload.js';
import { listModels } from '../src/services/modelLibrary.js';
import { MODELS_DIR } from '../src/config.js';

const info = {
  nameEn: 'Toy Robot', nameVi: 'rô bốt đồ chơi', topic: 'toys', tagsEn: 'robot, toy', tagsVi: ['rô bốt'],
  sourceUrl: 'https://example.com/robot', author: 'Ai đó', license: 'CC0',
};

test('thông tin mô hình: chuẩn hoá tên, tách thẻ; thiếu thẻ, sai giấy phép, CC-BY thiếu ghi công → lỗi (BR06)', () => {
  const { input } = parseModelInfo(info);
  assert.equal(input.name_en, 'toy robot');
  assert.deepEqual(input.tags_en, ['robot', 'toy']);
  assert.deepEqual(input.tags_vi, ['rô bốt']);
  assert.match(parseModelInfo({ ...info, tagsEn: ' , ' }).error, /1 thẻ/);
  assert.match(parseModelInfo({ ...info, license: 'GPL' }).error, /Giấy phép/);
  assert.match(parseModelInfo({ ...info, license: 'CC-BY 4.0' }).error, /ghi công/);
  assert.ok(parseModelInfo({ ...info, license: 'CC-BY 4.0', attribution: 'Robot by X' }).input);
  assert.match(parseModelInfo({ ...info, sourceUrl: 'javascript:alert(1)' }).error, /http/);
  assert.match(parseModelInfo({ ...info, topic: 'space' }).error, /Chủ đề/);
});

test('sửa thông tin: chỉ kiểm tra trường gửi lên; ẩn mô hình', () => {
  assert.deepEqual(parseModelInfo({ isHidden: true }, { partial: true }).input, { is_hidden: true });
  assert.deepEqual(parseModelInfo({ nameVi: ' con mèo ' }, { partial: true }).input, { name_vi: 'con mèo' });
  assert.ok(parseModelInfo({ isHidden: 'có' }, { partial: true }).error);
});

test('mã mô hình lấy từ tên tiếng Anh; kích thước thực trong khoảng hợp lý; vai trò lạ bị bỏ', () => {
  assert.equal(slugify('School Bag!'), 'school-bag');
  const { input } = parseUploadOptions({ nameEn: 'Toy Robot', size: '0.3', roles: 'surface, fly' });
  assert.deepEqual(input, { id: 'toy-robot', size: 0.3, sizeAxis: 'height', roles: ['surface'] });
  assert.ok(parseUploadOptions({ id: 'Không Hợp Lệ', size: 1 }).error);
  assert.ok(parseUploadOptions({ nameEn: 'x', size: 50 }).error);
});

test('chuẩn hoá: đúng chiều cao yêu cầu, tâm đáy ở gốc; đo được mặt đỡ và gầm như thư viện gốc', async () => {
  const buffer = await fs.readFile(path.join(MODELS_DIR, 'processed', 'table.glb'));
  const r = await processGlb(buffer, { size: 1.5, roles: ['surface', 'under'] }); // bàn cao gấp đôi
  const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).readBinary(r.glb);
  const b = getBounds(doc.getRoot().listScenes()[0]);
  assert.ok(Math.abs(b.min[1]) < 1e-6, 'đáy ở y = 0');
  assert.ok(Math.abs(b.min[0] + b.max[0]) < 1e-6 && Math.abs(b.min[2] + b.max[2]) < 1e-6, 'tâm ở gốc');
  assert.equal(r.bbox[1], 1.5);
  const table = (await listModels()).find((m) => m.id === 'table');
  assert.ok(Math.abs(r.bbox[0] - table.bbox[0] * 2) < 0.01);
  assert.ok(Math.abs(r.placement.surface.y - table.placement.surface.y * 2) < 0.03);
  assert.ok(Math.abs(r.placement.under.height - table.placement.under.height * 2) < 0.03);
  assert.deepEqual(r.notes, []);
});

test('đo vai trò không có thì ghi chú; tệp hỏng → lỗi dễ hiểu', async () => {
  const buffer = await fs.readFile(path.join(MODELS_DIR, 'processed', 'ball.glb'));
  const r = await processGlb(buffer, { size: 0.2, roles: ['under'] });
  assert.deepEqual(r.placement, {});
  assert.match(r.notes[0], /gầm/);
  await assert.rejects(processGlb(Buffer.from('không phải glb'), { size: 1 }), /Không đọc được tệp .glb/);
});
