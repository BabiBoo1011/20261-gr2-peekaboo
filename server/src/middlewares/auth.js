// Kiểm tra đăng nhập và phân quyền ở server (CV6.1, NFR03). Mỗi yêu cầu đọc lại tài khoản từ CSDL,
// nên khoá tài khoản hoặc đổi vai trò có hiệu lực ngay, không phải chờ token hết hạn.
import { verifyToken } from '../services/auth.js';
import { findUserById } from '../services/users.js';

const unauthorized = (res) => res.status(401).json({ error: 'Cần đăng nhập', code: 'UNAUTHORIZED' });

export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) return unauthorized(res);
  const id = verifyToken(token);
  if (!id) return unauthorized(res);
  const user = await findUserById(req.app.locals.db, id);
  if (!user) return unauthorized(res);
  if (user.is_locked) return res.status(403).json({ error: 'Tài khoản đã bị khoá', code: 'ACCOUNT_LOCKED' });
  req.user = user;
  next();
}

// Chỉ cho các vai trò được liệt kê; dùng sau requireAuth
export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) return res.status(403).json({ error: 'Không có quyền', code: 'FORBIDDEN' });
  next();
};
