// Line icons of the management dialog: buttons, settings tabs and category groups.
const PATHS = {
  check: ['m5 12.5 4.5 4.5L19 7.5'],
  close: ['m6 6 12 12M18 6 6 18'],
  download: ['M12 4v11', 'm7 10 5 5 5-5', 'M5 20h14'],
  refresh: ['M20 11a8 8 0 1 0-1.8 6.4', 'M20 4v7h-7'],
  save: ['M5 4h11l3 3v13H5z', 'M8 4v5h7V4', 'M8 15h8v5H8z'],
  mosque: ['M5 21v-8a7 7 0 0 1 14 0v8', 'M3 21h18', 'M12 6V3', 'M10 21v-4a2 2 0 0 1 4 0v4'],
  clock: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 7.5V12l3 2'],
  tag: ['M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5z', 'M8.5 8.5h.01'],
  in: ['M17 7 7 17', 'M15 17H7V9'],
  out: ['M7 17 17 7', 'M9 7h8v8'],
  both: ['M8 20V4', 'M4 8l4-4 4 4', 'M16 4v16', 'm12 16 4 4 4-4'],
} as const

export type TButtonIcon = keyof typeof PATHS

export function ButtonIcon({ icon }: { icon: TButtonIcon }) {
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
