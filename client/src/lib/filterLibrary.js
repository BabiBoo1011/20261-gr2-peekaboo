// Bỏ dấu tiếng Việt để tìm không dấu vẫn khớp: "mèo" → "meo", "đồ chơi" → "do choi"
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')

// Lọc thư viện ngay trên trình duyệt theo tên, thẻ hai thứ tiếng (gõ có dấu hay không dấu đều được)
export function filterLibrary(library, q, topic = null) {
  const f = fold(q.trim())
  return library.filter((m) => (!topic || m.topic === topic)
    && (!f || [m.id, m.nameEn, m.nameVi, ...m.tagsEn, ...m.tagsVi].some((t) => fold(t).includes(f))))
}
