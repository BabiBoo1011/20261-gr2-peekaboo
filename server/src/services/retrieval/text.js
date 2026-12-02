// Chuẩn hoá chữ cho tìm theo từ khoá (CV4.1): chữ thường, bỏ dấu câu, số ít,
// bỏ loại từ tiếng Việt ở đầu (cái, con, quả…) và bản không dấu để so với cách gõ không dấu.

// Bỏ dấu tiếng Việt: "con mèo" → "con meo", "đĩa" → "dia"
export function foldDiacritics(s) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

// Danh từ số nhiều tiếng Anh bất quy tắc và những từ luật chung đoán sai
const IRREGULAR = {
  mice: 'mouse', children: 'child', people: 'person', men: 'man', women: 'woman',
  feet: 'foot', teeth: 'tooth', geese: 'goose', knives: 'knife', leaves: 'leaf',
  shelves: 'shelf', wolves: 'wolf', loaves: 'loaf',
  tomatoes: 'tomato', potatoes: 'potato', mangoes: 'mango',
};

// Đưa một từ tiếng Anh về số ít bằng luật đơn giản (-ies, -es, -s); từ ngắn và -ss, -us, -is giữ nguyên
export function singular(word) {
  if (IRREGULAR[word]) return IRREGULAR[word];
  if (word.length <= 3 || !/^[a-z]+$/.test(word)) return word;
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (/(ch|sh|ss|x|z)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
  return word;
}

// Từ không mang nghĩa khi tìm (cả hai phía: câu tìm và tên, thẻ của mô hình)
const STOPWORDS = new Set([
  'a', 'an', 'the', 'of', 'to', 'for', 'with', 'and', 'that', 'this', 'my', 'our', 'some', 'is', 'are',
  'để', 'của', 'và', 'khi', 'những', 'các', 'một',
]);

// Loại từ tiếng Việt đứng trước danh từ: "cái bàn" → "bàn", "con mèo" → "mèo"
const CLASSIFIERS = new Set(['cái', 'con', 'chiếc', 'quả', 'trái', 'củ', 'chùm', 'lát', 'cây', 'tấm', 'quyển', 'cuốn']);
const CLASSIFIERS_FOLDED = new Set([...CLASSIFIERS].map(foldDiacritics));

/**
 * Chuẩn hoá một cụm từ, trả về:
 *   tokens   các từ (giữ dấu), đã về số ít, bỏ từ thừa và loại từ đầu cụm
 *   folded   như tokens nhưng bỏ dấu
 *   accented cụm từ gốc có dấu tiếng Việt hay không
 */
export function analyze(text) {
  const clean = text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  let tokens = clean.split(' ').filter((t) => t && !STOPWORDS.has(t)).map(singular);
  // Bỏ loại từ ở đầu nếu sau đó vẫn còn từ ("cái bàn" → "bàn", "cây kem" → "kem"; "cái" đứng một mình thì giữ)
  if (tokens.length > 1 && (CLASSIFIERS.has(tokens[0]) || CLASSIFIERS_FOLDED.has(tokens[0]))) tokens = tokens.slice(1);
  return {
    tokens,
    folded: tokens.map(foldDiacritics),
    accented: foldDiacritics(clean) !== clean,
  };
}
