// Kiểm tra bộ cảnh RQ2 (CV5.8): đúng cấu trúc, đủ 7 giới từ × 10 cảnh, mọi vật có trong thư viện. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PREPOSITIONS } from '../../shared/constants.js';
import { listModels } from '../src/services/modelLibrary.js';
import { buildSentence } from '../src/services/llm/outlineCheck.js';
import { placeRelation, ROLE_OF } from '../../shared/layout/place.js';

const data = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../experiments/data/rq2-scenes.json'), 'utf8'));
const scenes = data.scenes;
const byName = new Map((await listModels()).map((m) => [m.nameEn, m]));

test('70 cảnh, id không trùng, mỗi giới từ 10 cảnh (7 common, 3 size)', () => {
  assert.equal(scenes.length, 70);
  assert.equal(new Set(scenes.map((s) => s.id)).size, 70);
  for (const p of PREPOSITIONS) {
    const of = scenes.filter((s) => s.relation.relation === p);
    assert.equal(of.length, 10, p);
    assert.equal(of.filter((s) => s.category === 'common').length, 7, p);
    assert.equal(of.filter((s) => s.category === 'size').length, 3, p);
  }
});

test('mọi vật có trong thư viện; between có đủ 2 vật mốc; câu mẫu đúng dạng cố định', () => {
  for (const s of scenes) {
    const r = s.relation;
    for (const k of ['subject', 'object', 'object2']) if (r[k]) assert.ok(byName.has(r[k]), `${s.id}: ${r[k]}`);
    assert.equal(Boolean(r.object2), r.relation === 'between', s.id);
    assert.equal(new Set([r.subject, r.object, r.object2].filter(Boolean)).size, r.object2 ? 3 : 2, `${s.id}: vật trùng`);
    assert.equal(s.sentence, buildSentence(r), s.id);
  }
});

test('không cặp nào trùng nhau; vật mốc của in, on, under có vùng đặt vật (không có cảnh tạm đặt bên cạnh)', () => {
  const keys = scenes.map((s) => JSON.stringify(s.relation));
  assert.equal(new Set(keys).size, keys.length);
  for (const s of scenes) {
    const role = ROLE_OF[s.relation.relation];
    if (role && s.relation.relation !== 'on') assert.ok(byName.get(s.relation.object).placement[role], s.id);
    assert.notEqual(placeRelation(s.relation, byName).status, 'fallback', s.id);
  }
});
