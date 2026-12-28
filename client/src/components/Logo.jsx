// Biểu tượng Peekaboo: một ô tròn màu tím → xanh ngọc, đôi mắt ló lên trên mép như đang chơi ú òa
export function LogoMark({ className = 'logo-mark' }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="pk-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7b5cff" />
          <stop offset="1" stopColor="#1fc2b8" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="10" fill="url(#pk-grad)" />
      <ellipse cx="11.5" cy="14" rx="4" ry="4.6" fill="#fff" />
      <ellipse cx="20.5" cy="14" rx="4" ry="4.6" fill="#fff" />
      <circle cx="12.6" cy="15" r="2" fill="#2a2550" />
      <circle cx="21.6" cy="15" r="2" fill="#2a2550" />
      <path d="M5 20.5h22v3a6.5 6.5 0 0 1-6.5 6.5h-9A6.5 6.5 0 0 1 5 23.5z" fill="#ffcb47" />
    </svg>
  )
}

export default function Logo() {
  return <span className="logo"><LogoMark />Peekaboo</span>
}
