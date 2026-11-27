interface RedSafetyZoneProps {
  items: readonly string[]
}

/**
 * Red Safety Zone: warnings picked from the leaflet by keyword ("Μην πάρετε…",
 * "…ενημερώστε αμέσως…"). Not a complete list, and it says so.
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
      {items.length > 0 ? (
        <ul className="safety-zone__list">
          {items.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      ) : (
        <p className="safety-zone__empty">
          Δεν εντοπίστηκαν αυτόματα προειδοποιήσεις. Διαβάστε την ενότητα 2 «Τι πρέπει να
          γνωρίζετε» στο πλήρες φύλλο οδηγιών παρακάτω.
        </p>
      )}
      <p className="safety-zone__note">
        Επιλογή από το επίσημο φύλλο οδηγιών, όχι πλήρης λίστα. Ρωτήστε τον γιατρό ή τον
        φαρμακοποιό σας.
      </p>
    </section>
  )
}
