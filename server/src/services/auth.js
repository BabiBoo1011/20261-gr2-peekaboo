// Xác thực tài khoản (CV6.1, F01, F02, NFR03): kiểm tra dữ liệu đăng ký, đăng nhập; băm mật khẩu bằng
// bcrypt (thư viện bcryptjs, thuần JavaScript); tạo và kiểm tra JWT hết hạn sau 7 ngày (docs/03, mục 1).
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config.js';

export const MIN_PASSWORD = 8; // BR12
const MAX_PASSWORD = 72; // bcrypt chỉ dùng 72 byte đầu
const BCRYPT_ROUNDS = 10;
const TOKEN_TTL = '7d';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Email lưu và so sánh dạng chữ thường, bỏ khoảng trắng hai đầu
export const normalizeEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

export function checkPassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) return `Mật khẩu phải có ít nhất ${MIN_PASSWORD} ký tự`;
  if (Buffer.byteLength(password) > MAX_PASSWORD) return `Mật khẩu tối đa ${MAX_PASSWORD} byte`;
  return null;
}

// Kiểm tra dữ liệu đăng ký; trả về { input } hoặc { error }
export function parseRegisterBody(body = {}) {
  const email = normalizeEmail(body.email);
  if (!EMAIL_RE.test(email) || email.length > 254) return { error: 'Email không hợp lệ' };
  const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
  if (!displayName) return { error: 'Cần nhập tên hiển thị' };
  if (displayName.length > 100) return { error: 'Tên hiển thị tối đa 100 ký tự' };
  const error = checkPassword(body.password);
  if (error) return { error };
  return { input: { email, displayName, password: body.password } };
}

export function parseLoginBody(body = {}) {
  const email = normalizeEmail(body.email);
  if (!email || typeof body.password !== 'string' || !body.password) return { error: 'Cần nhập email và mật khẩu' };
  return { input: { email, password: body.password } };
}

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);

// Băm sẵn một mật khẩu giả: email không tồn tại vẫn tốn thời gian so sánh như email có thật,
// để không đoán được email nào đã đăng ký qua thời gian phản hồi
const DUMMY_HASH = bcrypt.hashSync('peekaboo-dummy-password', BCRYPT_ROUNDS);
export const verifyPassword = (password, hash) => bcrypt.compare(password, hash ?? DUMMY_HASH);

function secret() {
  if (!JWT_SECRET) throw new Error('Chưa đặt JWT_SECRET trong server/.env');
  return JWT_SECRET;
}

export const signToken = (user) => jwt.sign({ role: user.role }, secret(), { subject: String(user.id), expiresIn: TOKEN_TTL });

// Trả về id người dùng trong token, hoặc null nếu token sai, hết hạn
export function verifyToken(token) {
  try {
    const { sub } = jwt.verify(token, secret(), { algorithms: ['HS256'] });
    return /^\d+$/.test(sub) ? Number(sub) : null;
  } catch {
    return null;
  }
}

// Thông tin tài khoản trả cho client (không có mật khẩu)
export const publicUser = (u) => ({ id: Number(u.id), email: u.email, displayName: u.display_name, role: u.role });
