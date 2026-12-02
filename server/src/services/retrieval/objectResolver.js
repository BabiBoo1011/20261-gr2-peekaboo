// Gắn vật trong dàn ý với mô hình trong thư viện (mốc M3, quyết định 3 giai đoạn 4):
// tên vật trùng tên tiếng Anh (hoặc id) của một mô hình thì lấy luôn; không trùng thì dùng tìm kết hợp,
// dưới ngưỡng thì không gắn (modelId = null, slide hiện thẻ chữ thay thế, BR09).

/**
 * models: danh sách mô hình (không gồm mô hình bị ẩn)
 * getSearcher: hàm async trả về bộ tìm kết hợp (createHybridSearcher); chỉ gọi khi có vật không trùng tên,
 *              nên dàn ý bình thường (tên vật lấy từ enum) không cần Ollama hay CSDL cho bước này.
 */
export function createObjectResolver({ models, getSearcher = null }) {
  const byName = new Map();
  for (const m of models) {
    byName.set(m.nameEn.toLowerCase(), m.id);
    byName.set(m.id, m.id);
  }
  let searcher = null;
  return async function resolve(name) {
    const key = name.trim().toLowerCase();
    if (byName.has(key)) return { name, modelId: byName.get(key), how: 'name', score: 1 };
    if (!getSearcher) return { name, modelId: null, how: 'none', score: 0 };
    searcher ??= await getSearcher();
    const { modelId, results } = await searcher.find(name);
    return { name, modelId, how: 'search', score: results[0]?.score ?? 0 };
  };
}

// Gắn mọi vật của dàn ý; trả về mỗi slide một mảng [{ name, modelId, how, score }] theo thứ tự scene.objects
export async function resolveOutline(outline, resolve) {
  const slides = [];
  for (const slide of outline.slides) {
    const objects = [];
    for (const name of slide.scene.objects) objects.push(await resolve(name));
    slides.push(objects);
  }
  return slides;
}
