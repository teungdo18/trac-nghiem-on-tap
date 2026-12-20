import { questions } from '../data'
import { hardestQuestions, type LoopStats, type RoundSummary } from '../lib/loop'
import { buttonPrimary, buttonSecondary } from '../lib/styles'
import { Badge } from './Badge'

interface RoundSummaryScreenProps {
  summary: RoundSummary
  onNext: () => void
  onStop: () => void
}

export function RoundSummaryScreen({ summary, onNext, onStop }: RoundSummaryScreenProps) {
  const remaining = summary.remainingIds.length

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm md:p-8">
      <p className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Vòng lặp</p>
      <h1 className="mt-3 text-2xl font-bold text-slate-900 md:text-3xl">
        Vòng {summary.round}: đúng {summary.correct}/{summary.total}, còn {remaining} câu sai
      </h1>
      <p className="mt-3 text-slate-600">Các câu còn sai: {summary.remainingIds.join(', ')}</p>

      <div className="mt-6 flex flex-col justify-center gap-3 md:flex-row">
        <button type="button" onClick={onNext} className={buttonPrimary}>
          Làm vòng tiếp
        </button>
        <button type="button" onClick={onStop} className={buttonSecondary}>
          Dừng
        </button>
      </div>
    </section>
  )
}

interface LoopDoneScreenProps {
  stats: LoopStats
  onHome: () => void
}

export function LoopDoneScreen({ stats, onHome }: LoopDoneScreenProps) {
  const hard = hardestQuestions(stats)
  const textOf = (id: string) =>
    questions.find((question) => question.id === id)?.question ?? 'Không tìm thấy nội dung câu.'

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm md:p-8">
        <p className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Hoàn thành</p>
        <h1 className="mt-3 text-3xl font-bold text-slate-900 md:text-4xl">Không còn câu sai!</h1>
        <p className="mt-2 text-lg text-slate-600">
          Bạn đã làm xong {stats.roundsDone} vòng.
        </p>
        <div className="mt-6 flex justify-center">
          <button type="button" onClick={onHome} className={buttonPrimary}>
            Về màn hình chính
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-slate-900">Các câu phải làm lại từ 2 lần trở lên</h2>
        {hard.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-600 shadow-sm">
            Không có câu nào.
          </p>
        ) : (
          <ul className="space-y-3">
            {hard.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <Badge tone="neutral">{entry.id}</Badge>
                <span className="min-w-40 flex-1 text-slate-900">{textOf(entry.id)}</span>
                <span className="text-sm font-semibold text-rose-700">Sai {entry.count} lần</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
