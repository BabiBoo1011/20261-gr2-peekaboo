// Ghép nghĩa tiếng Việt cho slide (CV3.2a): lấy tên tiếng Việt của vật trong thư viện,
// ghép theo mẫu câu "<vật> ở <vị trí> <vật mốc>." — không dùng bản dịch của LLM.
// Dùng chung cho server (sau khi sinh dàn ý) và client (đổi giới từ trên slide, F35).

export const PREPOSITION_VI = {
  in: 'ở trong',
  on: 'ở trên',
  under: 'ở dưới',
  behind: 'ở phía sau',
  'in front of': 'ở phía trước',
  'next to': 'ở bên cạnh',
  between: 'ở giữa',
};

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Bảng tra tên tiếng Anh → tên tiếng Việt từ danh sách mô hình ({ nameEn, nameVi })
export function buildNameMap(models) {
  return new Map(models.map((m) => [m.nameEn.toLowerCase(), m.nameVi]));
}

// Nghĩa của một từ vựng: tên vật hoặc giới từ; không biết thì trả về null để giáo viên tự điền (F21)
export function wordVi(word, names) {
  const key = word.trim().toLowerCase();
  return names.get(key) ?? PREPOSITION_VI[key] ?? null;
}

// Câu nghĩa của một quan hệ, ví dụ "Con mèo ở dưới cái bàn."; thiếu tên vật thì trả về null
export function sentenceVi(relation, names) {
  const s = wordVi(relation.subject, names);
  const o = wordVi(relation.object, names);
  const place = PREPOSITION_VI[relation.relation];
  if (!s || !o || !place) return null;
  if (relation.relation === 'between') {
    const o2 = relation.object2 && wordVi(relation.object2, names);
    if (!o2) return null;
    return `${capitalize(s)} ${place} ${o} và ${o2}.`;
  }
  return `${capitalize(s)} ${place} ${o}.`;
}

// Nghĩa tiếng Việt cho một slide của dàn ý: { sentenceVi, vocabulary: [{ en, vi }] }
export function slideVi(slide, names) {
  const relation = slide.scene?.relations?.[0];
  return {
    sentenceVi: relation ? sentenceVi(relation, names) : null,
    vocabulary: slide.vocabulary.map((en) => ({ en, vi: wordVi(en, names) })),
  };
}
