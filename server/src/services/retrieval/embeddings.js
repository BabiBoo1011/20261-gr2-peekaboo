// Vector ngữ nghĩa của thư viện mô hình (CV4.2), lưu ở bảng model_embeddings.
// Mỗi mô hình có 2 loại vector để so sánh ở RQ1:
//   name  từ tên đơn lẻ (tên tiếng Anh), ví dụ "school bag"
//   full  từ mô tả đầy đủ: tên tiếng Anh, tên tiếng Việt, thẻ tiếng Anh, thẻ tiếng Việt
export const EMBEDDING_KINDS = ['name', 'full'];

// Đoạn chữ dùng để tạo vector cho một mô hình
export function embeddingText(model, kind) {
  if (kind === 'name') return model.nameEn;
  if (kind === 'full') {
    return [`${model.nameEn}, ${model.nameVi}.`, `${model.tagsEn.join(', ')}.`, `${model.tagsVi.join(', ')}.`].join(' ');
  }
  throw new Error(`Loại vector không hợp lệ: ${kind}`);
}

/**
 * Tạo vector cho cả thư viện. provider: nhà cung cấp LLM (có embed). Gọi một lần cho mỗi loại vector.
 * Trả về các dòng { model_id, kind, embedding_model, vector }
 */
export async function buildEmbeddings(models, { provider, embeddingModel = provider.defaultEmbeddingModel, kinds = EMBEDDING_KINDS }) {
  const rows = [];
  for (const kind of kinds) {
    const texts = models.map((m) => embeddingText(m, kind));
    const vectors = await provider.embed({ texts, model: embeddingModel });
    models.forEach((m, i) => rows.push({ model_id: m.id, kind, embedding_model: embeddingModel, vector: vectors[i] }));
  }
  return rows;
}

// Ghi các dòng vector trong một giao dịch; đã có (cùng mô hình, loại, mô hình embedding) thì ghi đè
export async function saveEmbeddings(rows, pool) {
  const client = await pool.connect();
  try {
    const ids = [...new Set(rows.map((r) => r.model_id))];
    const { rows: found } = await client.query('SELECT id FROM models WHERE id = ANY($1)', [ids]);
    const missing = ids.filter((id) => !found.some((f) => f.id === id));
    if (missing.length) {
      throw new Error(`${missing.length} mô hình chưa có trong bảng models (ví dụ ${missing.slice(0, 3).join(', ')}); chạy npm run import-models trước`);
    }
    await client.query('BEGIN');
    for (const r of rows) {
      await client.query(
        `INSERT INTO model_embeddings (model_id, kind, embedding_model, vector) VALUES ($1, $2, $3, $4)
         ON CONFLICT (model_id, kind, embedding_model) DO UPDATE SET vector = EXCLUDED.vector, created_at = now()`,
        [r.model_id, r.kind, r.embedding_model, r.vector],
      );
    }
    await client.query('COMMIT');
    return rows.length;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Đọc vector của một loại vào bộ nhớ (cho tìm theo ngữ nghĩa, CV4.3): Map id mô hình → Float32Array
export async function loadEmbeddings(db, { kind, embeddingModel }) {
  const { rows } = await db.query(
    'SELECT model_id, vector FROM model_embeddings WHERE kind = $1 AND embedding_model = $2',
    [kind, embeddingModel],
  );
  return new Map(rows.map((r) => [r.model_id, Float32Array.from(r.vector)]));
}
