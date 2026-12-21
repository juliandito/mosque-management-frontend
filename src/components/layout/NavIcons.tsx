// Bottom-nav icons, verbatim from Astro index.astro.
const svg = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  'aria-hidden': true,
} as const

export function DashboardIcon() {
  return (
    <svg {...svg}>
      <rect x="3" y="3" width="7" height="9" />
      <rect x="14" y="3" width="7" height="5" />
      <rect x="14" y="12" width="7" height="9" />
      <rect x="3" y="16" width="7" height="5" />
    </svg>
  )
}

export function KeuanganIcon() {
  return (
    <svg {...svg}>
      <path d="M4 7h16M4 12h16M4 17h10" />
    </svg>
  )
}

export function KhotibIcon() {
  return (
    <svg {...svg}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </svg>
  )
}

export function InfaqIcon() {
  return (
    <svg {...svg}>
      <path d="M12 21s-7-4.6-9-9.2C1.6 8 4 5 7 5c2 0 3.4 1 5 3 1.6-2 3-3 5-3 3 0 5.4 3 4 6.8C19 16.4 12 21 12 21z" />
    </svg>
  )
}

export function PenggunaIcon() {
  return (
    <svg {...svg}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.4a6.5 6.5 0 0 1 3 5.6" />
    </svg>
  )
}
