// API quản trị thư viện (docs/03, mục 2.7; F40, F42). Chỉ quản trị viên.
import multer from 'multer';
import { getProvider } from '../services/llm/provider.js';
import { getLibraryModel } from '../services/modelLibrary.js';
import {
  MAX_GLB_BYTES, parseModelInfo, parseUploadOptions, importUploadedModel, updateModelInfo, savePreview,
} from '../services/modelUpload.js';

const invalid = (res, error) => res.status(400).json({ error, code: 'VALIDATION_ERROR' });

// Nhận một tệp "file" (multipart/form-data) giữ trong bộ nhớ, tối đa 2 MB (NFR02)
const receive = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_GLB_BYTES, files: 1, fields: 30 } }).single('file');

export function uploadFile(req, res, next) {
  receive(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return invalid(res, 'Tệp mô hình phải dưới 2 MB');
    if (err instanceof multer.MulterError) return invalid(res, `Dữ liệu tải lên không hợp lệ (${err.code})`);
    next(err);
  });
}

// Lỗi do tệp người dùng gửi (đọc không được, không có lưới…) → 400; còn lại là lỗi máy chủ
const isFileError = (err) => /glb|lưới|kích thước|2 MB/.test(err.message);

// Tải mô hình mới lên (F40)
export async function createModel(req, res) {
  if (!req.file) return invalid(res, 'Cần chọn tệp .glb');
  if (!/\.glb$/i.test(req.file.originalname)) return invalid(res, 'Chỉ nhận tệp .glb');
  const info = parseModelInfo(req.body);
  if (info.error) return invalid(res, info.error);
  const options = parseUploadOptions(req.body);
  if (options.error) return invalid(res, options.error);
  try {
    const result = await importUploadedModel(req.app.locals.db, getProvider(), { buffer: req.file.buffer, info: info.input, options: options.input });
    res.status(201).json(result);
  } catch (err) {
    if (err.code === 'CONFLICT') return res.status(409).json({ error: err.message, code: 'CONFLICT' });
    if (isFileError(err)) return invalid(res, err.message);
    throw err;
  }
}

// Sửa thông tin, ẩn hoặc hiện mô hình (F42, BR08)
export async function patchModel(req, res) {
  const { input, error } = parseModelInfo(req.body, { partial: true });
  if (error) return invalid(res, error);
  const result = await updateModelInfo(req.app.locals.db, getProvider(), String(req.params.id), input);
  if (!result) return res.status(404).json({ error: 'Không tìm thấy mô hình', code: 'NOT_FOUND' });
  res.json(result);
}

// Ảnh xem trước (PNG) do trình duyệt vẽ sau khi tải mô hình lên
export async function putPreview(req, res) {
  const id = String(req.params.id);
  if (!(await getLibraryModel(req.app.locals.db, id))) return res.status(404).json({ error: 'Không tìm thấy mô hình', code: 'NOT_FOUND' });
  const png = req.body;
  if (!Buffer.isBuffer(png) || png.length < 8 || png.readUInt32BE(0) !== 0x89504e47) return invalid(res, 'Cần ảnh PNG');
  await savePreview(id, png);
  res.status(204).end();
}
