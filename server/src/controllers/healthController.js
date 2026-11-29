import { checkDatabase } from '../db/pool.js';
import { getProvider } from '../services/llm/provider.js';

// Kiểm tra từng dịch vụ; một dịch vụ lỗi không làm hỏng cả phản hồi
async function probe(check) {
  try {
    return { ok: true, ...(await check()) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function getHealth(req, res) {
  // Giữ tên trường "ollama" để client hiện tại không phải sửa
  const [database, ollama] = await Promise.all([probe(checkDatabase), probe(() => getProvider().check())]);
  res.json({ server: { ok: true }, database, ollama });
}
