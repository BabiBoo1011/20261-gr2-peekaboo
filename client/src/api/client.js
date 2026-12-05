// Các hàm gọi backend (docs/03). Token đăng nhập (JWT) giữ trong localStorage và gửi kèm mọi yêu cầu.
const TOKEN_KEY = 'peekaboo.token'

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Trình duyệt chặn localStorage: vẫn dùng được đến khi tải lại trang
  }
}

// Lỗi từ server, kèm mã HTTP và code (UNAUTHORIZED, ACCOUNT_LOCKED, NOT_FOUND…)
export class ApiError extends Error {
  constructor(message, status, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

// Token hết hạn hoặc tài khoản bị khoá giữa chừng: báo cho AuthProvider để đưa về trang đăng nhập
export const AUTH_EXPIRED = 'peekaboo:auth-expired'

// body: đối tượng (gửi JSON), FormData hoặc Blob (gửi nguyên)
async function request(method, url, body) {
  const token = getToken()
  const isJson = body !== undefined && !(body instanceof FormData) && !(body instanceof Blob)
  let res
  try {
    res = await fetch(url, {
      method,
      headers: {
        ...(isJson && { 'Content-Type': 'application/json' }),
        ...(body instanceof Blob && { 'Content-Type': body.type }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: isJson ? JSON.stringify(body) : body,
    })
  } catch {
    throw new ApiError('Không kết nối được server', 0, 'NETWORK')
  }
  const data = res.status === 204 ? null : await res.json().catch(() => ({}))
  if (!res.ok) {
    if (token && (data.code === 'UNAUTHORIZED' || data.code === 'ACCOUNT_LOCKED')) {
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED, { detail: data.error }))
    }
    throw new ApiError(data?.error ?? `Server trả lỗi ${res.status}`, res.status, data?.code)
  }
  return data
}

const query = (params) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ''))
  return q.size ? `?${q}` : ''
}

// Tài khoản (F01, F02); đăng ký và đăng nhập trả về { token, user }
export const register = ({ email, displayName, password }) => request('POST', '/api/auth/register', { email, displayName, password })
export const login = ({ email, password }) => request('POST', '/api/auth/login', { email, password })
export const getMe = () => request('GET', '/api/auth/me')
export const getHealth = () => request('GET', '/api/health')

// Thư viện mô hình (F41, F23)
export const getModels = ({ topic, q } = {}) => request('GET', `/api/models${query({ topic, q })}`)
export const searchModels = (q) => request('GET', `/api/models/search${query({ q })}`)

// Sinh bài giảng chạy nền (F10–F14); xong thì kết quả có lessonId
export const startGeneration = ({ request: text, grade, slideCount }) =>
  request('POST', '/api/lessons/generate', { request: text, grade: Number(grade), slideCount: Number(slideCount) })
export const getGenerationJob = (jobId) => request('GET', `/api/generation-jobs/${jobId}`)

// Bài giảng và slide (F20–F25, F31)
export const listLessons = (q) => request('GET', `/api/lessons${query({ q })}`)
export const getLesson = (id) => request('GET', `/api/lessons/${id}`)
export const patchLesson = (id, fields) => request('PATCH', `/api/lessons/${id}`, fields)
export const deleteLesson = (id) => request('DELETE', `/api/lessons/${id}`)
export const setShare = (id, enabled) => request('PUT', `/api/lessons/${id}/share`, { enabled })
export const addSlide = (id, body) => request('POST', `/api/lessons/${id}/slides`, body)
export const patchSlide = (id, slideId, fields) => request('PATCH', `/api/lessons/${id}/slides/${slideId}`, fields)
export const deleteSlide = (id, slideId) => request('DELETE', `/api/lessons/${id}/slides/${slideId}`)
export const reorderSlides = (id, slideIds) => request('PUT', `/api/lessons/${id}/slides/order`, { slideIds })

// Khách xem bài giảng được chia sẻ (F32)
export const getShared = (code) => request('GET', `/api/shared/${encodeURIComponent(code)}`)

// Quản trị thư viện (F40, F42)
export const uploadModel = (form) => request('POST', '/api/admin/models', form)
export const patchModel = (id, fields) => request('PATCH', `/api/admin/models/${id}`, fields)
export const putPreview = (id, png) => request('PUT', `/api/admin/models/${id}/preview`, png)
