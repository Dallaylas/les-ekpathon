import { useState } from "react";
import { DURATION_UNITS, MEAL_RELATIONS, TIME_SLOTS } from "../../data/placeholders";
import { packageLabel, substanceLabel } from "../medicines/format";
import { pickPatientLeaflet, type LeafletDoc, type LeafletState } from "../medicines/leaflet";
import type { Selection } from "../medicines/types";
import type { Regimen } from "../medication/regimen";
import { buildCardContent, type CardMode } from "./cardContent";
import { RedSafetyZone } from "./RedSafetyZone";
import { Voice, type VoiceChapter } from "./Voice";

interface GuidanceCardProps {
  selection: Selection;
  regimen: Regimen;
  mode: CardMode;
  leaflet: LeafletState;
  /** Data source link, for the CC BY credit. */
  sourceUrl: string;
}

const label = (options: readonly { id: string; label: string }[], id: string | null) =>
  options.find((o) => o.id === id)?.label;

/**
 * The personalized card: the user's schedule (from the dosage form) plus
 * text from the official patient leaflet for this package.
 */
export function GuidanceCard({ selection, regimen, mode, leaflet, sourceUrl }: GuidanceCardProps) {
  const { medicine, pkg } = selection;
  const doc = leaflet.status === "ready" ? pickPatientLeaflet(leaflet.docs, pkg) : null;
  const content = doc ? buildCardContent(doc, medicine.brand, mode) : null;
  const meal = label(MEAL_RELATIONS, regimen.meal);
  const unit = label(DURATION_UNITS, regimen.unit);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const voiceChapters: VoiceChapter[] = [
    {
      id: "how-to",
      title: "Πώς να το πάρετε",
      lines:
        content && content.howTo.length > 0
          ? content.howTo
          : ["Λάβετε το φάρμακο ακριβώς όπως ορίζει η οδηγία και ο γιατρός σας."],
    },
    {
      id: "purpose",
      title: "Τι είναι",
      lines:
        content && content.purpose.length > 0
          ? content.purpose
          : ["Ενημερωθείτε από το φύλλο οδηγιών για τη χρήση του φαρμάκου."],
    },
    {
      id: "safety",
      title: "Κόκκινη Ζώνη Ασφαλείας",
      isCriticalSafety: true,
      lines:
        content && content.warnings.length > 0
          ? content.warnings
          : ["Μην υπερβαίνετε τη δόση και ζητήστε άμεσα βοήθεια σε σοβαρή αντίδραση."],
    },
  ];

  return (
    <article id="guidance-card" className="guidance-card" aria-labelledby="guidance-card-title">
      <header className="guidance-card__header">
        <p className="guidance-card__eyebrow">Κάρτα οδηγιών</p>
        <h2 id="guidance-card-title" className="guidance-card__title">
          {medicine.brand}
        </h2>
        <p className="guidance-card__subtitle">
          {packageLabel(pkg)} · {substanceLabel(medicine)}
        </p>
      </header>

      <section className="guidance-card__section" aria-labelledby="card-when">
        <h3 id="card-when" className="guidance-card__heading">
          Πότε να το πάρετε
        </h3>
        {regimen.slots.length > 0 ? (
          <ul className="schedule">
            {regimen.slots.map((slot) => (
              <li key={slot} className="schedule__row">
                <span className="schedule__slot">{label(TIME_SLOTS, slot)}</span>
                <span className="schedule__dose">{regimen.dose.trim() || "Δόση όπως είπε ο γιατρός"}</span>
                <span className="schedule__meal">{meal ?? "Χωρίς οδηγία για το φαγητό"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="guidance-card__empty">
            Δεν ορίσατε ώρες λήψης. Συμπληρώστε τη δοσολογία που σας έδωσε ο γιατρός.
          </p>
        )}
        {regimen.duration.trim() && (
          <p className="guidance-card__duration">
            <strong>Διάρκεια:</strong> {regimen.duration} {unit?.toLowerCase()}
          </p>
        )}
      </section>

      {leaflet.status === "loading" && <p role="status">Φόρτωση φύλλου οδηγιών…</p>}
      {leaflet.status === "error" && (
        <p className="form-error" role="alert">
          Το φύλλο οδηγιών δεν φορτώθηκε. Ελέγξτε τη σύνδεση και δοκιμάστε ξανά.
        </p>
      )}
      {leaflet.status === "ready" && !doc && (
        <p className="guidance-card__empty">Δεν υπάρχει φύλλο οδηγιών για αυτό το φάρμακο.</p>
      )}

      {content && doc && (
        <>
          {content.purpose.length > 0 && (
            <section className="guidance-card__section" aria-labelledby="card-what">
              <h3 id="card-what" className="guidance-card__heading">
                Τι είναι
              </h3>
              {content.purpose.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </section>
          )}

          <section className="guidance-card__section" aria-labelledby="card-how">
            <h3 id="card-how" className="guidance-card__heading">
              Πώς να το πάρετε
            </h3>
            <ul className="instructions">
              {content.howTo.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </section>

          <RedSafetyZone items={content.warnings} />

          <FullLeaflet doc={doc} />

          <p className="guidance-card__source">
            Πηγή: επίσημο φύλλο οδηγιών ({doc.source ?? "ΕΟΦ / EMA"}), μέσω{" "}
            <a href={sourceUrl} target="_blank" rel="noreferrer">
              drugbase-gr
            </a>{" "}
            (CC BY 4.0).
          </p>
        </>
      )}

      <button type="button" onClick={() => setVoiceOpen((prev) => !prev)}>
        {voiceOpen ? "Κλείσιμο Ακρόασης" : "Voice Read Aloud"}
      </button>

      {voiceOpen && (
        <Voice
          medicineName={medicine.brand}
          chapters={voiceChapters}
          onClose={() => setVoiceOpen(false)}
        />
      )}
    </article>
  );
}

/** The whole patient leaflet, folded away. */
function FullLeaflet({ doc }: { doc: LeafletDoc }) {
  return (
    <details className="full-leaflet">
      <summary className="full-leaflet__summary">Ολόκληρο το φύλλο οδηγιών</summary>
      <div className="full-leaflet__body">
        {doc.sections.map((section) => (
          <section key={section.number + section.title}>
            <h4 className="full-leaflet__heading">{section.title}</h4>
            <p className="full-leaflet__text">{section.text}</p>
          </section>
        ))}
      </div>
    </details>
  );
}