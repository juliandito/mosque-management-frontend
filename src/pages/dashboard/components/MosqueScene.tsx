// Animated hero illustration: people walking along the path and into the mosque. Motion and
// resting positions are in styles/sections/mosque-scene.css. Intended deviation from the Astro
// app (migration doc §9.5).
import type { CSSProperties } from 'react'

interface IWalker {
  id: string
  /** Position in the procession, in quarters of the walk loop (higher = further ahead). */
  slot: number
  /** Resting x when motion is reduced; walkers without one only appear in the animation. */
  restX?: number
  outfit: 'shirt' | 'dress'
  cloth: string
  clothShade: string
  skin: string
  hair: string
  headwear?: 'peci'
  bag?: string
  /** Body scale. The step cycle scales with it, so shorter legs take quicker steps. */
  scale?: number
}

const TROUSERS = '#13201c'
const TROUSERS_FAR = '#0c1613'
const GOLD = '#e2b56c'

const WALKERS: IWalker[] = [
  {
    id: 'mother',
    slot: 0.18,
    outfit: 'dress',
    cloth: '#e9b7a4',
    clothShade: '#d39b88',
    skin: '#f1c9a0',
    hair: '#fbeee6',
  },
  {
    id: 'child',
    slot: 0,
    outfit: 'shirt',
    cloth: '#8fdcc0',
    clothShade: '#6fc2a5',
    skin: '#f1c9a0',
    hair: '#2a1d14',
    headwear: 'peci',
    scale: 0.66,
  },
  {
    id: 'white',
    slot: 1,
    restX: 110,
    outfit: 'shirt',
    cloth: '#ffffff',
    clothShade: '#dbe5e0',
    skin: '#f1c9a0',
    hair: '#2a1d14',
    bag: '#6b4423',
  },
  {
    id: 'blue',
    slot: 2,
    restX: 165,
    outfit: 'shirt',
    cloth: '#cfe6ff',
    clothShade: '#a9c9ea',
    skin: '#e3b488',
    hair: '#1b2724',
    headwear: 'peci',
  },
  {
    id: 'cream',
    slot: 3,
    restX: 212,
    outfit: 'shirt',
    cloth: '#f6e2b3',
    clothShade: '#dcc48c',
    skin: '#f1c9a0',
    hair: '#2a1d14',
    bag: '#6b4423',
  },
]

const STARS: [x: number, y: number][] = [
  [30, 18],
  [90, 40],
  [150, 14],
  [210, 30],
  [70, 70],
  [185, 62],
]

// Joints rotate around their own origin, so each one sits in a translated group.
function Leg({ side, color }: { side: 'near' | 'far'; color: string }) {
  return (
    <g transform="translate(0 -14)">
      <g className={`ms-thigh ms-${side}`}>
        <path d="M0 0V7" stroke={color} strokeWidth="3.6" strokeLinecap="round" />
        <g transform="translate(0 7)">
          <g className={`ms-shin ms-${side}`}>
            <path d="M0 0V5.4" stroke={color} strokeWidth="3" strokeLinecap="round" />
            <path d="M-1.6 7V5.2h2.6q2.6.2 3 1.8z" fill="#3a2a1c" />
          </g>
        </g>
      </g>
    </g>
  )
}

function Arm({
  side,
  color,
  skin,
  bag,
}: {
  side: 'near' | 'far'
  color: string
  skin: string
  bag?: string
}) {
  return (
    <g transform="translate(0 -28.5)">
      <g className={`ms-arm ms-${side}${bag ? ' ms-carry' : ''}`}>
        <circle cx="0" cy="11.6" r="1.5" fill={skin} />
        <path d="M0 0V9.4" stroke={color} strokeWidth="3.4" strokeLinecap="round" />
        {bag && (
          <g transform="translate(0 12) rotate(24)">
            <path d="M-1.8 1.4V0h3.6v1.4" stroke={bag} strokeWidth=".9" fill="none" />
            <rect x="-4.5" y="1.2" width="9" height="6.6" rx="1.4" fill={bag} />
            <path d="M-4.5 3.8h9" stroke="#8d5f36" strokeWidth=".7" />
          </g>
        )}
      </g>
    </g>
  )
}

function Head({ walker }: { walker: IWalker }) {
  if (walker.outfit === 'dress') {
    return (
      <>
        <path
          d="M-6 -36.5a6 6.2 0 0 1 12 0q.2 3.6-1 5.5l2 4.6q-7 3-14 0l1.8-4.6q-1-2-.8-5.5z"
          fill={walker.hair}
        />
        <ellipse cx="2" cy="-36.6" rx="3.3" ry="3.9" fill={walker.skin} />
      </>
    )
  }
  return (
    <>
      <rect x="-1.8" y="-34" width="3.6" height="4" fill={walker.skin} />
      <circle cx="0" cy="-37" r="5.4" fill={walker.skin} />
      <path d="M-5.5 -36.4a5.5 5.6 0 0 1 10.9-1.4q-4 .9-7.4.2-.4 2.2-1.6 2.8z" fill={walker.hair} />
      {walker.headwear === 'peci' && (
        <path d="M-5.5 -38.2l.7-4.2q4.8-1.8 9.6 0l.7 4.2q-5.5-1.3-11 0z" fill="#16211e" />
      )}
    </>
  )
}

function Walker({ walker }: { walker: IWalker }) {
  const { slot, restX, scale = 1, cloth, clothShade, skin, outfit, bag } = walker
  const style = {
    '--ms-slot': slot,
    '--ms-scale': scale,
    ...(restX !== undefined && { '--ms-rest': `${restX}px` }),
  } as CSSProperties
  return (
    <g
      className={restX === undefined ? 'ms-walker ms-moving-only' : 'ms-walker'}
      data-walker={walker.id}
      style={style}
    >
      <g transform={`scale(${scale})`}>
        <ellipse cx="0" cy=".8" rx="9" ry="1.5" fill="#04140e" opacity=".32" />
        <g className="ms-body">
          <Arm side="far" color={clothShade} skin={skin} />
          <Leg side="far" color={TROUSERS_FAR} />
          <Leg side="near" color={TROUSERS} />
          {outfit === 'dress' ? (
            <path d="M-4.6 -31q4.6-1.8 9.2 0l3.2 27q-7.8 2.4-15.6 0z" fill={cloth} />
          ) : (
            <path d="M-5.8 -27.4q.2-4 4-4h3.6q3.8 0 4 4l.5 14q-6.3 1.8-12.6 0z" fill={cloth} />
          )}
          <Head walker={walker} />
          <Arm side="near" color={clothShade} skin={skin} bag={bag} />
        </g>
      </g>
    </g>
  )
}

function Gradients() {
  return (
    <defs>
      <linearGradient id="ms-wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".3" />
        <stop offset="1" stopColor="#fff" stopOpacity=".15" />
      </linearGradient>
      <linearGradient id="ms-dome" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".42" />
        <stop offset="1" stopColor="#fff" stopOpacity=".14" />
      </linearGradient>
      <linearGradient id="ms-light" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={GOLD} />
        <stop offset="1" stopColor="#ffe9bd" />
      </linearGradient>
      <linearGradient id="ms-spill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffe2a8" stopOpacity=".55" />
        <stop offset="1" stopColor="#ffe2a8" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="ms-halo">
        <stop offset="0" stopColor="#ffdf9e" stopOpacity=".3" />
        <stop offset=".55" stopColor="#ffdf9e" stopOpacity=".13" />
        <stop offset="1" stopColor="#ffdf9e" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="ms-path" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="360" y2="0">
        <stop offset="0" stopColor="#fff" stopOpacity="0" />
        <stop offset=".12" stopColor="#fff" />
        <stop offset="1" stopColor="#fff" />
      </linearGradient>
    </defs>
  )
}

function Mosque() {
  return (
    <>
      <circle cx="290" cy="88" r="68" fill="url(#ms-halo)" />
      <g stroke="rgba(255,255,255,.34)" strokeWidth=".9" strokeLinejoin="round">
        <path d="M256 82C256 62 276 57 290 48C304 57 324 62 324 82z" fill="url(#ms-dome)" />
        <rect x="250" y="85" width="80" height="43.5" fill="url(#ms-wall)" />
        <rect x="247" y="81.5" width="86" height="4" rx="1.2" fill="#6f9c8a" />
        <rect x="336.5" y="46" width="9" height="82.5" fill="url(#ms-wall)" />
        <path d="M335 44.5L341 28L347 44.5z" fill="url(#ms-dome)" />
        <rect x="333.5" y="62" width="15" height="3.4" rx="1" fill="#6f9c8a" />
        <rect x="334.5" y="44" width="13" height="2.6" rx=".8" fill="#6f9c8a" />
      </g>
      <path
        d="M290 49C279 59 274 68 273 81M290 49C301 59 306 68 307 81M290 49V81"
        stroke="rgba(255,255,255,.16)"
        strokeWidth=".8"
        fill="none"
      />
      <g fill={GOLD}>
        <rect x="289.4" y="36" width="1.2" height="13" />
        <circle cx="290" cy="41.5" r="1.7" />
        <path d="M293 25.2A5.2 5.2 0 1 0 293 34.8A4.85 4.85 0 0 1 293 25.2z" />
        <circle cx="341" cy="26.4" r="2" />
      </g>
      <path
        d="M277.5 128.5V103a12.5 13.5 0 0 1 25 0v25.5z"
        fill="rgba(255,255,255,.14)"
        stroke="rgba(255,255,255,.34)"
        strokeWidth=".8"
      />
      <g className="ms-windows">
        <path
          d="M258 115.5V104a5 6 0 0 1 10 0v11.5zM312 115.5V104a5 6 0 0 1 10 0v11.5z"
          fill={GOLD}
          opacity=".8"
        />
        <path
          d="M339.6 57v-4a1.4 1.8 0 0 1 2.8 0v4zM339.6 82v-5a1.4 1.8 0 0 1 2.8 0v5z"
          fill={GOLD}
        />
      </g>
      <path
        d="M263 98.5v17M258 107h10M317 98.5v17M312 107h10"
        stroke="#4b6f54"
        strokeWidth=".7"
        opacity=".75"
      />
      <path
        d="M256.6 116h12.8M310.6 116h12.8"
        stroke="rgba(255,255,255,.5)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path d="M280.5 128.5V103.5a9.5 10.5 0 0 1 19 0v25z" fill="url(#ms-light)" />
      <g className="ms-door">
        <path d="M280.5 128.5V103.5a9.5 10.5 0 0 1 19 0v25z" fill="#fff6df" />
        <path d="M280.5 129h19l12 14h-43z" fill="url(#ms-spill)" />
      </g>
    </>
  )
}

export function MosqueScene() {
  return (
    <svg className="mosque-scene" viewBox="0 0 360 150" aria-hidden="true">
      <Gradients />
      {STARS.map(([x, y], index) => (
        <circle
          key={x}
          className="ms-star"
          style={{ animationDelay: `${index * -0.7}s` }}
          cx={x}
          cy={y}
          r={index % 2 ? 1 : 1.4}
          fill="#fff"
        />
      ))}
      <path
        d="M14 128.5Q52 108 96 119Q140 100 186 116Q220 106 250 117V128.5z"
        fill="#fff"
        opacity=".055"
      />
      <path
        d="M40 128.5V117h13v-5l7-5 7 5v16.5zM126 128.5V114h10v-6h12v20.5zM196 128.5v-13l8-5 8 5v13z"
        fill="#fff"
        opacity=".06"
      />
      <Mosque />
      <path d="M0 128.5H360" stroke="url(#ms-path)" strokeWidth="1.5" opacity=".4" />
      <path
        d="M0 134.5H360"
        stroke="url(#ms-path)"
        strokeWidth="1.5"
        strokeDasharray="10 12"
        opacity=".22"
      />
      {WALKERS.map((walker) => (
        <Walker key={walker.id} walker={walker} />
      ))}
    </svg>
  )
}
