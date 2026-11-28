const PICTOGRAMS = {
  book: (
    <>
      <path d="M3 5h7a3 3 0 0 1 2 2 3 3 0 0 1 2-2h7v14h-7a3 3 0 0 0-2 2 3 3 0 0 0-2-2H3z M12 7v14" />
    </>
  ),
  steps: (
    <>
      <rect x="4" y="3" width="16" height="5" rx="1" />
      <rect x="4" y="10" width="16" height="5" rx="1" />
      <rect x="4" y="17" width="16" height="5" rx="1" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  matrix: (
    <>
      <rect x="3" y="3" width="8" height="8" rx="1" />
      <rect x="13" y="3" width="8" height="8" rx="1" />
      <rect x="3" y="13" width="8" height="8" rx="1" />
      <rect x="13" y="13" width="8" height="8" rx="1" />
    </>
  ),
  tablet: (
    <>
      <rect fill="#ead482" height="54" rx="10" width="20" x="22" y="5" />
      <text fill="#333" fontSize="8" stroke="none" textAnchor="middle" x="32" y="35">alza 18</text>
    </>
  ),
  document: (
    <>
      <rect fill="#fff" height="50" rx="5" width="34" x="15" y="7" />
      <path d="M23 20h18M23 29h18M23 38h14M23 47h10" stroke="#4284a8" />
    </>
  ),
  brain: (
    <>
      <path d="M32 12C20 1 9 10 12 20 0 24 5 40 14 42 10 55 27 61 32 50 37 61 54 55 50 42 59 40 64 24 52 20 55 10 44 1 32 12Z" fill="#d6c7ed" />
      <path d="M32 12v38M12 20l10 5M52 20l-10 5M14 42l9-6M50 42l-9-6" />
    </>
  ),
  person: (
    <>
      <circle cx="32" cy="14" fill="#eac2a3" r="10" />
      <path d="M13 57V43q0-17 19-17t19 17v14Z" fill="#83c6b5" />
      <path d="M23 44v13M41 44v13" />
    </>
  ),
  doctor: (
    <>
      <circle cx="32" cy="14" fill="#eac2a3" r="10" />
      <path d="M12 58V43q0-17 20-17t20 17v15Z" fill="#fff" />
      <path d="M21 30v10q0 8 8 8t8-8V30M37 47h9v-8" stroke="#297e91" />
      <circle cx="46" cy="38" fill="#79c9ec" r="3" />
    </>
  ),
  time: (
    <>
      <circle cx="32" cy="32" fill="#fff1cf" r="25" />
      <path d="M32 13v19l13 8" />
      <circle cx="32" cy="32" fill="#263135" r="2" />
    </>
  ),
  warning: (
    <>
      <path d="M32 5 60 55H4Z" fill="#ffd98b" />
      <path d="M32 22v15m0 9v1" stroke="#963e28" strokeWidth="5" />
    </>
  ),
  vision: (
    <>
      <path d="M4 32Q32 0 60 32Q32 64 4 32Z" fill="#fff" />
      <circle cx="32" cy="32" fill="#80c3dc" r="13" />
      <circle cx="32" cy="32" fill="#263135" r="5" />
    </>
  ),
  heart: (
    <>
      <path d="M32 55 8 30C-5 12 19 1 32 17 45 1 69 12 56 30Z" fill="#ef9c99" />
      <path d="M6 32h14l6-10 9 20 6-10h16" stroke="#a32a27" />
    </>
  ),
  package: (
    <>
      <path d="M9 20h46v36H9z" fill="#bde0df" />
      <path d="M9 20l8-12h30l8 12M24 20v14h16V20M20 45h24" />
    </>
  ),
  noAlcohol: (
    <>
      <path d="M19 8h26l3 17q0 13-16 13T16 25Z" fill="#fff" />
      <path d="M17 24h30q0 14-15 14T17 24" fill="#b75b76" />
      <path d="M32 38v17M21 54h22" />
      <circle cx="32" cy="32" r="29" stroke="#a32a27" />
      <path d="M11 11l42 42" stroke="#a32a27" strokeWidth="4" />
    </>
  ),
  pregnancy: (
    <>
      <circle cx="28" cy="10" fill="#eac2a3" r="8" />
      <path d="M20 20q18-7 19 10 19 3 15 17H18Z" fill="#d4b7e9" />
      <path d="M23 47v12M42 47v12" />
    </>
  ),
  lab: (
    <>
      <path d="M23 6h18M26 6v19L11 52q-2 6 6 6h30q8 0 6-6L38 25V6" fill="#fff" />
      <path d="M19 39h26l8 14q1 5-6 5H17q-7 0-6-5Z" fill="#a4cce9" />
    </>
  ),
  car: (
    <>
      <path d="M8 27l7-17h34l7 17v23H8Z" fill="#8ec2e8" />
      <path d="M15 27l5-11h24l5 11Z" fill="#fff" />
      <circle cx="17" cy="50" fill="#44515a" r="7" />
      <circle cx="47" cy="50" fill="#44515a" r="7" />
    </>
  ),
  water: (
    <>
      <path d="M14 8h36l-6 48H20z" fill="white" />
      <path d="M18 29q14 7 28 0l-3 25H21z" fill="#79c9ec" stroke="#3284b3" />
    </>
  ),
  noTablet: (
    <>
      <rect fill="#ead482" height="54" rx="10" width="20" x="22" y="5" />
      <text fill="#333" fontSize="8" stroke="none" textAnchor="middle" x="32" y="35">alza 18</text>
      <circle cx="32" cy="32" r="29" stroke="#a32a27" />
      <path d="M11 11l42 42" stroke="#a32a27" strokeWidth="4" />
    </>
  ),
  meal: (
    <>
      <circle cx="33" cy="32" fill="#fff" r="22" />
      <circle cx="33" cy="32" fill="#e1eee7" r="14" />
      <path d="M5 9v19m5-19v19M7 28v28M59 9q-8 13 0 23v24" />
    </>
  ),
  information: (
    <>
      <rect fill="#e2effb" height="50" rx="6" width="40" x="12" y="7" />
      <path d="M21 17h22M21 24h15" />
      <circle cx="34" cy="39" fill="#8bc7eb" r="11" />
      <path d="M34 38v7M34 32v1" stroke="#174e75" strokeWidth="3" />
    </>
  ),
  alert: (
    <>
      <path d="M32 6 59 53H5Z" fill="#ffd7b5" stroke="#a63730" />
      <path d="M32 21v17M32 44v1" stroke="#a63730" strokeWidth="5" />
    </>
  ),
  mood: (
    <>
      <circle cx="18" cy="30" fill="#f7d780" r="15" />
      <circle cx="46" cy="30" fill="#a9d5e8" r="15" />
      <path d="M11 26h1m11 0h1m15 0h1m11 0h1M11 34q7 8 14 0M39 39q7-8 14 0" />
      <path d="M19 9h24l-5-5m5 5-5 5M45 53H21l5-5m-5 5 5 5" stroke="#7560a0" />
    </>
  ),
  mentalHealth: (
    <>
      <circle cx="32" cy="23" fill="#f4c9a8" r="13" />
      <path d="M12 59v-8q0-15 20-15t20 15v8" fill="#a9d5e8" />
      <path d="M26 22h1m10 0h1" strokeWidth="3" />
      <path d="M40 3h17q5 0 5 5v15q0 5-5 5h-8l-8 7v-7h-1q-5 0-5-5V8q0-5 5-5Z" fill="#e5d9f7" />
      <path d="M42 12q4-5 7 0 3-5 7 0-1 6-7 10-6-4-7-10" fill="#e79a99" />
      <path d="M26 30q6-5 12 0" />
    </>
  ),
  hallucinations: (
    <>
      <path d="M4 23Q18 5 32 23 18 41 4 23Z" fill="#fff" />
      <circle cx="18" cy="23" fill="#80c3dc" r="6" />
      <path d="M45 39c-12-4-12-22-1-26 15-5 20 11 11 20-5 5-2 12-10 12" fill="#f4c9a8" />
      <path d="M43 23q8-9 9 1l-4 6" />
      <path d="M10 51q6-9 12 0t12 0" stroke="#8160a6" />
    </>
  ),
  agitation: (
    <>
      <circle cx="32" cy="10" fill="#f4c9a8" r="7" />
      <path d="M25 21h14l4 20H21Z" fill="#a9d5e8" />
      <path d="M25 23 13 37m26-14 12 14M26 41l-4 18m16-18 4 18" strokeWidth="5" />
      <path d="M3 27l5-5m-3 15 7-2M54 24l6 5m-7 10 7 2" stroke="#d28b29" />
      <path d="M40 3h17q5 0 5 5v15q0 5-5 5h-8l-8 7v-7h-1q-5 0-5-5V8q0-5 5-5Z" fill="#e5d9f7" />
      <path d="M42 12h12m-12 6h8" />
    </>
  ),
  allergy: (
    <>
      <circle cx="23" cy="23" fill="#f4c9a8" r="17" />
      <path d="M14 19h1m15 0h1" strokeWidth="3" />
      <ellipse cx="23" cy="31" fill="#dd7777" rx="8" ry="4" />
      <g fill="#c84949" stroke="none">
        <circle cx="12" cy="25" r="2.5" />
        <circle cx="33" cy="26" r="2.5" />
        <circle cx="14" cy="32" r="2" />
      </g>
      <path d="M44 27c-9 0-13 22-8 28 4 5 12-1 12-7V29m2-2c9 0 13 22 8 28-4 5-8-1-8-7V29" fill="#ef9c99" />
    </>
  ),
  seizure: (
    <>
      <circle cx="32" cy="10" fill="#f4c9a8" r="7" />
      <path d="M25 21h14l4 20H21Z" fill="#a9d5e8" />
      <path d="M25 23 13 37m26-14 12 14M26 41l-4 18m16-18 4 18" strokeWidth="5" />
      <path d="M8 6 3 17h8l-5 10M52 4l-6 12h9l-6 11M5 43l7 5m40-5 7 5" stroke="#d28b29" strokeWidth="3" />
    </>
  ),
  heartSymptoms: (
    <>
      <path d="M32 53 9 31C-2 13 19 3 32 17 45 3 66 13 55 31Z" fill="#ef9c99" />
      <path d="M36 15 25 33h11l-5 16 16-23H35Z" fill="#f7d780" stroke="#9e342e" />
    </>
  ),
  heartAttack: (
    <>
      <path d="M32 53 9 31C-2 13 19 3 32 17 45 3 66 13 55 31Z" fill="#ef9c99" />
      <path d="M8 33h48" stroke="#fff" strokeWidth="5" />
      <path d="M8 33h48" stroke="#9e342e" strokeWidth="2" />
    </>
  ),
  getHelp: (
    <>
      <circle cx="32" cy="23" fill="#f4c9a8" r="13" />
      <path d="M12 59v-8q0-15 20-15t20 15v8" fill="#a9d5e8" />
      <path d="M26 22h1m10 0h1" strokeWidth="3" />
      <path d="M26 30q6-5 12 0" />
      <rect fill="#e6f3e9" height="22" rx="6" width="22" x="40" y="38" />
      <path d="M51 43v12m-6-6h12" stroke="#287d62" strokeWidth="4" />
    </>
  ),
  stroke: (
    <>
      <path d="M32 12C20 1 9 10 12 20 0 24 5 40 14 42 10 55 27 61 32 50 37 61 54 55 50 42 59 40 64 24 52 20 55 10 44 1 32 12Z" fill="#d6c7ed" />
      <path d="M32 12v38M12 20l10 5M52 20l-10 5M14 42l9-6M50 42l-9-6" />
      <path d="M37 5 22 31h13l-7 26 24-34H38Z" fill="#f7d780" stroke="#a66b22" />
    </>
  ),
  skin: (
    <>
      <rect fill="#f4c9a8" height="46" rx="12" width="52" x="6" y="9" />
      <path d="M7 42q10-12 19 0t20 0l11-9v22H7Z" fill="#fff1df" />
      <g fill="#a64165" stroke="none">
        <circle cx="19" cy="22" r="5" />
        <circle cx="39" cy="20" r="4" />
        <circle cx="47" cy="33" r="5" />
      </g>
    </>
  ),
  neurological: (
    <>
      <path d="M32 12C20 1 9 10 12 20 0 24 5 40 14 42 10 55 27 61 32 50 37 61 54 55 50 42 59 40 64 24 52 20 55 10 44 1 32 12Z" fill="#d6c7ed" />
      <path d="M32 12v38M12 20l10 5M52 20l-10 5M14 42l9-6M50 42l-9-6" />
      <path d="M32 51V30l-12-9m12 9 14-10" stroke="#b44343" strokeWidth="5" />
      <circle cx="32" cy="32" fill="#f7d780" r="5" />
    </>
  ),
  paranoia: (
    <>
      <circle cx="22" cy="20" fill="#f4c9a8" r="14" />
      <path d="M15 19h1m12 0h1M16 27l12-3M8 57V45q0-12 14-12t14 12v12" fill="#a9d5e8" />
      <path d="M40 15h19v17H48l-8 6Z" fill="#e5d9f7" />
      <path d="M45 22h9M45 27h5" />
      <path d="M42 49q9-10 18 0-9 10-18 0Z" fill="#fff" />
      <circle cx="51" cy="49" fill="#80c3dc" r="3" />
    </>
  ),
  involuntaryMovement: (
    <>
      <circle cx="32" cy="10" fill="#f4c9a8" r="7" />
      <path d="M25 21h14l4 20H21Z" fill="#a9d5e8" />
      <path d="M25 23 13 37m26-14 12 14M26 41l-4 18m16-18 4 18" strokeWidth="5" />
      <path d="M10 17l-5 5 5 5m44-10 5 5-5 5M6 40l5 5-5 5m52-10-5 5 5 5" stroke="#d28b29" strokeWidth="3" />
    </>
  ),
  organSymptoms: (
    <>
      <circle cx="19" cy="20" fill="#ef9c99" r="10" />
      <ellipse cx="19" cy="20" fill="#d66565" rx="5" ry="3" />
      <circle cx="44" cy="19" fill="#e5d9f7" r="11" />
      <path d="M39 17q5-8 10 0t-5 8-5-8" fill="#a58acb" />
      <g fill="#f7d780">
        <circle cx="15" cy="43" r="4" />
        <circle cx="27" cy="48" r="4" />
        <circle cx="39" cy="39" r="4" />
      </g>
      <path d="M52 35v22m-7-7 7 7 7-7" stroke="#a32a27" />
    </>
  ),
  feverAndPulse: (
    <>
      <path d="M13 38V10a5 5 0 0 1 10 0v28a10 10 0 1 1-10 0Z" fill="#fff" />
      <path d="M18 17v29" stroke="#d95b52" strokeWidth="5" />
      <circle cx="18" cy="46" fill="#d95b52" r="6" />
      <circle cx="44" cy="20" fill="#a9d5e8" r="14" />
      <path d="M44 20l7-8M36 26h16M36 44l5-7 5 14 5-7h8" stroke="#a32a27" />
    </>
  ),
  forgetfulness: (
    <>
      <circle cx="32" cy="23" fill="#f4c9a8" r="13" />
      <path d="M12 59v-8q0-15 20-15t20 15v8" fill="#a9d5e8" />
      <path d="M26 22h1m10 0h1" strokeWidth="3" />
      <path d="M40 3h17q5 0 5 5v15q0 5-5 5h-8l-8 7v-7h-1q-5 0-5-5V8q0-5 5-5Z" fill="#e5d9f7" />
      <path d="M43 14a7 7 0 1 1 2 9m-2-9v-5m0 5h5" stroke="#7852a1" />
      <path d="M26 30q6-5 12 0" />
    </>
  ),
  circulation: (
    <>
      <circle cx="26" cy="12" fill="#f4c9a8" r="8" />
      <path d="M11 58V40q0-17 15-17t15 17v18" fill="#a9d5e8" />
      <path d="M27 37l-7-5m7 5 7-5m-7 5v7" stroke="#a32a27" strokeWidth="4" />
      <path d="M44 16q9-6 15 0m-15 8q9-6 15 0M45 34l12 8m-12 0 12-8" stroke="#287fac" />
    </>
  ),
  durationWarning: (
    <>
      <circle cx="24" cy="29" fill="#fff" r="19" />
      <path d="M24 14v17l9 5" stroke="#287fac" strokeWidth="3" />
      <path d="M24 7v4m22 18h-4M24 51v-4M2 29h4" />
      <path d="M48 28l13 25H35Z" fill="#f7d780" />
      <path d="M48 36v8m0 4h.01" stroke="#a32a27" strokeWidth="3" />
    </>
  ),
  bodyPain: (
    <>
      <circle cx="32" cy="12" fill="#f5ceaa" r="8" />
      <path d="M20 55V34L9 39 6 32 21 24h22l15 8-3 7-11-5v21H34V40h-4v15z" fill="#c9e7e2" />
      <path d="m34 26-6 8h8l-4 8" stroke="#b14c32" strokeWidth="3" />
    </>
  ),
  night: (
    <>
      <path d="M46 46A25 25 0 0 1 24 5a25 25 0 1 0 22 41Z" fill="#f2d279" />
      <path d="M48 9v14M41 16h14" stroke="#6796c2" />
    </>
  ),
  temperature: (
    <>
      <path d="M26 38V12a6 6 0 0 1 12 0v26a12 12 0 1 1-12 0Z" fill="#fff" />
      <path d="M32 19v28" stroke="#dc645c" strokeWidth="5" />
      <circle cx="32" cy="47" fill="#dc645c" r="7" stroke="none" />
    </>
  ),
  bruising: (
    <>
      <rect fill="#edc3a9" height="44" rx="12" width="50" x="7" y="10" />
      <g fill="#bc5754" stroke="none">
        <circle cx="20" cy="24" r="4" />
        <circle cx="40" cy="20" r="5" />
        <circle cx="32" cy="40" r="4" />
        <circle cx="47" cy="40" r="3" />
      </g>
    </>
  ),
  growth: (
    <>
      <rect fill="#ffe0a0" height="53" rx="3" width="12" x="44" y="5" />
      <path d="M44 12h7M44 20h5M44 28h7M44 36h5M44 44h7M44 52h5" />
      <circle cx="23" cy="16" fill="#f4c8a1" r="8" />
      <path d="M14 29h18l7 13-6 3-5-8v20H18V37l-5 8-6-3z" fill="#a7d9bd" />
    </>
  ),
  report: (
    <>
      <rect fill="#fff" height="46" rx="4" width="33" x="7" y="8" />
      <rect fill="#a7d6c8" height="9" rx="3" width="16" x="16" y="5" />
      <path d="m13 23 3 3 5-6M24 24h10M13 34h20M13 43h14" />
      <path d="M33 27h25v19H46l-7 8v-8h-6z" fill="#a7d6ef" />
      <path d="M40 36h11" />
    </>
  ),
}

export type ReaderIconName = keyof typeof PICTOGRAMS

export function LeafletReaderIcon({ name, compact = false }: { name: ReaderIconName; compact?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={compact ? '0 0 24 24' : '0 0 64 64'}
      strokeWidth={compact ? 1.6 : 2.4}
    >
      {PICTOGRAMS[name]}
    </svg>
  )
}
