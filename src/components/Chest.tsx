// An original treasure chest, closed or open.
export function Chest({ colour = '#1cb0f6', open = false }: { colour?: string; open?: boolean }) {
  return (
    <svg className="chest-art" viewBox="0 0 64 58" width="58" height="53" aria-hidden="true">
      <rect x="6" y="50" width="52" height="6" rx="3" fill="#e5e5e5" />
      {open && (
        <g className="chest-shine">
          <path d="M32 26 14 2M32 26 32 0M32 26 50 2" stroke="#ffe27a" strokeWidth="5" strokeLinecap="round" />
          <path d="m32 8 3 6 6.500.8-4.800 4.500 1.200 6.400L32 22.500l-5.900 3.200 1.200-6.400-4.800-4.500L29 14z" fill="#ffc800" />
        </g>
      )}
      <path d="M6 26h52v22a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z" fill={colour} />
      <path d="M6 26h11v27h-6a5 5 0 0 1-5-5zM47 26h11v22a5 5 0 0 1-5 5h-6z" fill="#ffc800" />
      {open ? <path d="M8 24h48v7H8z" fill="#4b3a2a" /> : (
        <><path d="M12 8h40a6 6 0 0 1 6 6v14H6V14a6 6 0 0 1 6-6z" fill={colour} /><path d="M12 8h5v20H6V14a6 6 0 0 1 6-6zM47 8h5a6 6 0 0 1 6 6v14H47zM6 25h52v6H6z" fill="#ffc800" /></>
      )}
      <circle cx="32" cy={open ? 36 : 29} r="7" fill="#ffc800" /><circle cx="32" cy={open ? 36 : 29} r="3.500" fill="#fff" />
    </svg>
  )
}
