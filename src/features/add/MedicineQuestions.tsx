import { useId } from 'react'
import { ChoiceChips } from '../../components/ui/ChoiceChips'
import { MEDICINE_QUESTIONS, type MedicineQuestion } from '../../data/placeholders'

interface MedicineQuestionsProps {
  answers: Record<string, string>
  onChange: (answers: Record<string, string>) => void
}

/** The questions from MEDICINE_QUESTIONS (placeholders), all optional. */
export function MedicineQuestions({ answers, onChange }: MedicineQuestionsProps) {
  return (
    <div className="regimen-form">
      {MEDICINE_QUESTIONS.map((question) => (
        <Question
          key={question.id}
          question={question}
          value={answers[question.id] ?? ''}
          onChange={(value) => onChange({ ...answers, [question.id]: value })}
        />
      ))}
    </div>
  )
}

function Question({
  question,
  value,
  onChange,
}: {
  question: MedicineQuestion
  value: string
  onChange: (value: string) => void
}) {
  const inputId = useId()
  if (question.type === 'choice') {
    return (
      <ChoiceChips
        legend={question.label}
        name={`question-${question.id}`}
        type="radio"
        options={question.options ?? []}
        selected={value ? [value] : []}
        onChange={onChange}
      />
    )
  }
  return (
    <div className="field">
      <label className="field-label" htmlFor={inputId}>
        {question.label}
      </label>
      <input
        id={inputId}
        className="input"
        type="text"
        placeholder={question.placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}
