interface RedSafetyZoneProps {
  items: readonly string[]
}

/**
 * Red Safety Zone: visual container only. Which warnings appear here (and
 * how they are chosen from the leaflet) is not built yet.
 */
export function RedSafetyZone({ items }: RedSafetyZoneProps) {
  return (
    <section className="safety-zone" aria-labelledby="safety-zone-title">
      <header className="safety-zone__header">
        <svg
          className="safety-zone__icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3 2 20h20zM12 10v4M12 17h.01" />
        </svg>
        <div>
          <h3 id="safety-zone-title" className="safety-zone__title">
            Κόκκινη Ζώνη Ασφαλείας
          </h3>
          <p className="safety-zone__subtitle">Διαβάστε το οπωσδήποτε</p>
        </div>
      </header>
      <ul className="safety-zone__list">
        {items.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </section>
  )
}
