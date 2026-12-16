// Port of `buttonIcons`/`setButtonContent` (Astro scripts/management.ts).
const PATHS = {
  check: ['m5 12.5 4.5 4.5L19 7.5'],
  close: ['m6 6 12 12M18 6 6 18'],
  download: ['M12 4v11', 'm7 10 5 5 5-5', 'M5 20h14'],
  refresh: ['M20 11a8 8 0 1 0-1.8 6.4', 'M20 4v7h-7'],
  save: ['M5 4h11l3 3v13H5z', 'M8 4v5h7V4', 'M8 15h8v5H8z'],
} as const

export function ButtonIcon({ icon }: { icon: keyof typeof PATHS }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="button-icon"
    >
      {PATHS[icon].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
