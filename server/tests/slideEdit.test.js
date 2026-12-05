// Kiểm thử sửa slide theo quan hệ (shared/slideEdit.js, giai đoạn 6): đổi giới từ (F35), đổi mô hình (F23),
// slide mới (F25), đố vui (F36). Dùng thư viện thật trong catalog.json, không cần CSDL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv';
import { listModels } from '../src/services/modelLibrary.js';
import { buildSentence, allowedPrepositions, changePreposition, changeObjectModel, newSlide, quizRound } from '../../shared/slideEdit.js';
import { checkRelation } from '../../shared/layout/relations.js';
import { PREPOSITIONS } from '../../shared/constants.js';

const library = await listModels();
const byId = new Map(library.map((m) => [m.id, m]));
const ROOT = path.resolve(import.meta.dirname, '../..');
const validateScene = new Ajv({ allErrors: true }).compile(JSON.parse(fs.readFileSync(path.join(ROOT, 'shared/schemas/scene.schema.json'), 'utf8')));
const m = (id) => byId.get(id);

// Kiểm tra cảnh hợp lệ và vật thật sự ở đúng giới từ
function assertPlaced(slide) {
  assert.ok(validateScene(slide.scene), JSON.stringify(validateScene.errors));
  const r = slide.scene.relations[0];
  assert.equal(checkRelation(r, slide.scene.objects, byId).ok, true, `${r.subject} ${r.relation} ${r.object}`);
}

test('câu mẫu ghép từ quan hệ', () => {
  assert.equal(buildSentence({ subject: 'cat', relation: 'under', object: 'table' }), 'The cat is under the table.');
  assert.equal(buildSentence({ subject: 'ball', relation: 'between', object: 'box', object2: 'chair' }), 'The ball is between the box and the chair.');
});

test('slide mới: cảnh đúng giới từ, câu mẫu, nghĩa và từ vựng có nghĩa tiếng Việt', () => {
  const { slide, layout } = newSlide({ subject: m('cat'), relation: 'under', object: m('table') }, library);
  assertPlaced(slide);
  assert.equal(layout.status, 'ok');
  assert.equal(slide.title, 'Under');
  assert.equal(slide.sentence, 'The cat is under the table.');
  assert.equal(slide.sentenceVi, 'Con mèo ở dưới cái bàn.');
  assert.deepEqual(slide.vocabulary.map((w) => w.en), ['cat', 'table', 'under']);
  assert.ok(slide.vocabulary.every((w) => w.vi));
  const between = newSlide({ subject: m('ball'), relation: 'between', object: m('box'), object2: m('chair') }, library).slide;
  assertPlaced(between);
  assert.equal(between.scene.objects.length, 3);
});

test('đổi giới từ: cảnh sắp xếp lại, câu và từ vựng đổi theo, giữ từ giáo viên tự thêm', () => {
  const { slide } = newSlide({ subject: m('cat'), relation: 'under', object: m('table') }, library);
  slide.vocabulary.push({ en: 'meow', vi: 'meo meo' });
  const { slide: on } = changePreposition(slide, 'on', library);
  assertPlaced(on);
  assert.equal(on.sentence, 'The cat is on the table.');
  assert.equal(on.sentenceVi, 'Con mèo ở trên cái bàn.');
  assert.deepEqual(on.vocabulary.map((w) => w.en), ['cat', 'table', 'on', 'meow']);
  assert.equal(on.title, slide.title, 'không tự đổi tiêu đề giáo viên đã đặt');
});

test('between chỉ đổi được khi slide có 3 vật; từ between sang giới từ khác thì bỏ vật thứ ba', () => {
  const two = newSlide({ subject: m('cat'), relation: 'on', object: m('table') }, library).slide;
  assert.ok(!allowedPrepositions(two).includes('between'));
  assert.throws(() => changePreposition(two, 'between', library), /between/);
  const three = newSlide({ subject: m('ball'), relation: 'between', object: m('box'), object2: m('chair') }, library).slide;
  assert.deepEqual(allowedPrepositions(three), PREPOSITIONS);
  const { slide: next } = changePreposition(three, 'next to', library);
  assertPlaced(next);
  assert.deepEqual(next.scene.objects.map((o) => o.key).sort(), ['ball', 'box']);
});

test('đổi mô hình: vật mang tên mới, quan hệ, câu, từ vựng đổi theo; thẻ chữ giữ tên cũ', () => {
  const { slide } = newSlide({ subject: m('cat'), relation: 'under', object: m('table') }, library);
  const { slide: dog } = changeObjectModel(slide, 'cat', m('dog'), library);
  assertPlaced(dog);
  assert.equal(dog.sentence, 'The dog is under the table.');
  assert.deepEqual(dog.vocabulary.map((w) => w.en), ['dog', 'table', 'under']);
  assert.equal(dog.scene.objects.find((o) => o.key === 'dog').modelId, 'dog');
  const { slide: card } = changeObjectModel(slide, 'cat', null, library);
  assert.equal(card.scene.objects.find((o) => o.key === 'cat').modelId, null);
  assert.equal(card.sentence, 'The cat is under the table.');
  assert.throws(() => changeObjectModel(slide, 'cat', m('table'), library), /đã có/);
  assert.throws(() => changeObjectModel(slide, 'horse', m('dog'), library), /Không có vật/);
});

test('đố vui: cảnh đặt đúng câu trả lời, 4 câu khác nhau có chứa đáp án; lặp lại được với cùng hạt giống', () => {
  const { slide } = newSlide({ subject: m('cat'), relation: 'under', object: m('table') }, library);
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 20; i++) {
    const q = quizRound(slide, library, random);
    assert.ok(q);
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.options.includes(q.answer));
    const r = q.scene.relations[0];
    assert.equal(q.answer, buildSentence(r));
    assert.equal(checkRelation(r, q.scene.objects, byId).ok, true, q.answer);
    assert.ok(!q.answer.includes('between'));
  }
});

test('đố vui bỏ qua giới từ không đặt được (cat in table → tạm đặt bên cạnh)', () => {
  const { slide } = newSlide({ subject: m('cat'), relation: 'on', object: m('table') }, library);
  const seen = new Set();
  for (let i = 0; i < 40; i++) seen.add(quizRound(slide, library).scene.relations[0].relation);
  assert.ok(!seen.has('in'), 'bàn không có lòng chứa nên không đố "in"');
});
