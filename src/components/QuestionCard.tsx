import type { Answer, AnswerStatus, SessionItem } from '../lib/quiz'
import type { McqOption, Question } from '../types'
import { Badge } from './Badge'

type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dimmed'

const OPTION_CLASSES: Record<OptionState, string> = {
  idle: 'border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50',
  selected: 'border-indigo-500 bg-indigo-50',
  correct: 'border-emerald-500 bg-emerald-50',
  wrong: 'border-rose-500 bg-rose-50',
  dimmed: 'border-slate-200 bg-white opacity-60',
}

const LETTER_CLASSES: Record<OptionState, string> = {
  idle: 'bg-slate-100 text-slate-700',
  selected: 'bg-indigo-200 text-indigo-900',
  correct: 'bg-emerald-200 text-emerald-900',
  wrong: 'bg-rose-200 text-rose-900',
  dimmed: 'bg-slate-100 text-slate-500',
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

function getOptionState(
  option: McqOption,
  question: Question,
  selected: Answer,
  revealed: boolean,
): OptionState {
  if (!revealed) return selected === option.key ? 'selected' : 'idle'
  if (option.key === question.answer) return 'correct'
  if (option.key === selected) return 'wrong'
  return 'dimmed'
}

function answerLabel(item: SessionItem, option: McqOption): string {
  if (item.question.type === 'tf') return option.text
  return `${OPTION_LETTERS[item.options.indexOf(option)]}. ${option.text}`
}

interface QuestionCardProps {
  item: SessionItem
  selected: Answer
  /** Hiện đáp án đúng, câu bạn chọn và phần giải thích. */
  revealed: boolean
  /** Không truyền thì các phương án không bấm được (khi xem lại bài). */
  onSelect?: (key: string) => void
  status?: AnswerStatus
}

export function QuestionCard({ item, selected, revealed, onSelect, status }: QuestionCardProps) {
  const { question, options } = item
  const isMcq = question.type === 'mcq'
  const correctOption = options.find((option) => option.key === question.answer)
  const selectedOption = options.find((option) => option.key === selected)
  const choseCorrect = selected !== null && selected === question.answer

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="neutral">{isMcq ? 'Trắc nghiệm' : 'Đúng – Sai'}</Badge>
        <Badge tone="muted">{question.id}</Badge>
        {question.uncertain && (
          <Badge
            tone="warning"
            title="Đáp án của câu này chưa chắc chắn, nên đối chiếu lại giáo trình"
          >
            Cần kiểm chứng
          </Badge>
        )}
        {status === 'correct' && <Badge tone="success">Bạn trả lời đúng</Badge>}
        {status === 'wrong' && <Badge tone="error">Bạn trả lời sai</Badge>}
        {status === 'skipped' && <Badge tone="muted">Bạn bỏ qua</Badge>}
      </div>

      <h2 className="mt-4 text-xl leading-snug font-semibold text-slate-900 md:text-2xl">
        {question.question}
      </h2>

      <div className={`mt-6 grid gap-3 ${isMcq ? '' : 'grid-cols-2'}`}>
        {options.map((option, optionIndex) => {
          const state = getOptionState(option, question, selected, revealed)

          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={selected === option.key}
              disabled={!onSelect}
              onClick={() => onSelect?.(option.key)}
              className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-default ${
                isMcq ? '' : 'justify-center'
              } ${OPTION_CLASSES[state]}`}
            >
              {isMcq && (
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${LETTER_CLASSES[state]}`}
                >
                  {OPTION_LETTERS[optionIndex]}
                </span>
              )}
              <span className={`flex-1 text-base text-slate-900 md:text-lg ${isMcq ? '' : 'text-center'}`}>
                {option.text}
              </span>
              {state === 'correct' && (
                <span aria-hidden="true" className="text-xl font-bold text-emerald-600">
                  ✓
                </span>
              )}
              {state === 'wrong' && (
                <span aria-hidden="true" className="text-xl font-bold text-rose-600">
                  ✗
                </span>
              )}
            </button>
          )
        })}
      </div>

      {revealed && (
        <div className="mt-6 space-y-2 rounded-xl border-l-4 border-slate-300 bg-slate-50 p-4 leading-relaxed text-slate-700">
          <p className="font-semibold text-slate-900">
            Đáp án đúng: {correctOption ? answerLabel(item, correctOption) : question.answer}
          </p>
          {selectedOption && !choseCorrect && (
            <p className="font-medium text-rose-700">Bạn chọn: {answerLabel(item, selectedOption)}</p>
          )}
          {choseCorrect && <p className="font-medium text-emerald-700">Bạn chọn đúng.</p>}
          {!selectedOption && <p className="font-medium text-slate-600">Bạn chưa trả lời câu này.</p>}
          <p>{question.explanation}</p>
        </div>
      )}
    </article>
  )
}
