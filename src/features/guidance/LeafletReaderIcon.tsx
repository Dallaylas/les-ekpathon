const PICTOGRAMS = {
  book: (
    <>
      <path d="M3 5h7a3 3 0 0 1 2 2 3 3 0 0 1 2-2h7v14h-7a3 3 0 0 0-2 2 3 3 0 0 0-2-2H3z M12 7v14" />
    </>
  ),
  headphones: (
    <>
      <path d="M3.5 14v-2a8.5 8.5 0 0 1 17 0v2" />
      <rect x="3.5" y="12.5" width="5" height="7" rx="2" />
      <rect x="15.5" y="12.5" width="5" height="7" rx="2" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  hand: <path d="M8 13V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5.5a7 7 0 0 1-13 3.6l-3-4.2a1.5 1.5 0 0 1 2.3-1.9L8 13Z" />,
  tablet: (
    <>
      <rect fill="#ead482" height="54" rx="10" width="20" x="22" y="5" />
      <text fill="var(--color-text)" fontSize="8" stroke="none" textAnchor="middle" x="32" y="35">alza 18</text>
    </>
  ),
  document: (
    <>
      <rect fill="var(--color-surface)" height="50" rx="5" width="34" x="15" y="7" />
      <path d="M23 20h18M23 29h18M23 38h14M23 47h10" stroke="var(--color-primary)" />
    </>
  ),
  brain: (
    <>
      <path d="M32 12C20 1 9 10 12 20 0 24 5 40 14 42 10 55 27 61 32 50 37 61 54 55 50 42 59 40 64 24 52 20 55 10 44 1 32 12Z" fill="var(--color-fill-soft)" />
      <path d="M32 12v38M12 20l10 5M52 20l-10 5M14 42l9-6M50 42l-9-6" />
    </>
  ),
  person: (
    <>
      <circle cx="32" cy="14" fill="var(--color-fill-soft)" r="10" />
      <path d="M13 57V43q0-17 19-17t19 17v14Z" fill="var(--color-fill)" />
      <path d="M23 44v13M41 44v13" />
    </>
  ),
  doctor: (
    <>
      <circle cx="32" cy="14" fill="var(--color-fill-soft)" r="10" />
      <path d="M12 58V43q0-17 20-17t20 17v15Z" fill="var(--color-surface)" />
      <path d="M21 30v10q0 8 8 8t8-8V30M37 47h9v-8" stroke="var(--color-primary)" />
      <circle cx="46" cy="38" fill="var(--color-fill)" r="3" />
    </>
  ),
  time: (
    <>
      <circle cx="32" cy="32" fill="var(--color-fill-soft)" r="25" />
      <path d="M32 13v19l13 8" />
      <circle cx="32" cy="32" fill="var(--color-text)" r="2" />
    </>
  ),
  warning: (
    <>
      <path d="M32 5 60 55H4Z" fill="var(--color-danger-soft)" />
      <path d="M32 22v15m0 9v1" stroke="var(--color-danger)" strokeWidth="5" />
    </>
  ),
  vision: (
    <>
      <path d="M4 32Q32 0 60 32Q32 64 4 32Z" fill="var(--color-surface)" />
      <circle cx="32" cy="32" fill="var(--color-fill)" r="13" />
      <circle cx="32" cy="32" fill="var(--color-text)" r="5" />
    </>
  ),
  heart: (
    <>
      <path d="M32 55 8 30C-5 12 19 1 32 17 45 1 69 12 56 30Z" fill="var(--color-danger-soft)" />
      <path d="M6 32h14l6-10 9 20 6-10h16" stroke="var(--color-danger)" />
    </>
  ),
  package: (
    <>
      <path d="M9 20h46v36H9z" fill="var(--color-fill-soft)" />
      <path d="M9 20l8-12h30l8 12M24 20v14h16V20M20 45h24" />
    </>
  ),
  noAlcohol: (
    <>
      <path d="M19 8h26l3 17q0 13-16 13T16 25Z" fill="var(--color-surface)" />
      <path d="M17 24h30q0 14-15 14T17 24" fill="var(--color-danger-soft)" />
      <path d="M32 38v17M21 54h22" />
      <circle cx="32" cy="32" r="29" stroke="var(--color-danger)" />
      <path d="M11 11l42 42" stroke="var(--color-danger)" strokeWidth="4" />
    </>
  ),
  pregnancy: (
    <>
      <circle cx="28" cy="10" fill="var(--color-fill-soft)" r="8" />
      <path d="M20 20q18-7 19 10 19 3 15 17H18Z" fill="var(--color-fill-soft)" />
      <path d="M23 47v12M42 47v12" />
    </>
  ),
  lab: (
    <>
      <path d="M23 6h18M26 6v19L11 52q-2 6 6 6h30q8 0 6-6L38 25V6" fill="var(--color-surface)" />
      <path d="M19 39h26l8 14q1 5-6 5H17q-7 0-6-5Z" fill="var(--color-fill)" />
    </>
  ),
  car: (
    <>
      <path d="M8 27l7-17h34l7 17v23H8Z" fill="var(--color-fill)" />
      <path d="M15 27l5-11h24l5 11Z" fill="var(--color-surface)" />
      <circle cx="17" cy="50" fill="var(--color-text)" r="7" />
      <circle cx="47" cy="50" fill="var(--color-text)" r="7" />
    </>
  ),
  water: (
    <>
      <path d="M14 8h36l-6 48H20z" fill="var(--color-surface)" />
      <path d="M18 29q14 7 28 0l-3 25H21z" fill="var(--color-fill)" stroke="var(--color-primary)" />
    </>
  ),
  noTablet: (
    <>
      <rect fill="#ead482" height="54" rx="10" width="20" x="22" y="5" />
      <text fill="var(--color-text)" fontSize="8" stroke="none" textAnchor="middle" x="32" y="35">alza 18</text>
      <circle cx="32" cy="32" r="29" stroke="var(--color-danger)" />
      <path d="M11 11l42 42" stroke="var(--color-danger)" strokeWidth="4" />
    </>
  ),
  meal: (
    <>
      <circle cx="33" cy="32" fill="var(--color-surface)" r="22" />
      <circle cx="33" cy="32" fill="var(--color-fill-soft)" r="14" />
      <path d="M5 9v19m5-19v19M7 28v28M59 9q-8 13 0 23v24" />
    </>
  ),
  information: (
    <>
      <rect fill="var(--color-fill-soft)" height="50" rx="6" width="40" x="12" y="7" />
      <path d="M21 17h22M21 24h15" />
      <circle cx="34" cy="39" fill="var(--color-fill)" r="11" />
      <path d="M34 38v7M34 32v1" stroke="var(--color-primary)" strokeWidth="3" />
    </>
  ),
  alert: (
    <>
      <path d="M32 6 59 53H5Z" fill="var(--color-danger-soft)" stroke="var(--color-danger)" />
      <path d="M32 21v17M32 44v1" stroke="var(--color-danger)" strokeWidth="5" />
    </>
  ),
  mood: (
    <>
      <circle cx="18" cy="30" fill="var(--color-fill)" r="15" />
      <circle cx="46" cy="30" fill="var(--color-fill)" r="15" />
      <path d="M11 26h1m11 0h1m15 0h1m11 0h1M11 34q7 8 14 0M39 39q7-8 14 0" />
      <path d="M19 9h24l-5-5m5 5-5 5M45 53H21l5-5m-5 5 5 5" stroke="var(--color-primary)" />
    </>
  ),
  mentalHealth: (
    <>
      <circle cx="32" cy="23" fill="var(--color-fill-soft)" r="13" />
      <path d="M12 59v-8q0-15 20-15t20 15v8" fill="var(--color-fill)" />
      <path d="M26 22h1m10 0h1" strokeWidth="3" />
      <path d="M40 3h17q5 0 5 5v15q0 5-5 5h-8l-8 7v-7h-1q-5 0-5-5V8q0-5 5-5Z" fill="var(--color-fill-soft)" />
      <path d="M42 12q4-5 7 0 3-5 7 0-1 6-7 10-6-4-7-10" fill="var(--color-danger-soft)" />
      <path d="M26 30q6-5 12 0" />
    </>
  ),
  hallucinations: (
    <>
      <path d="M4 23Q18 5 32 23 18 41 4 23Z" fill="var(--color-surface)" />
      <circle cx="18" cy="23" fill="var(--color-fill)" r="6" />
      <path d="M45 39c-12-4-12-22-1-26 15-5 20 11 11 20-5 5-2 12-10 12" fill="var(--color-fill-soft)" />
      <path d="M43 23q8-9 9 1l-4 6" />
      <path d="M10 51q6-9 12 0t12 0" stroke="var(--color-primary)" />
    </>
  ),
  agitation: (
    <>
      <circle cx="32" cy="10" fill="var(--color-fill-soft)" r="7" />
      <path d="M25 21h14l4 20H21Z" fill="var(--color-fill)" />
      <path d="M25 23 13 37m26-14 12 14M26 41l-4 18m16-18 4 18" strokeWidth="5" />
      <path d="M3 27l5-5m-3 15 7-2M54 24l6 5m-7 10 7 2" stroke="var(--color-primary)" />
      <path d="M40 3h17q5 0 5 5v15q0 5-5 5h-8l-8 7v-7h-1q-5 0-5-5V8q0-5 5-5Z" fill="var(--color-fill-soft)" />
      <path d="M42 12h12m-12 6h8" />
    </>
  ),
  allergy: (
    <>
      <circle cx="23" cy="23" fill="var(--color-fill-soft)" r="17" />
      <path d="M14 19h1m15 0h1" strokeWidth="3" />
      <ellipse cx="23" cy="31" fill="var(--color-danger)" rx="8" ry="4" />
      <g fill="var(--color-danger)" stroke="none">
        <circle cx="12" cy="25" r="2.5" />
        <circle cx="33" cy="26" r="2.5" />
        <circle cx="14" cy="32" r="2" />
      </g>
      <path d="M44 27c-9 0-13 22-8 28 4 5 12-1 12-7V29m2-2c9 0 13 22 8 28-4 5-8-1-8-7V29" fill="var(--color-danger-soft)" />
    </>
  ),
  seizure: (
    <>
      <circle cx="32" cy="10" fill="var(--color-fill-soft)" r="7" />
      <path d="M25 21h14l4 20H21Z" fill="var(--color-fill)" />
      <path d="M25 23 13 37m26-14 12 14M26 41l-4 18m16-18 4 18" strokeWidth="5" />
      <path d="M8 6 3 17h8l-5 10M52 4l-6 12h9l-6 11M5 43l7 5m40-5 7 5" stroke="var(--color-primary)" strokeWidth="3" />
    </>
  ),
  heartSymptoms: (
    <>
      <path d="M32 53 9 31C-2 13 19 3 32 17 45 3 66 13 55 31Z" fill="var(--color-danger-soft)" />
      <path d="M36 15 25 33h11l-5 16 16-23H35Z" fill="var(--color-fill)" stroke="var(--color-danger)" />
    </>
  ),
  heartAttack: (
    <>
      <path d="M32 53 9 31C-2 13 19 3 32 17 45 3 66 13 55 31Z" fill="var(--color-danger-soft)" />
      <path d="M8 33h48" stroke="var(--color-surface)" strokeWidth="5" />
      <path d="M8 33h48" stroke="var(--color-danger)" strokeWidth="2" />
    </>
  ),
  getHelp: (
    <>
      <circle cx="32" cy="23" fill="var(--color-fill-soft)" r="13" />
      <path d="M12 59v-8q0-15 20-15t20 15v8" fill="var(--color-fill)" />
      <path d="M26 22h1m10 0h1" strokeWidth="3" />
      <path d="M26 30q6-5 12 0" />
      <rect fill="var(--color-fill-soft)" height="22" rx="6" width="22" x="40" y="38" />
      <path d="M51 43v12m-6-6h12" stroke="var(--color-primary)" strokeWidth="4" />
    </>
  ),
  stroke: (
    <>
      <path d="M32 12C20 1 9 10 12 20 0 24 5 40 14 42 10 55 27 61 32 50 37 61 54 55 50 42 59 40 64 24 52 20 55 10 44 1 32 12Z" fill="var(--color-fill-soft)" />
      <path d="M32 12v38M12 20l10 5M52 20l-10 5M14 42l9-6M50 42l-9-6" />
      <path d="M37 5 22 31h13l-7 26 24-34H38Z" fill="var(--color-fill)" stroke="var(--color-primary)" />
    </>
  ),
  skin: (
    <>
      <rect fill="var(--color-fill-soft)" height="46" rx="12" width="52" x="6" y="9" />
      <path d="M7 42q10-12 19 0t20 0l11-9v22H7Z" fill="var(--color-fill-soft)" />
      <g fill="var(--color-danger)" stroke="none">
        <circle cx="19" cy="22" r="5" />
        <circle cx="39" cy="20" r="4" />
        <circle cx="47" cy="33" r="5" />
      </g>
    </>
  ),
  neurological: (
    <>
      <path d="M32 12C20 1 9 10 12 20 0 24 5 40 14 42 10 55 27 61 32 50 37 61 54 55 50 42 59 40 64 24 52 20 55 10 44 1 32 12Z" fill="var(--color-fill-soft)" />
      <path d="M32 12v38M12 20l10 5M52 20l-10 5M14 42l9-6M50 42l-9-6" />
      <path d="M32 51V30l-12-9m12 9 14-10" stroke="var(--color-danger)" strokeWidth="5" />
      <circle cx="32" cy="32" fill="var(--color-fill)" r="5" />
    </>
  ),
  paranoia: (
    <>
      <circle cx="22" cy="20" fill="var(--color-fill-soft)" r="14" />
      <path d="M15 19h1m12 0h1M16 27l12-3M8 57V45q0-12 14-12t14 12v12" fill="var(--color-fill)" />
      <path d="M40 15h19v17H48l-8 6Z" fill="var(--color-fill-soft)" />
      <path d="M45 22h9M45 27h5" />
      <path d="M42 49q9-10 18 0-9 10-18 0Z" fill="var(--color-surface)" />
      <circle cx="51" cy="49" fill="var(--color-fill)" r="3" />
    </>
  ),
  involuntaryMovement: (
    <>
      <circle cx="32" cy="10" fill="var(--color-fill-soft)" r="7" />
      <path d="M25 21h14l4 20H21Z" fill="var(--color-fill)" />
      <path d="M25 23 13 37m26-14 12 14M26 41l-4 18m16-18 4 18" strokeWidth="5" />
      <path d="M10 17l-5 5 5 5m44-10 5 5-5 5M6 40l5 5-5 5m52-10-5 5 5 5" stroke="var(--color-primary)" strokeWidth="3" />
    </>
  ),
  organSymptoms: (
    <>
      <circle cx="19" cy="20" fill="var(--color-danger-soft)" r="10" />
      <ellipse cx="19" cy="20" fill="var(--color-danger)" rx="5" ry="3" />
      <circle cx="44" cy="19" fill="var(--color-fill-soft)" r="11" />
      <path d="M39 17q5-8 10 0t-5 8-5-8" fill="var(--color-fill)" />
      <g fill="var(--color-fill)">
        <circle cx="15" cy="43" r="4" />
        <circle cx="27" cy="48" r="4" />
        <circle cx="39" cy="39" r="4" />
      </g>
      <path d="M52 35v22m-7-7 7 7 7-7" stroke="var(--color-danger)" />
    </>
  ),
  feverAndPulse: (
    <>
      <path d="M13 38V10a5 5 0 0 1 10 0v28a10 10 0 1 1-10 0Z" fill="var(--color-surface)" />
      <path d="M18 17v29" stroke="var(--color-danger)" strokeWidth="5" />
      <circle cx="18" cy="46" fill="var(--color-danger)" r="6" />
      <circle cx="44" cy="20" fill="var(--color-fill)" r="14" />
      <path d="M44 20l7-8M36 26h16M36 44l5-7 5 14 5-7h8" stroke="var(--color-danger)" />
    </>
  ),
  forgetfulness: (
    <>
      <circle cx="32" cy="23" fill="var(--color-fill-soft)" r="13" />
      <path d="M12 59v-8q0-15 20-15t20 15v8" fill="var(--color-fill)" />
      <path d="M26 22h1m10 0h1" strokeWidth="3" />
      <path d="M40 3h17q5 0 5 5v15q0 5-5 5h-8l-8 7v-7h-1q-5 0-5-5V8q0-5 5-5Z" fill="var(--color-fill-soft)" />
      <path d="M43 14a7 7 0 1 1 2 9m-2-9v-5m0 5h5" stroke="var(--color-primary)" />
      <path d="M26 30q6-5 12 0" />
    </>
  ),
  circulation: (
    <>
      <circle cx="26" cy="12" fill="var(--color-fill-soft)" r="8" />
      <path d="M11 58V40q0-17 15-17t15 17v18" fill="var(--color-fill)" />
      <path d="M27 37l-7-5m7 5 7-5m-7 5v7" stroke="var(--color-danger)" strokeWidth="4" />
      <path d="M44 16q9-6 15 0m-15 8q9-6 15 0M45 34l12 8m-12 0 12-8" stroke="var(--color-primary)" />
    </>
  ),
  durationWarning: (
    <>
      <circle cx="24" cy="29" fill="var(--color-surface)" r="19" />
      <path d="M24 14v17l9 5" stroke="var(--color-primary)" strokeWidth="3" />
      <path d="M24 7v4m22 18h-4M24 51v-4M2 29h4" />
      <path d="M48 28l13 25H35Z" fill="var(--color-fill)" />
      <path d="M48 36v8m0 4h.01" stroke="var(--color-danger)" strokeWidth="3" />
    </>
  ),
  bodyPain: (
    <>
      <circle cx="32" cy="12" fill="var(--color-fill-soft)" r="8" />
      <path d="M20 55V34L9 39 6 32 21 24h22l15 8-3 7-11-5v21H34V40h-4v15z" fill="var(--color-fill-soft)" />
      <path d="m34 26-6 8h8l-4 8" stroke="var(--color-danger)" strokeWidth="3" />
    </>
  ),
  night: (
    <>
      <path d="M46 46A25 25 0 0 1 24 5a25 25 0 1 0 22 41Z" fill="var(--color-fill)" />
      <path d="M48 9v14M41 16h14" stroke="var(--color-primary)" />
    </>
  ),
  temperature: (
    <>
      <path d="M26 38V12a6 6 0 0 1 12 0v26a12 12 0 1 1-12 0Z" fill="var(--color-surface)" />
      <path d="M32 19v28" stroke="var(--color-danger)" strokeWidth="5" />
      <circle cx="32" cy="47" fill="var(--color-danger)" r="7" stroke="none" />
    </>
  ),
  bruising: (
    <>
      <rect fill="var(--color-fill-soft)" height="44" rx="12" width="50" x="7" y="10" />
      <g fill="var(--color-danger)" stroke="none">
        <circle cx="20" cy="24" r="4" />
        <circle cx="40" cy="20" r="5" />
        <circle cx="32" cy="40" r="4" />
        <circle cx="47" cy="40" r="3" />
      </g>
    </>
  ),
  growth: (
    <>
      <rect fill="var(--color-fill)" height="53" rx="3" width="12" x="44" y="5" />
      <path d="M44 12h7M44 20h5M44 28h7M44 36h5M44 44h7M44 52h5" />
      <circle cx="23" cy="16" fill="var(--color-fill-soft)" r="8" />
      <path d="M14 29h18l7 13-6 3-5-8v20H18V37l-5 8-6-3z" fill="var(--color-fill)" />
    </>
  ),
  report: (
    <>
      <rect fill="var(--color-surface)" height="46" rx="4" width="33" x="7" y="8" />
      <rect fill="var(--color-fill)" height="9" rx="3" width="16" x="16" y="5" />
      <path d="m13 23 3 3 5-6M24 24h10M13 34h20M13 43h14" />
      <path d="M33 27h25v19H46l-7 8v-8h-6z" fill="var(--color-fill)" />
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
