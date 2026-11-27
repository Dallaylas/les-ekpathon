import { CARD_PLACEHOLDER } from '../../data/placeholders'
import { RedSafetyZone } from './RedSafetyZone'

/** The on-screen personalized guidance card. Static placeholder content. */
export function GuidanceCard() {
  return (
    <article className="guidance-card" aria-labelledby="guidance-card-title">
      <header className="guidance-card__header">
        <p className="guidance-card__eyebrow">Κάρτα οδηγιών</p>
        <h2 id="guidance-card-title" className="guidance-card__title">
          {CARD_PLACEHOLDER.medication}
        </h2>
      </header>

      <section className="guidance-card__section" aria-labelledby="card-when">
        <h3 id="card-when" className="guidance-card__heading">
          Πότε να το πάρετε
        </h3>
        <ul className="schedule">
          {CARD_PLACEHOLDER.schedule.map((row) => (
            <li key={row.slot} className="schedule__row">
              <span className="schedule__slot">{row.slot}</span>
              <span className="schedule__dose">{row.dose}</span>
              <span className="schedule__meal">{row.meal}</span>
            </li>
          ))}
        </ul>
        <p className="guidance-card__duration">
          <strong>Διάρκεια:</strong> {CARD_PLACEHOLDER.duration}
        </p>
      </section>

      <section className="guidance-card__section" aria-labelledby="card-how">
        <h3 id="card-how" className="guidance-card__heading">
          Πώς να το πάρετε
        </h3>
        <ol className="instructions">
          {CARD_PLACEHOLDER.instructions.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
      </section>

      <RedSafetyZone items={CARD_PLACEHOLDER.safety} />
    </article>
  )
}
