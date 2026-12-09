// Giới hạn đăng nhập sai (giai đoạn 7): khi mở ứng dụng ra Internet qua đường hầm (docs/08, mục 5.2),
// chặn dò mật khẩu. Đếm theo email + địa chỉ máy (qua đường hầm Cloudflare là header CF-Connecting-IP);
// sai quá MAX_FAILS lần trong WINDOW_MS thì từ chối với 429 đến khi hết khoảng thời gian. Chỉ giữ trong bộ nhớ.
import { normalizeEmail } from '../services/auth.js';

export const MAX_FAILS = 5;
export const WINDOW_MS = 15 * 60 * 1000;

export function createLoginLimiter({ now = Date.now } = {}) {
  const fails = new Map(); // khoá → { count, until }

  const keyOf = (req) => `${normalizeEmail(req.body?.email)}|${req.get('cf-connecting-ip') ?? req.ip}`;

  function blocked(req) {
    const f = fails.get(keyOf(req));
    if (!f) return 0;
    if (now() > f.until) {
      fails.delete(keyOf(req));
      return 0;
    }
    return f.count >= MAX_FAILS ? Math.ceil((f.until - now()) / 60000) : 0;
  }

  // Gắn vào trước controller đăng nhập; controller gọi req.loginFailed() / req.loginSucceeded()
  function middleware(req, res, next) {
    const minutes = blocked(req);
    if (minutes) {
      return res.status(429).json({ error: `Đăng nhập sai quá nhiều lần, hãy thử lại sau ${minutes} phút`, code: 'TOO_MANY_REQUESTS' });
    }
    const key = keyOf(req);
    req.loginFailed = () => {
      const f = fails.get(key) ?? { count: 0, until: now() + WINDOW_MS };
      f.count += 1;
      fails.set(key, f);
    };
    req.loginSucceeded = () => fails.delete(key);
    // Dọn các khoá đã hết hạn để bộ nhớ không lớn dần
    if (fails.size > 1000) for (const [k, f] of fails) if (now() > f.until) fails.delete(k);
    next();
  }
  return middleware;
}

export const loginLimit = createLoginLimiter();
