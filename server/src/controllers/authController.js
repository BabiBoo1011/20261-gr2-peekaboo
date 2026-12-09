// API tài khoản (docs/03, mục 2.1; F01, F02). Đăng xuất làm ở client: xoá token (NFR03).
import { parseRegisterBody, parseLoginBody, hashPassword, verifyPassword, signToken, publicUser } from '../services/auth.js';
import { createUser, findUserByEmail } from '../services/users.js';

const validation = (res, error) => res.status(400).json({ error, code: 'VALIDATION_ERROR' });
const session = (user) => ({ token: signToken(user), user: publicUser(user) });

// Đăng ký tài khoản giáo viên; thành công thì đăng nhập luôn
export async function register(req, res) {
  const { input, error } = parseRegisterBody(req.body);
  if (error) return validation(res, error);
  const user = await createUser(req.app.locals.db, {
    email: input.email,
    displayName: input.displayName,
    passwordHash: await hashPassword(input.password),
  });
  if (!user) return res.status(409).json({ error: 'Email đã được đăng ký', code: 'CONFLICT' });
  res.status(201).json(session(user));
}

export async function login(req, res) {
  const { input, error } = parseLoginBody(req.body);
  if (error) return validation(res, error);
  const user = await findUserByEmail(req.app.locals.db, input.email);
  // Luôn so sánh mật khẩu (kể cả khi không có email) và báo chung một câu, không lộ email nào đã đăng ký
  const ok = await verifyPassword(input.password, user?.password_hash);
  if (!user || !ok) {
    req.loginFailed?.(); // đếm lần sai (middlewares/loginLimit.js)
    return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng', code: 'UNAUTHORIZED' });
  }
  if (user.is_locked) return res.status(403).json({ error: 'Tài khoản đã bị khoá', code: 'ACCOUNT_LOCKED' });
  req.loginSucceeded?.();
  res.json(session(user));
}

export function me(req, res) {
  res.json({ user: publicUser(req.user) });
}
