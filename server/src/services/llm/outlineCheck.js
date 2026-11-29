// Kiểm tra nội dung dàn ý (CV3.3) và xử lý giới từ trong yêu cầu của giáo viên.
// Quyết định 29/11: lỗi nhỏ thì tự sửa; lỗi lớn thì trả về để sinh lại kèm danh sách lỗi (CV3.2, BR03).
// Thông báo lỗi viết bằng tiếng Anh vì được gửi lại cho LLM.
import { PREPOSITIONS } from '../../../../shared/constants.js';

// ---------- Giới từ trong yêu cầu của giáo viên (quyết định 6) ----------

// Từ đồng nghĩa được đổi sang giới từ hỗ trợ trước khi gửi cho LLM
export const PREPOSITION_SYNONYMS = {
  'on top of': 'on',
  'in the middle of': 'between',
  beside: 'next to',
  inside: 'in',
  into: 'in',
  onto: 'on',
  below: 'under',
  underneath: 'under',
  beneath: 'under',
};
// Giới từ không có tương đương: vẫn sinh bài bằng giới từ hỗ trợ và cảnh báo giáo viên
export const UNSUPPORTED_PREPOSITIONS = ['at', 'above', 'near', 'over', 'across', 'opposite', 'among', 'around'];

const wordPattern = (word) => new RegExp(`(?<![\\p{L}])${word.replace(/ /g, '\\s+')}(?![\\p{L}])`, 'giu');

export function preprocessRequest(request) {
  let text = request;
  const replaced = [];
  for (const [from, to] of Object.entries(PREPOSITION_SYNONYMS)) {
    if (wordPattern(from).test(text)) {
      text = text.replace(wordPattern(from), to);
      replaced.push({ from, to });
    }
  }
  const unsupported = UNSUPPORTED_PREPOSITIONS.filter((p) => wordPattern(p).test(text));
  const warnings = [
    ...replaced.map(({ from, to }) => `Đã dùng "${to}" thay cho "${from}".`),
    ...(unsupported.length
      ? [`Peekaboo chưa hỗ trợ giới từ ${unsupported.map((p) => `"${p}"`).join(', ')}; bài giảng chỉ dùng: ${PREPOSITIONS.join(', ')}.`]
      : []),
  ];
  return { request: text, warnings, replaced, unsupported };
}

// ---------- Kiểm tra dàn ý ----------

// Câu mẫu dạng cố định (quyết định 1), ghép được từ quan hệ
export function buildSentence({ subject, relation, object, object2 }) {
  return relation === 'between'
    ? `The ${subject} is between the ${object} and the ${object2}.`
    : `The ${subject} is ${relation} the ${object}.`;
}

// Giới từ cần vật làm mốc có vai trò đặt vật tương ứng (CV1.4)
const ROLE_FOR = { in: 'container', on: 'surface', under: 'under' };
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const normalize = (s) => s.toLowerCase().replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim();

// Trả về { outline: bản đã tự sửa, fixes: lỗi nhỏ đã sửa, errors: lỗi lớn cần sinh lại }
export function checkOutline(input, { models, slideCount }) {
  const byName = new Map(models.map((m) => [m.nameEn, m]));
  const outline = structuredClone(input);
  const fixes = [];
  const errors = [];

  if (!outline || !Array.isArray(outline.slides) || !outline.slides.length) {
    return { outline, fixes, errors: [{ slide: null, code: 'NO_SLIDES', message: 'The outline has no slides.' }] };
  }
  if (!outline.title?.trim()) {
    outline.title = 'Prepositions';
    fixes.push({ slide: null, code: 'TITLE', message: 'Added a lesson title.' });
  }
  // Cắt slide thừa trước, để lỗi ở slide bị bỏ không gây sinh lại
  if (slideCount && outline.slides.length > slideCount) {
    fixes.push({ slide: null, code: 'TOO_MANY_SLIDES', message: `kept the first ${slideCount} of ${outline.slides.length} slides.` });
    outline.slides = outline.slides.slice(0, slideCount);
  }

  outline.slides.forEach((slide, i) => {
    const n = i + 1;
    const fix = (code, message) => fixes.push({ slide: n, code, message });
    const error = (code, message) => errors.push({ slide: n, code, message: `Slide ${n}: ${message}` });
    const scene = slide.scene ?? { objects: [], relations: [] };
    slide.scene = scene;

    const relations = Array.isArray(scene.relations) ? scene.relations : [];
    if (!relations.length) return error('NO_RELATION', 'it has no relation.');
    if (relations.length > 1) {
      scene.relations = [relations[0]];
      fix('EXTRA_RELATION', 'kept only the first relation (one relation per slide).');
    }
    const r = scene.relations[0];

    if (!PREPOSITIONS.includes(r.relation)) return error('BAD_PREPOSITION', `"${r.relation}" is not a supported preposition.`);
    if (r.relation === 'between' && !r.object2) return error('BETWEEN_NEEDS_TWO', '"between" needs two things: set both "object" and "object2".');
    if (r.relation !== 'between' && r.object2) {
      delete r.object2;
      fix('EXTRA_OBJECT2', `removed "object2" (only "between" uses it).`);
    }

    const parts = [r.subject, r.object, r.object2].filter(Boolean);
    for (const name of parts) if (!byName.has(name)) error('UNKNOWN_OBJECT', `"${name}" is not in the object list.`);
    if (new Set(parts).size !== parts.length) error('SAME_OBJECT', `the thing and the place must be different objects (got "${parts.join('", "')}").`);

    const role = ROLE_FOR[r.relation];
    const anchor = byName.get(r.object);
    if (role && anchor && !anchor.placement?.[role]) {
      const allowed = [...byName.values()].filter((m) => m.placement?.[role]).map((m) => m.nameEn);
      error('WRONG_PLACE', `a thing cannot be "${r.relation}" the ${r.object}. Use one of: ${allowed.join(', ')}.`);
    }

    // Danh sách vật = đúng các vật trong quan hệ (bỏ vật thừa, vật trùng, thêm vật thiếu)
    const objects = Array.isArray(scene.objects) ? scene.objects : [];
    if (new Set(objects).size !== objects.length) fix('DUPLICATE_OBJECT', 'removed duplicate objects.');
    const extra = [...new Set(objects)].filter((o) => !parts.includes(o));
    if (extra.length) fix('EXTRA_OBJECT', `removed objects not in the relation: ${extra.join(', ')}.`);
    const missing = parts.filter((p) => !objects.includes(p));
    if (missing.length) fix('MISSING_OBJECT', `added objects used in the relation: ${missing.join(', ')}.`);
    scene.objects = [...new Set(parts)];

    // Câu mẫu, tiêu đề, từ vựng ghép lại từ quan hệ
    const sentence = buildSentence(r);
    if (normalize(slide.sentence ?? '') !== normalize(sentence)) {
      fix('SENTENCE', `rewrote the sentence from the relation: "${slide.sentence}" → "${sentence}".`);
    }
    slide.sentence = sentence;
    if (!slide.title?.trim()) {
      slide.title = capitalize(r.relation);
      fix('SLIDE_TITLE', 'added a slide title.');
    }
    slide.vocabulary = [...scene.objects, r.relation];
  });

  if (slideCount && outline.slides.length < slideCount) {
    errors.push({ slide: null, code: 'TOO_FEW_SLIDES', message: `Make exactly ${slideCount} slides (you made ${outline.slides.length}).` });
  }
  return { outline, fixes, errors };
}
