import { MEDICINE_QUESTIONS } from '../../data/placeholders'

/** Answered questions as label/answer pairs, for the saved medicine's card. */
export function answeredQuestions(answers: Record<string, string>) {
  return MEDICINE_QUESTIONS.flatMap((question) => {
    const raw = answers[question.id]?.trim()
    if (!raw) return []
    const answer =
      question.type === 'choice' ? (question.options?.find((o) => o.id === raw)?.label ?? raw) : raw
    return [{ id: question.id, label: question.label, answer }]
  })
}
