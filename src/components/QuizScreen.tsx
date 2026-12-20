import { useCallback, useEffect, useRef, useState } from 'react'
import {
  formatDuration,
  scoreSession,
  type Answer,
  type Session,
  type SessionItem,
} from '../lib/quiz'
import { buttonPrimary, buttonSecondary } from '../lib/styles'
import { ConfirmPanel } from './ConfirmPanel'
import { QuestionCard } from './QuestionCard'

interface QuizScreenProps {
  session: Session
  onFinish: (answers: Answer[], elapsedMs: number) => void
  /** Nhận luôn các câu đã trả lời để vòng lặp biết câu nào còn bỏ dở. */
  onQuit: (answers: Answer[]) => void
}

/** Đổi phím bấm thành chỉ số phương án; trả về -1 nếu phím không dùng để chọn. */
function keyToOptionIndex(key: string, item: SessionItem): number {
  if (/^[1-9]$/.test(key)) return Number(key) - 1
  if (item.question.type === 'mcq' && /^[a-d]$/.test(key)) return key.charCodeAt(0) - 97
  if (item.question.type === 'tf') {
    if (key === 'd') return 0
    if (key === 's') return 1
  }
  return -1
}

export function QuizScreen({ session, onFinish, onQuit }: QuizScreenProps) {
  const { items, setup } = session
  const isPractice = setup.mode === 'practice'
  // Vòng lặp: không dùng đồng hồ và dùng chữ "Dừng" thay cho "Thoát".
  const isLoop = session.round !== undefined

  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>(() => items.map(() => null))
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [confirmQuit, setConfirmQuit] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  // Thời điểm bắt đầu làm bài, chỉ lấy một lần khi màn hình được tạo.
  const [startedAt] = useState(() => Date.now())
  const nextButtonRef = useRef<HTMLButtonElement>(null)

  const item = items[index]
  const selected = answers[index] ?? null
  const revealed = isPractice && selected !== null
  const answeredCount = answers.filter((answer) => answer !== null).length
  const unansweredCount = items.length - answeredCount
  const isLast = index === items.length - 1
  // Luyện tập chỉ đi tiếp được sau khi đã trả lời, giống nút "Câu tiếp theo".
  const canGoForward = isPractice ? revealed : !isLast
  const correctCount = scoreSession(session, answers).correct

  const select = useCallback(
    (key: string) => {
      setAnswers((previous) => {
        // Chế độ luyện tập chỉ cho chọn một lần mỗi câu.
        if (previous[index] !== null && isPractice) return previous
        return previous.map((answer, answerIndex) => (answerIndex === index ? key : answer))
      })
    },
    [index, isPractice],
  )

  const goTo = useCallback(
    (nextIndex: number) => {
      setIndex(Math.min(Math.max(nextIndex, 0), items.length - 1))
      setConfirmSubmit(false)
      setConfirmQuit(false)
    },
    [items.length],
  )

  const finish = useCallback(() => {
    onFinish(answers, Date.now() - startedAt)
  }, [answers, onFinish, startedAt])

  // Ở câu cuối của chế độ luyện tập thì "tiếp theo" là xem kết quả.
  const next = useCallback(() => {
    if (isLast) finish()
    else goTo(index + 1)
  }, [finish, goTo, index, isLast])

  useEffect(() => {
    if (isLoop) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [isLoop])

  // Sang câu mới thì cuộn lên đầu để thấy đề bài.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [index])

  // Chọn xong thì đưa con trỏ sang nút "Câu tiếp theo" để bấm Enter được ngay.
  useEffect(() => {
    if (revealed) nextButtonRef.current?.focus()
  }, [revealed, index])

  // Phím số/chữ cái chọn đáp án; phím mũi tên trái/phải chuyển câu.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !item) return

      // Đang hiện bảng hỏi xác nhận thì chờ người dùng quyết định, không chuyển câu.
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const forward = event.key === 'ArrowRight'
        if (confirmSubmit || confirmQuit || !(forward ? canGoForward : index > 0)) return
        event.preventDefault()
        if (forward) next()
        else goTo(index - 1)
        return
      }

      const option = item.options[keyToOptionIndex(event.key.toLowerCase(), item)]
      if (option) select(option.key)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [item, select, index, canGoForward, next, goTo, confirmSubmit, confirmQuit])

  if (!item) return null

  const requestSubmit = () => {
    if (unansweredCount === 0) finish()
    else setConfirmSubmit(true)
  }

  return (
    <div className="space-y-4">
      <header className="sticky top-0 z-10 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-slate-900">
              {session.round !== undefined && (
                <span className="mr-2 rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                  Vòng {session.round}
                </span>
              )}
              Câu {index + 1} / {items.length}
            </p>
            <p className="text-sm text-slate-600">
              {isPractice
                ? `Đúng ${correctCount} · Sai ${answeredCount - correctCount}`
                : `Đã trả lời ${answeredCount}/${items.length}`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {!isLoop && (
              <span className="font-mono text-sm tabular-nums text-slate-600">
                {formatDuration(now - startedAt)}
              </span>
            )}
            <button type="button" onClick={() => setConfirmQuit(true)} className={buttonSecondary}>
              {isLoop ? 'Dừng' : 'Thoát'}
            </button>
          </div>
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${((index + 1) / items.length) * 100}%` }}
          />
        </div>

        {confirmQuit && (
          <ConfirmPanel
            title={isLoop ? 'Dừng vòng lặp?' : 'Thoát bài làm?'}
            body={
              isLoop
                ? 'Các câu chưa làm sẽ được giữ lại trong danh sách câu sai.'
                : 'Các câu đã trả lời vẫn được ghi vào Thống kê, nhưng bài này không tính là hoàn thành.'
            }
            confirmLabel={isLoop ? 'Dừng' : 'Thoát'}
            cancelLabel="Tiếp tục làm"
            onConfirm={() => onQuit(answers)}
            onCancel={() => setConfirmQuit(false)}
          />
        )}
      </header>

      <QuestionCard item={item} selected={selected} revealed={revealed} onSelect={select} />

      {isPractice ? (
        revealed && (
          <div className="flex justify-end">
            <button ref={nextButtonRef} type="button" onClick={next} className={buttonPrimary}>
              {isLast ? 'Xem kết quả' : 'Câu tiếp theo'} →
            </button>
          </div>
        )
      ) : (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
          {confirmSubmit && (
            <ConfirmPanel
              title={`Bạn còn ${unansweredCount} câu chưa trả lời.`}
              body="Những câu này sẽ được tính là bỏ qua."
              confirmLabel="Nộp bài luôn"
              cancelLabel="Làm tiếp"
              onConfirm={finish}
              onCancel={() => setConfirmSubmit(false)}
            />
          )}

          <nav aria-label="Chuyển đến câu khác" className="flex flex-wrap gap-1.5">
            {items.map((entry, entryIndex) => (
              <button
                key={entry.question.id}
                type="button"
                aria-current={entryIndex === index ? 'step' : undefined}
                onClick={() => goTo(entryIndex)}
                className={`h-9 w-9 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  entryIndex === index
                    ? 'bg-indigo-600 text-white'
                    : answers[entryIndex]
                      ? 'bg-slate-700 text-white hover:bg-slate-800'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {entryIndex + 1}
              </button>
            ))}
          </nav>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              className={buttonSecondary}
            >
              ← Câu trước
            </button>
            <div className="flex gap-3">
              {!isLast && (
                <button type="button" onClick={() => goTo(index + 1)} className={buttonSecondary}>
                  Câu sau →
                </button>
              )}
              <button type="button" onClick={requestSubmit} className={buttonPrimary}>
                Nộp bài
              </button>
            </div>
          </div>
        </section>
      )}

      <p className="text-center text-sm text-slate-500">
        Chọn đáp án bằng phím 1–4 hoặc A–D, chuyển câu bằng phím ← →
      </p>
    </div>
  )
}
