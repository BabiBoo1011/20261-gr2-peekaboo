// Sửa nội dung một slide theo quan hệ không gian (giai đoạn 6), dùng chung cho client và server:
// đổi giới từ (F35, ô "Quan hệ" ở màn hình soạn), đổi mô hình của một vật (F23), đố vui vị trí (F36),
// tạo slide mới (F25). Mỗi lần đổi đều sắp xếp lại cảnh bằng bộ sắp xếp cảnh (shared/layout) và ghép lại
// câu mẫu, nghĩa tiếng Việt theo mẫu cố định (quyết định giai đoạn 3).
import { PREPOSITIONS } from './constants.js';
import { layoutScene } from './layout/index.js';
import { challengeStart } from './layout/spatial.js';
import { buildNameMap, sentenceVi, wordVi } from './vietnamese.js';

// Câu mẫu dạng cố định, ghép từ quan hệ (quyết định 1 giai đoạn 3)
export function buildSentence({ subject, relation, object, object2 }) {
  return relation === 'between'
    ? `The ${subject} is between the ${object} and the ${object2}.`
    : `The ${subject} is ${relation} the ${object}.`;
}

const relationKeys = (r) => [r.subject, r.object, ...(r.object2 ? [r.object2] : [])];

// Map tên vật → mục thư viện ({ id, bbox, placement }) hoặc null (thẻ chữ), theo modelId của từng vật trong cảnh
function keyModels(scene, library) {
  const byId = new Map(library.map((m) => [m.id, m]));
  return new Map(scene.objects.map((o) => [o.key, o.modelId ? byId.get(o.modelId) ?? null : null]));
}

// Đổi một từ trong danh sách từ vựng (giữ các từ giáo viên tự thêm); chưa có thì thêm vào cuối
function replaceWord(vocabulary, oldEn, newEn, names) {
  const entry = { en: newEn, vi: wordVi(newEn, names) };
  if (oldEn === newEn) return vocabulary;
  const i = vocabulary.findIndex((w) => w.en.toLowerCase() === oldEn?.toLowerCase());
  if (vocabulary.some((w) => w.en.toLowerCase() === newEn.toLowerCase())) {
    return i < 0 ? vocabulary : vocabulary.filter((_, j) => j !== i);
  }
  if (i < 0) return [...vocabulary, entry];
  return vocabulary.map((w, j) => (j === i ? entry : w));
}

/**
 * Dựng lại slide theo một quan hệ mới. models: Map tên vật → mục thư viện.
 * Trả về { slide, layout } — layout có status, placedAs (docs/10, mục 6) để báo khi không đặt được.
 */
function rebuild(slide, relation, models, library, vocabulary) {
  const layout = layoutScene(relation, models);
  const names = buildNameMap(library);
  return {
    slide: {
      ...slide,
      sentence: buildSentence(relation),
      sentenceVi: sentenceVi(relation, names),
      vocabulary,
      scene: layout.scene,
    },
    layout: { status: layout.status, placedAs: layout.placedAs },
  };
}

// Sắp xếp lại cảnh theo quan hệ hiện có (sau khi giáo viên kéo vật lung tung), giữ nguyên chữ trên slide
export function relayout(slide, library) {
  const layout = layoutScene(slide.scene.relations[0], keyModels(slide.scene, library));
  return { slide: { ...slide, scene: layout.scene }, layout: { status: layout.status, placedAs: layout.placedAs } };
}

// Giới từ đổi được trên slide: between cần đủ 3 vật nên chỉ có khi quan hệ đang là between
export function allowedPrepositions(slide) {
  const r = slide.scene.relations[0];
  return r?.object2 ? PREPOSITIONS : PREPOSITIONS.filter((p) => p !== 'between');
}

// Đổi giới từ của quan hệ chính. Từ between sang giới từ khác thì bỏ vật thứ ba.
export function changePreposition(slide, preposition, library) {
  const r = slide.scene.relations[0];
  if (!allowedPrepositions(slide).includes(preposition)) throw new Error(`Không đổi được sang "${preposition}" (between cần 3 vật)`);
  const relation = preposition === 'between'
    ? { subject: r.subject, relation: preposition, object: r.object, object2: r.object2 }
    : { subject: r.subject, relation: preposition, object: r.object };
  const names = buildNameMap(library);
  const vocabulary = replaceWord(slide.vocabulary, r.relation, preposition, names);
  return rebuild(slide, relation, keyModels(slide.scene, library), library, vocabulary);
}

/**
 * Đổi mô hình của một vật (F23). model: mục thư viện, hoặc null để dùng thẻ chữ thay thế (BR09).
 * Đổi sang mô hình khác thì vật mang tên tiếng Anh của mô hình mới: câu mẫu, từ vựng đổi theo.
 */
export function changeObjectModel(slide, key, model, library) {
  const r = slide.scene.relations[0];
  if (!relationKeys(r).includes(key)) throw new Error(`Không có vật "${key}" trong slide`);
  const newKey = model ? model.nameEn.toLowerCase() : key;
  if (newKey !== key && slide.scene.objects.some((o) => o.key === newKey)) throw new Error(`Slide đã có "${newKey}"`);
  const rename = (k) => (k === key ? newKey : k);
  const relation = { ...r, subject: rename(r.subject), object: rename(r.object), ...(r.object2 && { object2: rename(r.object2) }) };
  const models = keyModels(slide.scene, library);
  models.delete(key);
  models.set(newKey, model);
  const names = buildNameMap(library);
  const vocabulary = replaceWord(slide.vocabulary, key, newKey, names);
  return rebuild(slide, relation, models, library, vocabulary);
}

/**
 * Slide mới (F25) theo một quan hệ: subject, object (và object2 nếu between) là mục thư viện.
 */
export function newSlide({ subject, relation, object, object2 = null }, library) {
  const key = (m) => m.nameEn.toLowerCase();
  const rel = { subject: key(subject), relation, object: key(object), ...(relation === 'between' && { object2: key(object2) }) };
  const models = new Map([[rel.subject, subject], [rel.object, object], ...(object2 ? [[rel.object2, object2]] : [])]);
  const names = buildNameMap(library);
  const vocabulary = [...relationKeys(rel), relation].map((en) => ({ en, vi: wordVi(en, names) }));
  const title = relation.charAt(0).toUpperCase() + relation.slice(1);
  return rebuild({ title, sentence: '', sentenceVi: null, vocabulary, scene: null }, rel, models, library, vocabulary);
}

// Giới từ đặt được thật sự (không phải tạm đặt bên cạnh, không thu nhỏ quá mức) — dùng cho đố vui
const placedWell = (layout, preposition) => layout.placedAs === preposition && layout.status !== 'fallback' && layout.status !== 'unreasonable';

function shuffle(items, random) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Một câu đố vui vị trí (F36): đặt vật theo một giới từ ngẫu nhiên đặt được, đưa ra 4 câu để chọn.
 * Trả về { scene, answer, options: [câu] } hoặc null nếu slide không đủ giới từ đặt được.
 */
export function quizRound(slide, library, random = Math.random) {
  const candidates = shuffle(allowedPrepositions(slide), random);
  for (const preposition of candidates) {
    const { slide: s, layout } = changePreposition(slide, preposition, library);
    if (!placedWell(layout, preposition)) continue;
    const others = shuffle(allowedPrepositions(slide).filter((p) => p !== preposition), random).slice(0, 3);
    // Câu lựa chọn ghép từ quan hệ gốc (còn đủ vật thứ ba nếu slide là between)
    const r = slide.scene.relations[0];
    const sentenceOf = (p) => buildSentence(p === 'between' ? { ...r, relation: p } : { subject: r.subject, relation: p, object: r.object });
    return { scene: s.scene, answer: s.sentence, options: shuffle([preposition, ...others], random).map(sentenceOf) };
  }
  return null;
}

/**
 * Một lượt bài tập "đặt vật đúng chỗ" (F37): chọn giới từ (cho trước, hoặc ngẫu nhiên trong các giới từ đặt được),
 * dời vật được đặt ra xa để học sinh tự kéo vào. Trả về { scene, relation, sentence } hoặc null nếu không đặt được.
 */
export function challengeRound(slide, library, preposition = null, random = Math.random) {
  const byId = new Map(library.map((m) => [m.id, m]));
  const candidates = preposition ? [preposition] : shuffle(allowedPrepositions(slide), random);
  for (const p of candidates) {
    const { slide: s, layout } = changePreposition(slide, p, library);
    if (!placedWell(layout, p)) continue;
    return { scene: challengeStart(s.scene, byId), relation: s.scene.relations[0], sentence: s.sentence };
  }
  return null;
}
