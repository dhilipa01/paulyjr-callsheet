import type { ReactNode } from 'react'

// Decorative icons: the control that holds one always carries a text label or an accessible name.
function Svg({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      className={className ?? 'ed-icon'}
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export const ChevronIcon = ({ up = false }: { up?: boolean }) => (
  <Svg className={up ? 'ed-icon ed-icon--chevron ed-icon--up' : 'ed-icon ed-icon--chevron'}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
)
export const ArrowUpIcon = () => (
  <Svg>
    <path d="m6 15 6-6 6 6" />
  </Svg>
)
export const ArrowDownIcon = () => (
  <Svg>
    <path d="m6 9 6 6 6-6" />
  </Svg>
)
export const PlusIcon = () => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
)
export const TrashIcon = () => (
  <Svg>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </Svg>
)
export const EyeIcon = () => (
  <Svg>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
)
export const EyeOffIcon = () => (
  <Svg>
    <path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.5 6.5A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </Svg>
)
export const UndoIcon = () => (
  <Svg>
    <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
  </Svg>
)
export const GripIcon = () => (
  <Svg>
    <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" strokeWidth="3" />
  </Svg>
)
