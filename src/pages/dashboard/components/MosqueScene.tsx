// Animated hero illustration, verbatim from DashboardSection.astro.
export function MosqueScene() {
  return (
    <svg className="mosque-scene" viewBox="0 0 360 150" aria-hidden="true">
      <circle className="tw" style={{ animationDelay: '0s' }} cx="30" cy="18" r="1.3" fill="#fff" />
      <circle
        className="tw"
        style={{ animationDelay: '.7s' }}
        cx="90"
        cy="40"
        r="1.3"
        fill="#fff"
      />
      <circle
        className="tw"
        style={{ animationDelay: '1.4s' }}
        cx="150"
        cy="14"
        r="1.3"
        fill="#fff"
      />
      <circle
        className="tw"
        style={{ animationDelay: '2.1s' }}
        cx="210"
        cy="30"
        r="1.3"
        fill="#fff"
      />
      <circle
        className="tw"
        style={{ animationDelay: '2.8s' }}
        cx="70"
        cy="70"
        r="1.3"
        fill="#fff"
      />
      <circle
        className="tw"
        style={{ animationDelay: '3.5s' }}
        cx="185"
        cy="62"
        r="1.3"
        fill="#fff"
      />
      <g stroke="rgba(255,255,255,.3)" strokeWidth="1" fill="rgba(255,255,255,.15)">
        <rect x="250" y="84" width="80" height="44" />
        <path d="M256 84Q290 26 324 84z" />
        <rect x="336" y="44" width="10" height="84" />
        <path d="M334 44L341 28L348 44z" />
      </g>
      <g fill="#e2b56c">
        <path d="M290 19a5 5 0 1 0 4 8 4 4 0 1 1-4-8z" />
        <rect x="289.4" y="25" width="1.2" height="10" />
        <circle cx="341" cy="25" r="2.2" />
      </g>
      <path className="dr" d="M283 128v-18a7 7 0 0 1 14 0v18z" fill="#e2b56c" />
      <path
        className="dr"
        d="M259 112v-7a4 4 0 0 1 8 0v7zM313 112v-7a4 4 0 0 1 8 0v7z"
        fill="#e2b56c"
        opacity=".7"
      />
      <line
        x1="0"
        y1="128.5"
        x2="360"
        y2="128.5"
        stroke="rgba(255,255,255,.35)"
        strokeWidth="1.5"
      />
      <path
        className="gd"
        d="M0 134h360"
        stroke="rgba(255,255,255,.2)"
        strokeWidth="1.5"
        strokeDasharray="10 12"
        fill="none"
      />
      <g className="wk w1">
        <g className="bd">
          <rect x="-6" y="-31" width="12" height="19" rx="4" fill="#fff" />
          <circle cx="0" cy="-37" r="5.5" fill="#f1c9a0" />
          <path d="M-5.5 -38a5.5 5.5 0 0 1 11 0z" fill="#2a1d14" />
          <rect x="5" y="-19" width="9" height="7" rx="1.5" fill="#6b4423" />
        </g>
        <g transform="translate(0,-12)">
          <line
            className="lg1"
            x1="0"
            y1="0"
            x2="0"
            y2="12"
            stroke="#13201c"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <line
            className="lg2"
            x1="0"
            y1="0"
            x2="0"
            y2="12"
            stroke="#13201c"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      </g>
      <g className="wk w2">
        <g className="bd">
          <rect x="-6" y="-31" width="12" height="19" rx="4" fill="#cfe6ff" />
          <circle cx="0" cy="-37" r="5.5" fill="#f1c9a0" />
          <path d="M-5.5 -37a5.5 5.5 0 0 1 11 0z" fill="#1b2724" />
          <rect x="4" y="-27" width="3.4" height="11" rx="1.6" fill="#cfe6ff" />
        </g>
        <g transform="translate(0,-12)">
          <line
            className="lg1"
            x1="0"
            y1="0"
            x2="0"
            y2="12"
            stroke="#13201c"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <line
            className="lg2"
            x1="0"
            y1="0"
            x2="0"
            y2="12"
            stroke="#13201c"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      </g>
      <g className="wk w3">
        <g className="bd">
          <rect x="-6" y="-31" width="12" height="19" rx="4" fill="#f6e2b3" />
          <circle cx="0" cy="-37" r="5.5" fill="#f1c9a0" />
          <path d="M-5.5 -38a5.5 5.5 0 0 1 11 0z" fill="#2a1d14" />
          <rect x="5" y="-19" width="9" height="7" rx="1.5" fill="#6b4423" />
        </g>
        <g transform="translate(0,-12)">
          <line
            className="lg1"
            x1="0"
            y1="0"
            x2="0"
            y2="12"
            stroke="#13201c"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <line
            className="lg2"
            x1="0"
            y1="0"
            x2="0"
            y2="12"
            stroke="#13201c"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  )
}
