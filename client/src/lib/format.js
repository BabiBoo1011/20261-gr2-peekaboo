// Định dạng hiển thị dùng chung
const TOPIC_VI = { classroom: 'Lớp học', house: 'Nhà cửa', animals: 'Con vật', food: 'Đồ ăn', toys: 'Đồ chơi' }
export const topicVi = (t) => TOPIC_VI[t] ?? t

// "5 phút trước", "hôm qua", hoặc ngày tháng
export function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'vừa xong'
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`
  if (s < 2 * 86400) return 'hôm qua'
  return new Date(iso).toLocaleDateString('vi-VN')
}

export const shareUrl = (code) => `${window.location.origin}/s/${code}`
