import { useState } from 'react'
import { questions } from '../data'
import type { Question } from '../types'
import { TF_OPTIONS, type SessionItem } from '../lib/quiz'
import {
  confusionScore,
  isConfused,
  LOG_LIMIT,
  questionRecords,
  sortRecords,
  summarize,
  summarizeGroup,
  type GroupSummary,
  type LogEntry,
  type QuestionRecord,
  type RankingSort,
  type StatsStore,
} from '../lib/stats'
import { buttonDanger, buttonSecondary } from '../lib/styles'
import { topicGroups } from '../lib/topics'
import { Badge } from './Badge'
import { Chip } from './Chip'
import { ConfirmPanel } from './ConfirmPanel'
import { QuestionCard } from './QuestionCard'

const SORTS: { value: RankingSort; label: string }[] = [
  { value: 'wrong', label: 'Sai nhiều nhất' },
  { value: 'repeats', label: 'Lặp lại nhiều nhất' },
  { value: 'attempts', label: 'Làm nhiều nhất' },
  { value: 'wrongRate', label: 'Tỉ lệ sai cao nhất' },
]

/** Số mục hiện ra trước khi bấm "Xem thêm". */
const RANKING_STEP = 10
const LOG_STEP = 20
/** Số câu sai hiện ra trong thẻ của mỗi nhóm. */
const WEAK_SHOWN = 5

const percent = (rate: number) => `${Math.round(rate * 100)}%`

const formatTime = (at: number) =>
  new Date(at).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

const toSessionItem = (question: Question): SessionItem => ({
  question,
  options: question.type === 'mcq' ? question.options : TF_OPTIONS,
})

interface StatsScreenProps {
  stats: StatsStore
  onBack: () => void
  onClear: () => void
  /** Luyện tập một vòng chỉ gồm các câu có id cho trước. */
  onPractice: (ids: string[]) => void
  /** Các câu lúc đúng lúc sai, đã xếp câu chưa ổn định hơn lên trước. */
  confusedIds?: string[]
}

export function StatsScreen({
  stats,
  onBack,
  onClear,
  onPractice,
  confusedIds = [],
}: StatsScreenProps) {
  const [sort, setSort] = useState<RankingSort>('wrong')
  const [shownRecords, setShownRecords] = useState(RANKING_STEP)
  const [shownLog, setShownLog] = useState(LOG_STEP)
  const [confirmClear, setConfirmClear] = useState(false)

  const overview = summarize(stats, questions)
  const ranked = sortRecords(questionRecords(stats, questions), sort)
  // Nhóm có nhiều lượt sai và lúc đúng lúc sai hơn đứng trước; nhóm chưa làm câu nào thì không hiện.
  const groups = topicGroups(questions)
    .map((group) => summarizeGroup(group, stats))
    .filter((summary) => summary.attempts > 0)
    .sort((a, b) => confusionScore(b) - confusionScore(a) || b.attempts - a.attempts)
  const entries = [...stats.log].reverse().slice(0, shownLog)
  const questionById = new Map(questions.map((question) => [question.id, question]))
  const isEmpty = overview.attempts === 0

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              Thống kê ôn tập
            </h1>
            <p className="mt-2 text-slate-600">
              Ghi lại trên thiết bị này mọi câu bạn đã trả lời, kể cả trong các bài bỏ dở giữa chừng.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={onBack} className={buttonSecondary}>
              ← Về màn hình chính
            </button>
            {!isEmpty && (
              <button type="button" onClick={() => setConfirmClear(true)} className={buttonDanger}>
                Xóa thống kê
              </button>
            )}
          </div>
        </div>

        {confirmClear && (
          <ConfirmPanel
            title="Xóa toàn bộ thống kê?"
            body="Nhật ký và các con số về câu hỏi sẽ bị xóa vĩnh viễn. Danh sách câu sai được giữ nguyên."
            confirmLabel="Xóa"
            cancelLabel="Giữ lại"
            onConfirm={() => {
              setConfirmClear(false)
              onClear()
            }}
            onCancel={() => setConfirmClear(false)}
          />
        )}
      </header>

      {isEmpty ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-2xl font-bold text-slate-900">Chưa có dữ liệu thống kê</h2>
          <p className="mt-2 text-slate-600">
            Các câu bạn trả lời sẽ được ghi lại ở đây sau mỗi bài làm.
          </p>
        </section>
      ) : (
        <>
          <section aria-label="Tổng quan" className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatTile
              label="Bài đã làm"
              value={overview.sessions}
              className="bg-indigo-50 text-indigo-800"
            />
            <StatTile
              label="Lượt trả lời"
              value={overview.attempts}
              className="bg-slate-100 text-slate-700"
            />
            <StatTile
              label="Câu đã từng làm"
              value={`${overview.touched}/${questions.length}`}
              className="bg-slate-100 text-slate-700"
            />
            <StatTile
              label="Tỉ lệ đúng"
              value={percent(overview.correct / overview.attempts)}
              className="bg-emerald-50 text-emerald-800"
            />
          </section>

          {confusedIds.length > 0 && (
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Câu dễ nhầm lẫn</h2>
                <p className="mt-1 text-slate-600">
                  {confusedIds.length} câu bạn đã lúc trả lời đúng, lúc trả lời sai. Ghi nhớ chưa ổn
                  định, nên làm lại.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onPractice(confusedIds)}
                className={buttonSecondary}
              >
                Làm các câu dễ nhầm lẫn
              </button>
            </section>
          )}

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900">Câu hỏi nổi bật</h2>
            <div className="flex flex-wrap gap-2">
              {SORTS.map((option) => (
                <Chip
                  key={option.value}
                  active={sort === option.value}
                  onClick={() => setSort(option.value)}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
            <ul className="space-y-2">
              {ranked.slice(0, shownRecords).map((record) => (
                <RecordRow key={record.question.id} record={record} />
              ))}
            </ul>
            {ranked.length > shownRecords && (
              <button
                type="button"
                onClick={() => setShownRecords(ranked.length)}
                className={buttonSecondary}
              >
                Xem thêm {ranked.length - shownRecords} câu
              </button>
            )}
          </section>

          <section className="space-y-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Nhóm câu hỏi có thể gây nhầm lẫn</h2>
              <p className="mt-1 text-slate-600">
                Các câu được phân theo chủ đề. Nhóm có nhiều lượt sai và nhiều lần lúc đúng lúc sai
                hơn sẽ đứng trước.
              </p>
            </div>
            <ul className="space-y-3">
              {groups.map((summary) => (
                <GroupCard key={summary.group.topic.id} summary={summary} onPractice={onPractice} />
              ))}
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900">Nhật ký gần đây</h2>
            <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-sm">
              {entries.map((entry, entryIndex) => (
                <LogRow
                  key={`${entry.at}-${entry.id}-${entryIndex}`}
                  entry={entry}
                  text={questionById.get(entry.id)?.question ?? 'Không tìm thấy nội dung câu.'}
                />
              ))}
            </ul>
            {stats.log.length > shownLog && (
              <button
                type="button"
                onClick={() => setShownLog(stats.log.length)}
                className={buttonSecondary}
              >
                Xem thêm {stats.log.length - shownLog} lượt
              </button>
            )}
            <p className="text-sm text-slate-500">
              Nhật ký chỉ giữ {LOG_LIMIT} lượt gần nhất; các con số tổng hợp vẫn tính đủ.
            </p>
          </section>
        </>
      )}
    </div>
  )
}

function StatTile({
  label,
  value,
  className,
}: {
  label: string
  value: number | string
  className: string
}) {
  return (
    <div className={`rounded-xl p-4 ${className}`}>
      <p className="text-sm font-medium">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  )
}

/** Một câu trong bảng xếp hạng; bấm vào thì hiện đề bài, đáp án và giải thích. */
function RecordRow({ record }: { record: QuestionRecord }) {
  const [open, setOpen] = useState(false)
  const { question, tally, wrongRate, memoryRate, trap } = record
  const trapLetter =
    trap && question.type === 'mcq'
      ? String.fromCharCode(65 + question.options.indexOf(trap))
      : ''

  return (
    <li className="space-y-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="w-full rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        <span className="flex items-start gap-3">
          <Badge tone="muted">{question.id}</Badge>
          <span className="line-clamp-2 flex-1 text-slate-900">{question.question}</span>
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
          <span>
            Làm <span className="font-semibold text-slate-900">{tally.attempts}</span>
          </span>
          <span>
            Sai <span className="font-semibold text-rose-700">{tally.wrong}</span>
          </span>
          <span>
            Lặp lại <span className="font-semibold text-slate-900">{tally.repeats}</span>
          </span>
          <span>
            Tỉ lệ sai <span className="font-semibold text-slate-900">{percent(wrongRate)}</span>
          </span>
          <span>
            Ghi nhớ <span className="font-semibold text-slate-900">{percent(memoryRate)}</span>
          </span>
          {isConfused(tally) && <Badge tone="warning">Dễ nhầm lẫn</Badge>}
          {tally.flips > 0 && <Badge tone="warning">Lúc đúng lúc sai {tally.flips} lần</Badge>}
        </span>
        {trap && (
          <span className="mt-2 block text-sm text-slate-600">
            Hay chọn nhầm: {trapLetter}. {trap.text}
          </span>
        )}
      </button>
      {open && (
        <QuestionCard
          item={toSessionItem(question)}
          selected={tally.lastChoice}
          status={tally.last ?? undefined}
          revealed
        />
      )}
    </li>
  )
}

function GroupCard({
  summary,
  onPractice,
}: {
  summary: GroupSummary
  onPractice: (ids: string[]) => void
}) {
  const { group, touched, attempts, wrong, repeats, flips, weak } = summary

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-slate-900">{group.topic.name}</h3>
          <p className="mt-1 text-sm text-slate-600">
            Đã làm {touched}/{group.questions.length} câu · Sai {wrong}/{attempts} lượt · Lặp lại{' '}
            {repeats} · Lúc đúng lúc sai {flips}
          </p>
        </div>
        {weak.length > 0 && (
          <button
            type="button"
            onClick={() => onPractice(weak.map((record) => record.question.id))}
            className={buttonSecondary}
          >
            Luyện tập {weak.length} câu sai
          </button>
        )}
      </div>

      <div
        aria-hidden="true"
        title={`Tỉ lệ sai ${percent(attempts > 0 ? wrong / attempts : 0)}`}
        className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className="h-full rounded-full bg-rose-500"
          style={{ width: `${attempts > 0 ? (wrong / attempts) * 100 : 0}%` }}
        />
      </div>

      {weak.length === 0 ? (
        <p className="mt-3 text-sm text-emerald-700">Chưa có lượt sai nào trong nhóm này.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {weak.slice(0, WEAK_SHOWN).map((record) => (
            <WeakRow key={record.question.id} record={record} />
          ))}
        </ul>
      )}
      {weak.length > WEAK_SHOWN && (
        <p className="mt-2 text-sm text-slate-500">và {weak.length - WEAK_SHOWN} câu sai khác.</p>
      )}
    </li>
  )
}

function WeakRow({ record }: { record: QuestionRecord }) {
  const { question, tally } = record
  return (
    <li className="flex items-center gap-3 text-sm">
      <Badge tone="muted">{question.id}</Badge>
      <span className="min-w-0 flex-1 truncate text-slate-900" title={question.question}>
        {question.question}
      </span>
      <span className="shrink-0 text-slate-600">
        sai {tally.wrong}/{tally.attempts}
      </span>
    </li>
  )
}

function LogRow({ entry, text }: { entry: LogEntry; text: string }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
      <span className="w-24 shrink-0 tabular-nums text-slate-500">{formatTime(entry.at)}</span>
      <Badge tone={entry.outcome === 'correct' ? 'success' : 'error'}>
        {entry.outcome === 'correct' ? 'Trả lời đúng' : 'Trả lời sai'}
      </Badge>
      <Badge tone="muted">{entry.id}</Badge>
      <span className="min-w-0 flex-1 truncate text-slate-900" title={text}>
        {text}
      </span>
      <span className="text-slate-500">
        {entry.mode === 'practice' ? 'Luyện tập' : 'Kiểm tra'}
        {entry.round !== undefined && ` · Vòng ${entry.round}`}
      </span>
    </li>
  )
}
