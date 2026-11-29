// Kiểm thử ghép nghĩa tiếng Việt (CV3.2a). Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listModels } from '../src/services/modelLibrary.js';
import { PREPOSITION_VI, buildNameMap, wordVi, sentenceVi, slideVi } from '../../shared/vietnamese.js';
import { PREPOSITIONS } from '../../shared/constants.js';
import { EXAMPLE_OUTLINE } from '../src/services/llm/outlinePrompt.js';

const models = await listModels();
const names = buildNameMap(models);

test('đủ nghĩa cho 7 giới từ, mẫu "ở …"', () => {
  assert.deepEqual(Object.keys(PREPOSITION_VI).sort(), [...PREPOSITIONS].sort());
  for (const vi of Object.values(PREPOSITION_VI)) assert.match(vi, /^ở /);
});

test('câu nghĩa theo mẫu, viết hoa chữ đầu', () => {
  assert.equal(sentenceVi({ subject: 'cat', relation: 'under', object: 'table' }, names), 'Con mèo ở dưới cái bàn.');
  assert.equal(sentenceVi({ subject: 'apple', relation: 'in front of', object: 'school bag' }, names), 'Quả táo ở phía trước cái cặp sách.');
  assert.equal(
    sentenceVi({ subject: 'ball', relation: 'between', object: 'chair', object2: 'box' }, names),
    'Quả bóng ở giữa cái ghế và cái hộp.',
  );
});

test('vật không có trong thư viện hoặc between thiếu vật thứ hai thì trả về null', () => {
  assert.equal(sentenceVi({ subject: 'unicorn', relation: 'on', object: 'table' }, names), null);
  assert.equal(sentenceVi({ subject: 'ball', relation: 'between', object: 'chair' }, names), null);
  assert.equal(wordVi('unicorn', names), null);
});

test('mọi mô hình trong thư viện đều có tên tiếng Việt', () => {
  for (const m of models) assert.ok(wordVi(m.nameEn, names), m.id);
});

test('nghĩa cho cả slide: câu và từ vựng', () => {
  assert.deepEqual(slideVi(EXAMPLE_OUTLINE.slides[0], names), {
    sentenceVi: 'Con mèo ở dưới cái bàn.',
    vocabulary: [
      { en: 'cat', vi: 'con mèo' },
      { en: 'table', vi: 'cái bàn' },
      { en: 'under', vi: 'ở dưới' },
    ],
  });
});
