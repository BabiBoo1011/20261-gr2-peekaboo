// Các hàm gọi backend
async function getJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} trả lỗi ${res.status}`)
  return res.json()
}

export const getHealth = () => getJson('/api/health')
export const getModels = () => getJson('/api/models')

// Gửi mô tả để sinh bài giảng chạy nền; trả về { jobId }
export async function startGeneration({ request, grade, slideCount }) {
  const res = await fetch('/api/lessons/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ request, grade: Number(grade), slideCount: Number(slideCount) }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error ?? `Server trả lỗi ${res.status}`)
  return body
}
export const getGenerationJob = (jobId) => getJson(`/api/generation-jobs/${jobId}`)
