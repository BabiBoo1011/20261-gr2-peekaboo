// Biểu tượng nét tròn cho cột công cụ của màn hình soạn (vẽ bằng SVG, không cần tải phông biểu tượng)
const Svg = ({ children }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

// Thư viện: các ô mô hình
export const IconLibrary = () => (
  <Svg>
    <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
    <circle cx="17" cy="17" r="3.5" />
  </Svg>
)

// Vật trong cảnh: khối hộp 3D
export const IconObjects = () => (
  <Svg>
    <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" />
    <path d="M4 7.5 12 12l8-4.5M12 12v9" />
  </Svg>
)

// Nội dung chữ
export const IconText = () => (
  <Svg>
    <path d="M5 6.5V5h14v1.5M12 5v14M9 19h6" />
  </Svg>
)
