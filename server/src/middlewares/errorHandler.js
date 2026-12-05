// Đường dẫn không tồn tại
export function notFound(req, res) {
  res.status(404).json({ error: 'Không tìm thấy' });
}

// Lỗi chưa được xử lý ở controller: ghi log, trả 500
export function errorHandler(err, req, res, next) {
  // Thân yêu cầu không phải JSON hợp lệ: lỗi của client, không phải của server
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Dữ liệu gửi lên không phải JSON hợp lệ', code: 'VALIDATION_ERROR' });
  console.error(err);
  res.status(500).json({ error: 'Lỗi máy chủ' });
}
