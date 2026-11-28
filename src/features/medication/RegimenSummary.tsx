import { regimenDetails, type Regimen } from './regimen'

export function RegimenSummary({ regimen }: { regimen: Regimen }) {
  const details = regimenDetails(regimen)

  if (!details.length) {
    return <p className="guidance-card__empty">Δεν έχουν καταχωριστεί στοιχεία λήψης.</p>
  }

  return (
    <dl className="schedule">
      {details.map(({ id, label, value }) => (
        <div key={id} className="schedule__row">
          <dt>{label}</dt>
          <dd>{id === 'dose' ? <strong>{value}</strong> : value}</dd>
        </div>
      ))}
    </dl>
  )
}
