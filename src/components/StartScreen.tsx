import { useState, type ReactNode } from 'react'
import { questionCounts, questions } from '../data'
import {
  checkRange,
  COUNT_CHOICES,
  filterByType,
  fitRange,
  type Mode,
  type Setup,
  type TypeFilter,
} from '../lib/quiz'
import { type Overview } from '../lib/stats'
import { buttonPrimary, buttonSecondary } from '../lib/styles'
import { Chip } from './Chip'

interface StartScreenProps {
  onStart: (setup: Setup) => void
  /** Số câu sai đang được lưu giữa các lần mở app. */
  savedWrongCount?: number
  /** Luyện tập ngay các câu sai đã lưu. */
  onPracticeSaved?: () => void
  /** Tóm tắt thống kê; null khi chưa có lượt trả lời nào. */
  statsSummary?: Overview | null
  /** Mở màn hình thống kê chi tiết. */
  onOpenStats?: () => void
  /** Số câu lúc đúng lúc sai, lấy từ thống kê. */
  confusedCount?: number
  /** Luyện tập các câu dễ nhầm lẫn. */
  onPracticeConfused?: () => void
}

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'mcq', label: 'Trắc nghiệm' },
  { value: 'tf', label: 'Đúng – Sai' },
]

const MODE_OPTIONS: { value: Mode; title: string; description: string }[] = [
  {
    value: 'practice',
    title: 'Luyện tập',
    description: 'Biết đúng hay sai và xem giải thích ngay sau mỗi câu.',
  },
  {
    value: 'test',
    title: 'Kiểm tra',
    description: 'Trả lời hết rồi nộp bài mới biết kết quả, giống như khi thi.',
  },
]

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'

const numberInput =
  'w-24 rounded-xl border px-3 py-2 text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'

/** Số người dùng đang gõ vào hai ô "từ câu … đến câu …"; giữ dạng chuỗi để gõ được từng ký tự. */
interface RangeDraft {
  from: string
  to: string
}

export function StartScreen({
  onStart,
  savedWrongCount = 0,
  onPracticeSaved,
  statsSummary,
  onOpenStats,
  confusedCount = 0,
  onPracticeConfused,
}: StartScreenProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [count, setCount] = useState<Setup['count']>('all')
  const [range, setRange] = useState<RangeDraft | null>(null)
  const [mode, setMode] = useState<Mode>('practice')
  const [shuffleQuestions, setShuffleQuestions] = useState(false)

  const available = questionCounts[typeFilter]
  const countChoices = COUNT_CHOICES.filter((choice) => choice < available)
  const ids = filterByType(questions, typeFilter).map((question) => question.id)
  const checkedRange = range && checkRange(range.from, range.to, available)
  const validRange = checkedRange?.range ?? null
  const rangeError = checkedRange?.error ?? null
  // Ghi rõ câu đầu và câu cuối để người dùng biết khoảng mình chọn gồm những câu nào.
  const rangeNote =
    validRange &&
    `${validRange.to - validRange.from + 1} câu: ${ids[validRange.from - 1]} – ${ids[validRange.to - 1]}`

  const changeType = (next: TypeFilter) => {
    setTypeFilter(next)
    // Số câu đang chọn không còn hợp lệ thì quay về "Tất cả".
    if (count !== 'all' && count >= questionCounts[next]) setCount('all')
    // Khoảng đang chọn vượt ra ngoài danh sách mới thì cắt cho vừa; không còn câu nào thì bỏ chọn.
    if (range) {
      const start = Number(range.from)
      const end = Number(range.to)
      if (Number.isInteger(start) && Number.isInteger(end)) {
        const fitted = fitRange({ from: start, to: end }, questionCounts[next])
        setRange(fitted && { from: String(fitted.from), to: String(fitted.to) })
      }
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
          Trắc nghiệm ôn tập
        </h1>
        <p className="mt-2 text-slate-600">
          {questionCounts.mcq} câu trắc nghiệm và {questionCounts.tf} câu Đúng – Sai, mỗi câu kèm
          giải thích.
        </p>
      </header>

      <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
        <SettingGroup label="Loại câu hỏi">
          {TYPE_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              active={typeFilter === option.value}
              onClick={() => changeType(option.value)}
            >
              {option.label}{' '}
              <span className="opacity-75">({questionCounts[option.value]})</span>
            </Chip>
          ))}
        </SettingGroup>

        <SettingGroup label="Phạm vi câu hỏi">
          <Chip
            active={range === null && count === 'all'}
            onClick={() => {
              setCount('all')
              setRange(null)
            }}
          >
            Tất cả <span className="opacity-75">({available})</span>
          </Chip>
          {countChoices.map((choice) => (
            <Chip
              key={choice}
              active={range === null && count === choice}
              onClick={() => {
                setCount(choice)
                setRange(null)
              }}
            >
              {choice} câu
            </Chip>
          ))}
          <Chip
            active={range !== null}
            onClick={() => setRange(range ?? { from: '1', to: String(available) })}
          >
            Từ câu … đến câu …
          </Chip>

          {range && (
            <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-700">
              <label className="flex items-center gap-2">
                Từ câu
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={available}
                  step={1}
                  value={range.from}
                  onChange={(event) => setRange({ ...range, from: event.target.value })}
                  aria-invalid={rangeError !== null}
                  aria-describedby="range-note"
                  autoFocus
                  onFocus={(event) => event.currentTarget.select()}
                  className={`${numberInput} ${rangeError ? 'border-rose-500' : 'border-slate-300'}`}
                />
              </label>
              <label className="flex items-center gap-2">
                đến câu
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={available}
                  step={1}
                  value={range.to}
                  onChange={(event) => setRange({ ...range, to: event.target.value })}
                  aria-invalid={rangeError !== null}
                  aria-describedby="range-note"
                  className={`${numberInput} ${rangeError ? 'border-rose-500' : 'border-slate-300'}`}
                />
              </label>
              <p
                id="range-note"
                aria-live="polite"
                className={rangeError ? 'text-rose-700' : 'text-slate-500'}
              >
                {rangeError ?? rangeNote}
              </p>
            </div>
          )}
        </SettingGroup>

        <SettingGroup label="Chế độ làm bài">
          <div role="radiogroup" className="grid gap-3 md:grid-cols-2">
            {MODE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={mode === option.value}
                onClick={() => setMode(option.value)}
                className={`rounded-xl border-2 p-4 text-left transition-colors ${focusRing} ${
                  mode === option.value
                    ? 'border-indigo-500 bg-indigo-50'
                    : 'border-slate-200 bg-white hover:border-indigo-400'
                }`}
              >
                <span className="block font-semibold text-slate-900">{option.title}</span>
                <span className="mt-1 block text-sm text-slate-600">{option.description}</span>
              </button>
            ))}
          </div>
        </SettingGroup>

        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={shuffleQuestions}
            onChange={(event) => setShuffleQuestions(event.target.checked)}
            className="mt-1 h-4 w-4 accent-indigo-600"
          />
          <span>
            <span className="font-medium text-slate-900">Xáo trộn thứ tự câu hỏi</span>
            <span className="block text-sm text-slate-600">
              Các phương án A–D vẫn giữ nguyên thứ tự, vì phần giải thích nhắc đến các chữ cái này.
            </span>
          </span>
        </label>

        <button
          type="button"
          // Đang chọn khoảng mà hai số chưa hợp lệ thì chưa cho bắt đầu.
          disabled={range !== null && validRange === null}
          onClick={() =>
            onStart({
              typeFilter,
              count,
              range: validRange ?? undefined,
              mode,
              shuffle: shuffleQuestions,
            })
          }
          className={`w-full text-lg md:w-auto ${buttonPrimary}`}
        >
          Bắt đầu làm bài
        </button>
      </section>

      {onPracticeSaved && savedWrongCount > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-slate-700">
            Bạn đang lưu{' '}
            <span className="font-semibold text-slate-900">{savedWrongCount} câu sai</span> từ các
            lần làm trước.
          </p>
          <button type="button" onClick={onPracticeSaved} className={buttonSecondary}>
            Luyện tập các câu này
          </button>
        </section>
      )}

      {onPracticeConfused && confusedCount > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-slate-700">
            Có{' '}
            <span className="font-semibold text-slate-900">{confusedCount} câu dễ nhầm lẫn</span>:
            bạn đã lúc trả lời đúng, lúc trả lời sai.
          </p>
          <button type="button" onClick={onPracticeConfused} className={buttonSecondary}>
            Làm các câu dễ nhầm lẫn
          </button>
        </section>
      )}

      {onOpenStats && statsSummary && statsSummary.attempts > 0 && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-slate-700">
            Bạn đã trả lời{' '}
            <span className="font-semibold text-slate-900">{statsSummary.attempts} lượt</span> ở{' '}
            <span className="font-semibold text-slate-900">
              {statsSummary.touched}/{questions.length} câu
            </span>
            , đúng {Math.round((statsSummary.correct / statsSummary.attempts) * 100)}%.
            {statsSummary.worst && (
              <>
                {' '}
                Câu sai nhiều nhất:{' '}
                <span className="font-semibold text-rose-700">
                  {statsSummary.worst.question.id}
                </span>{' '}
                ({statsSummary.worst.tally.wrong} lượt).
              </>
            )}
          </p>
          <button type="button" onClick={onOpenStats} className={buttonSecondary}>
            Xem thống kê
          </button>
        </section>
      )}

      <p className="text-sm text-slate-500">
        Khi làm bài, bạn có thể chọn đáp án bằng phím 1–4 hoặc A–D, và chuyển câu bằng phím ← →.
      </p>
    </div>
  )
}

function SettingGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-slate-700">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
