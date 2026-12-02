// Kiểm thử cách tính chỉ số và chọn tham số RQ1 (CV4.5) bằng điểm giả. Chạy: npm test (trong thư mục server)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, range, loadConcepts } from '../../experiments/run/rq1-lib.js';
import { chooseParams, tuneFileName } from '../../experiments/run/rq1-tune.js';
import { methods } from '../../experiments/run/rq1-eval.js';
import { DEFAULT_PARAMS } from '../src/services/retrieval/hybridSearch.js';

// 2 khái niệm có (1 khớp từ khoá, 1 chỉ có ngữ nghĩa) và 1 khái niệm không có trong thư viện
const scored = [
  { id: 'a', query: 'cat', type: 'exact', expected: ['cat'], keyword: [{ id: 'cat', score: 1 }], semantic: [{ id: 'cat', score: 0.7 }, { id: 'dog', score: 0.5 }] },
  { id: 'b', query: 'trunk animal', type: 'description', expected: ['elephant'], keyword: [], semantic: [{ id: 'elephant', score: 0.6 }, { id: 'cat', score: 0.4 }] },
  { id: 'c', query: 'kite', type: 'absent', expected: [], keyword: [], semantic: [{ id: 'bird', score: 0.5 }] },
];

test('chỉ số: top-1, chọn đúng sau ngưỡng, từ chối đúng, tiêu chí trung bình', () => {
  const { metrics } = evaluate(scored, { weight: 0.5, threshold: 0.31 });
  // a: 0,85 ✓ chọn; b: 0,30 < 0,31 → bị từ chối dù top-1 đúng; c: 0,25 → từ chối đúng
  assert.deepEqual([metrics.top1, metrics.accepted, metrics.absentRejected, metrics.objective], [1, 0.5, 1, 0.75]);
  // Không áp ngưỡng: luôn chọn top-1, khái niệm không có bị chọn nhầm
  const noThreshold = evaluate(scored, { weight: 0.5 }).metrics;
  assert.deepEqual([noThreshold.accepted, noThreshold.absentRejected], [1, 0]);
});

test('chọn tham số: tối đa tiêu chí, rồi ngưỡng ở giữa khoảng tốt nhất', () => {
  const grid = range(0.2, 0.4, 0.01).map((threshold) => evaluate(scored, { weight: 0, threshold }).metrics);
  const { chosen, thresholdRange } = chooseParams(grid);
  // w = 0, ngưỡng 0,2–0,4: chọn đúng cả a và b nhưng cũng chọn nhầm kite (0,5) → tiêu chí (1 + 0) / 2; mọi ngưỡng như nhau
  assert.equal(chosen.objective, 0.5);
  assert.deepEqual(thresholdRange, [0.2, 0.4]);
  assert.equal(chosen.threshold, 0.3);
});

test('tệp kết quả dò tham số tách theo loại vector, không ghi đè nhau', () => {
  assert.equal(tuneFileName('full'), 'rq1-tune.json');
  assert.equal(tuneFileName('name'), 'rq1-tune-name.json');
});

test('đánh giá: mỗi cách dùng tham số của đúng loại vector; chưa dò vector tên thì không áp ngưỡng', () => {
  const tune = { baselines: { keywordOnly: { threshold: 0.29 }, semanticOnly: { threshold: 0.57 } } };
  const tuneName = { baselines: { semanticOnly: { threshold: 0.74 } }, chosen: { weight: 0.3, threshold: 0.57 } };
  const m = Object.fromEntries(methods(tune, tuneName).map((x) => [x.key, x]));
  assert.deepEqual([m['hybrid-full'].weight, m['hybrid-full'].threshold], [DEFAULT_PARAMS.weight, DEFAULT_PARAMS.threshold]);
  assert.deepEqual([m['hybrid-name'].vector, m['hybrid-name'].threshold, m['semantic-name'].threshold], ['name', 0.57, 0.74]);
  assert.equal(Object.fromEntries(methods(tune).map((x) => [x.key, x]))['hybrid-name'].threshold, null);
});

test('range không bị sai số dấu phẩy động', () => {
  assert.deepEqual(range(0, 0.3, 0.1), [0, 0.1, 0.2, 0.3]);
  assert.equal(range(0.2, 0.9, 0.01).length, 71);
});

test('tham số mặc định nằm trong lưới đã dò; phần chỉnh tham số tách khỏi phần đánh giá', () => {
  assert.ok(range(0, 1, 0.05).includes(DEFAULT_PARAMS.weight));
  assert.ok(range(0.2, 0.9, 0.01).includes(DEFAULT_PARAMS.threshold));
  const tune = loadConcepts('tune');
  assert.ok(tune.length > 0 && tune.every((c) => c.split === 'tune'));
});
