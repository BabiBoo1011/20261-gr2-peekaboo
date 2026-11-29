// Prompt sinh dàn ý bài giảng (CV3.1). Prompt viết bằng tiếng Anh; giáo viên có thể nhập yêu cầu bằng tiếng Việt.
// Danh sách vật lấy từ thư viện mô hình, để LLM chỉ chọn những vật dựng được cảnh 3D.
import { PREPOSITIONS, MAX_OBJECTS_PER_SLIDE, MAX_SLIDES } from '../../../../shared/constants.js';

const TOPIC_LABELS = {
  classroom: 'Classroom',
  house: 'House',
  animals: 'Animals',
  food: 'Food',
  toys: 'Toys',
};

// Ví dụ mẫu (few-shot): 2 slide, có một slide dùng "between"; mọi vật đều có trong thư viện
export const EXAMPLE_OUTLINE = {
  title: 'Where is the cat?',
  slides: [
    {
      title: 'Under',
      sentence: 'The cat is under the table.',
      vocabulary: ['cat', 'table', 'under'],
      scene: {
        objects: ['cat', 'table'],
        relations: [{ subject: 'cat', relation: 'under', object: 'table' }],
      },
    },
    {
      title: 'Between',
      sentence: 'The ball is between the chair and the box.',
      vocabulary: ['ball', 'chair', 'box', 'between'],
      scene: {
        objects: ['ball', 'chair', 'box'],
        relations: [{ subject: 'ball', relation: 'between', object: 'chair', object2: 'box' }],
      },
    },
  ],
};

// models: danh sách mô hình từ thư viện (listModels), không gồm mô hình bị ẩn
export function buildSystemPrompt(models) {
  const byTopic = Object.keys(TOPIC_LABELS)
    .map((topic) => {
      const names = models.filter((m) => m.topic === topic).map((m) => m.nameEn);
      return names.length ? `- ${TOPIC_LABELS[topic]}: ${names.join(', ')}` : null;
    })
    .filter(Boolean)
    .join('\n');
  const withRole = (role) => models.filter((m) => m.placement?.[role]).map((m) => m.nameEn).join(', ');

  return `You design short English lessons about prepositions of place for Vietnamese primary school students (grades 1-5, beginner level).
The teacher writes a request, often in Vietnamese. You answer with a lesson outline as JSON.

RULES
1. Write "title", "sentence" and "vocabulary" in simple ENGLISH only. Never write Vietnamese.
2. Each slide teaches ONE preposition with ONE sentence and exactly ONE relation:
   - "The <thing> is <preposition> the <thing>."
   - for between: "The <thing> is between the <thing> and the <thing>."
3. Use ONLY these prepositions: ${PREPOSITIONS.join(', ')}. If the teacher asks for other prepositions, use only the supported ones.
4. "objects" must be names copied EXACTLY from the OBJECT LIST below (lowercase). Never invent other objects. If the teacher mentions something that is not in the list, choose the closest object from the list.
5. "objects" lists EXACTLY the things named in the sentence, nothing else (1 to ${MAX_OBJECTS_PER_SLIDE}, all different). Every object is used in the relation, and every "subject", "object" and "object2" must appear in "objects".
6. "object2" is used ONLY with "between": the thing is between "object" and "object2", and both are in "objects". Leave "object2" out for every other preposition.
7. The scene must be physically realistic for a 3D picture:
   - "on": put the thing on one of: ${withRole('surface')}.
   - "under": put the thing under one of: ${withRole('under')}.
   - "in": put the thing in one of: ${withRole('container')}.
   - The thing that is placed must be smaller than the thing it is on, under or in.
8. "vocabulary" lists the English words of the slide: its objects and its preposition.
9. Make exactly the number of slides the teacher asks for (1 to ${MAX_SLIDES}). If no number is given, make 5 slides.
10. Prefer objects from the topic the teacher asks for; you may add furniture from Classroom or House to place small things on, under or in.

OBJECT LIST
${byTopic}

EXAMPLE OUTPUT
${JSON.stringify(EXAMPLE_OUTLINE)}

Reply ONLY with the JSON.`;
}

// Schema gửi cho Ollama, chép từ outline.schema.json rồi sửa 2 điểm:
// 1. Tên vật chỉ được chọn trong danh sách thư viện (enum): LLM không thể bịa vật ngoài thư viện (luật 4).
// 2. Đặt "scene" trước "sentence": Ollama sinh các trường theo thứ tự trong schema, nên LLM chọn vật
//    trước rồi mới viết câu theo đúng các vật đó (tránh câu nói "tree" nhưng danh sách vật là "table").
// Ollama không áp dụng "uniqueItems" khi sinh, nên vật trùng vẫn phải kiểm tra lại sau (CV3.3).
export function buildOutlineFormat(outlineSchema, models) {
  const format = structuredClone(outlineSchema);
  const names = [...new Set(models.map((m) => m.nameEn))];
  const slide = format.properties.slides.items;
  const { title, scene, sentence, vocabulary, ...rest } = slide.properties;
  slide.properties = { title, scene, sentence, vocabulary, ...rest };
  scene.properties.objects.items = { type: 'string', enum: names };
  for (const key of ['subject', 'object', 'object2']) scene.properties.relations.items.properties[key] = { type: 'string', enum: names };
  return format;
}

// Luật theo khối lớp (quyết định 29/11): lớp 1–2 dùng vật quen thuộc, ưu tiên in, on, under
export function gradeGuidance(grade) {
  if (!grade) return null;
  if (grade <= 2) {
    return `Grade ${grade} (very young learners): use only very common objects that small children know (for example cat, dog, ball, apple, book, table, chair, bed, box). Prefer in, on and under, unless the teacher asks for other prepositions.`;
  }
  return `Grade ${grade}: you may use all supported prepositions and any objects in the list.`;
}

// Yêu cầu của giáo viên; grade, slideCount có thể để trống
export function buildUserPrompt({ request, grade, slideCount }) {
  const lines = [`Teacher request: ${request.trim()}`];
  if (grade) lines.push(`Grade: ${grade}`, gradeGuidance(grade));
  if (slideCount) lines.push(`Number of slides: ${slideCount}`);
  return lines.join('\n');
}
