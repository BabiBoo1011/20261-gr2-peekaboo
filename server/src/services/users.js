// Truy vấn bảng users (CV6.1). db là pool hoặc client của pg; mọi câu SQL có tham số (NFR03).
const COLUMNS = 'id, email, display_name, password_hash, role, is_locked, created_at';

export async function findUserByEmail(db, email) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM users WHERE lower(email) = lower($1)`, [email]);
  return rows[0] ?? null;
}

export async function findUserById(db, id) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

// Tạo tài khoản; email trùng thì trả null (chỉ mục users_email_key không phân biệt hoa thường)
export async function createUser(db, { email, displayName, passwordHash, role = 'TEACHER' }) {
  try {
    const { rows } = await db.query(
      `INSERT INTO users (email, display_name, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      [email, displayName, passwordHash, role],
    );
    return rows[0];
  } catch (err) {
    if (err.code === '23505') return null; // unique_violation
    throw err;
  }
}

// Đặt lại mật khẩu, vai trò, mở khoá (dùng cho lệnh create-admin --reset)
export async function resetUser(db, id, { displayName, passwordHash, role }) {
  const { rows } = await db.query(
    `UPDATE users SET display_name = $2, password_hash = $3, role = $4, is_locked = false WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, displayName, passwordHash, role],
  );
  return rows[0];
}
