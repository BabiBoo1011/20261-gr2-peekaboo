// Nạp thư viện mô hình vào CSDL (CV4.0). Chạy (trong thư mục server): npm run import-models
// Chạy lại mỗi khi catalog.json thay đổi (thêm mô hình, sửa thẻ, đo lại thuộc tính đặt vật).
import { readCatalog, importModels } from '../services/modelImport.js';
import { pool } from '../db/pool.js';

let exitCode = 0;
try {
  const catalog = await readCatalog();
  const r = await importModels(catalog, pool);
  console.log(`✓ Đã nạp ${catalog.length} mô hình: ${r.inserted} mới, ${r.updated} cập nhật.`);
  if (r.notInCatalog.length) {
    console.log(`⚠ ${r.notInCatalog.length} mô hình có trong CSDL nhưng không còn trong catalog.json (không xoá): ${r.notInCatalog.join(', ')}`);
  }
} catch (err) {
  console.error(`✗ Không nạp được thư viện: ${err.message}`);
  exitCode = 1;
} finally {
  await pool.end();
}
process.exit(exitCode);
