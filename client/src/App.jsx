import { useState } from 'react'
import GeneratePage from './pages/GeneratePage.jsx'
import ModelCheckPage from './pages/ModelCheckPage.jsx'

// Hai trang thử trước giai đoạn 6: sinh bài (mốc M4) và kiểm tra thư viện mô hình (CV2.6).
// Các màn hình chính (đăng nhập, danh sách bài giảng, soạn, trình chiếu) thêm ở giai đoạn 6.
const PAGES = [
  ['generate', 'Thử sinh bài', GeneratePage],
  ['models', 'Thư viện mô hình', ModelCheckPage],
]

export default function App() {
  const [page, setPage] = useState('generate')
  const Page = PAGES.find(([key]) => key === page)[2]
  return (
    <div className="app">
      <nav className="tabs">
        <b>Peekaboo</b>
        {PAGES.map(([key, label]) => (
          <button key={key} className={key === page ? 'active' : ''} onClick={() => setPage(key)}>{label}</button>
        ))}
      </nav>
      <Page />
    </div>
  )
}
