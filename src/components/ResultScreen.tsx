import { useState } from 'react'
import {
  answerStatus,
  formatDuration,
  percentCorrect,
  scoreSession,
  verdict,
  type Answer,
  type AnswerStatus,
  type Session,
} from '../lib/quiz'
import { buttonPrimary, buttonSecondary } from '../lib/styles'
import { Chip } from './Chip'
import { QuestionCard } from './QuestionCard'

type ReviewFilter = 'all' | AnswerStatus

const FILTER_ORDER: ReviewFilter[] = ['all', 'wrong', 'skipped', 'correct']

const FILTER_LABELS: Record<ReviewFilter, string> = {
  all: 'Tất cả',
  wrong: 'Sai',
  skipped: 'Bỏ qua',
  correct: 'Đúng',
}

interface ResultScreenProps {
  session: Session
  answers: Answer[]
  elapsedMs: number
  onRetry: () => void
  onRestart: () => void
  /** Bắt đầu vòng lặp chỉ gồm các câu sai; không truyền khi không còn câu sai. */
  onRedoWrong?: () => void
}

export function ResultScreen({
  session,
  answers,
  elapsedMs,
  onRetry,
  onRestart,
  onRedoWrong,
}: ResultScreenProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all')
  const { items } = session
  const score = scoreSession(session, answers)
  const percent = percentCorrect(score)
  const filterCount = { all: items.length, ...score }

  const review = items
    .map((item, index) => ({ item, index, status: answerStatus(item, answers[index]) }))
    .filter((entry) => filter === 'all' || entry.status === filter)

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm md:p-8">
        <p className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
          Kết quả bài làm
        </p>
        <p className="mt-3 text-6xl font-bold text-indigo-600 md:text-7xl">{percent}%</p>
        <p className="mt-3 text-xl font-semibold text-slate-900">{verdict(percent)}</p>
        <p className="mt-1 text-slate-600">
          {score.correct} / {items.length} câu đúng · Thời gian {formatDuration(elapsedMs)}
        </p>

        <dl className="mt-6 grid grid-cols-3 gap-3">
          <StatTile label="Đúng" value={score.correct} className="bg-emerald-50 text-emerald-800" />
          <StatTile label="Sai" value={score.wrong} className="bg-rose-50 text-rose-800" />
          <StatTile label="Bỏ qua" value={score.skipped} className="bg-slate-100 text-slate-700" />
        </dl>

        <div className="mt-6 flex flex-col justify-center gap-3 md:flex-row">
          {onRedoWrong && score.wrong > 0 && (
            <button type="button" onClick={onRedoWrong} className={buttonPrimary}>
              Làm lại các câu sai ({score.wrong})
            </button>
          )}
          <button type="button" onClick={onRetry} className={buttonPrimary}>
            Làm lại bài này
          </button>
          <button type="button" onClick={onRestart} className={buttonSecondary}>
            Đổi cách thiết lập
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Xem lại bài làm</h2>
        <div className="flex flex-wrap gap-2">
          {FILTER_ORDER.map((value) => (
            <Chip key={value} active={filter === value} onClick={() => setFilter(value)}>
              {FILTER_LABELS[value]} <span className="opacity-75">({filterCount[value]})</span>
            </Chip>
          ))}
        </div>

        {review.map(({ item, index, status }) => (
          <QuestionCard
            key={item.question.id}
            item={item}
            selected={answers[index] ?? null}
            status={status}
            revealed
          />
        ))}

        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className={buttonSecondary}
          >
            Về đầu trang
          </button>
        </div>
      </section>
    </div>
  )
}

function StatTile({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className={`rounded-xl p-4 ${className}`}>
      <dt className="text-sm font-medium">{label}</dt>
      <dd className="text-2xl font-bold">{value}</dd>
    </div>
  )
}
