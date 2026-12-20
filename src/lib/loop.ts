import type { Question } from '../types'
import {
  answerStatus,
  scoreSession,
  shuffle,
  TF_OPTIONS,
  type Answer,
  type Session,
  type SessionItem,
  type Setup,
} from './quiz'

export interface LoopStats {
  /** Số vòng đã làm xong trong lượt lặp này (vòng đầu là bài làm ban đầu). */
  roundsDone: number
  /** Số lần trả lời sai của từng câu, khóa theo id câu. */
  wrongCounts: Record<string, number>
}

/** Tóm tắt một vòng vừa xong mà vẫn còn câu sai. */
export interface RoundSummary {
  round: number
  correct: number
  total: number
  remainingIds: string[]
}

export type RoundOutcome =
  | { kind: 'done'; stats: LoopStats }
  | { kind: 'continue'; stats: LoopStats; next: Session; summary: RoundSummary }

export const EMPTY_STATS: LoopStats = { roundsDone: 0, wrongCounts: {} }

const STORAGE_KEY = 'trac-nghiem:wrong-ids'

/** Các vòng lặp luôn luyện tập và xáo trộn lại thứ tự câu. */
const loopSetup = (): Setup => ({
  typeFilter: 'all',
  count: 'all',
  mode: 'practice',
  shuffle: true,
})

const toSessionItem = (question: Question): SessionItem => ({
  question,
  options: question.type === 'mcq' ? question.options : TF_OPTIONS,
})

/**
 * Chốt một vòng vừa xong: cộng số lần sai của từng câu, rồi tạo vòng tiếp theo
 * chỉ gồm các câu trả lời SAI (xáo trộn thứ tự). Hết câu sai thì lượt lặp kết thúc.
 */
export function finishRound(
  stats: LoopStats,
  session: Session,
  answers: readonly (Answer | undefined)[],
  random: () => number = Math.random,
): RoundOutcome {
  const wrongItems = session.items.filter(
    (item, index) => answerStatus(item, answers[index]) === 'wrong',
  )
  const newStats: LoopStats = {
    roundsDone: stats.roundsDone + 1,
    wrongCounts: { ...stats.wrongCounts },
  }
  for (const item of wrongItems) {
    const id = item.question.id
    newStats.wrongCounts[id] = (newStats.wrongCounts[id] ?? 0) + 1
  }

  if (wrongItems.length === 0) return { kind: 'done', stats: newStats }

  const items = shuffle(wrongItems, random)
  return {
    kind: 'continue',
    stats: newStats,
    next: { round: newStats.roundsDone + 1, setup: loopSetup(), items },
    summary: {
      round: newStats.roundsDone,
      correct: scoreSession(session, answers).correct,
      total: session.items.length,
      remainingIds: items.map((item) => item.question.id),
    },
  }
}

/** Các câu phải làm lại từ `minWrong` lần trở lên, nhiều lần sai nhất đứng trước. */
export function hardestQuestions(
  stats: LoopStats,
  minWrong = 2,
): { id: string; count: number }[] {
  return Object.entries(stats.wrongCounts)
    .filter(([, count]) => count >= minWrong)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([id, count]) => ({ id, count }))
}

/** Lượt lặp bắt đầu từ danh sách câu sai đã lưu, không qua bài làm ban đầu. */
export function startFromSaved(
  saved: readonly string[],
  all: readonly Question[],
  random: () => number = Math.random,
): { session: Session; stats: LoopStats } {
  const byId = new Map<string, Question>(all.map((question) => [question.id, question]))
  const picked = saved.flatMap((id) => {
    const question = byId.get(id)
    return question ? [question] : []
  })

  return {
    session: {
      round: 1,
      setup: loopSetup(),
      items: shuffle(picked, random).map(toSessionItem),
    },
    // Câu đang nằm trong danh sách nghĩa là đã sai ít nhất một lần.
    stats: {
      roundsDone: 0,
      wrongCounts: Object.fromEntries(picked.map((question) => [question.id, 1])),
    },
  }
}

/**
 * Cập nhật danh sách câu sai đã lưu từ kết quả một vòng:
 * trả lời đúng thì gỡ ra, trả lời sai thì thêm vào, chưa trả lời thì giữ nguyên.
 */
export function applyRoundToSaved(
  saved: readonly string[],
  session: Session,
  answers: readonly (Answer | undefined)[],
): string[] {
  const isAnswered = (id: string, status: 'correct' | 'wrong') =>
    session.items.some(
      (item, index) => item.question.id === id && answerStatus(item, answers[index]) === status,
    )

  const result = saved.filter((id) => !isAnswered(id, 'correct'))
  for (const [index, item] of session.items.entries()) {
    const id = item.question.id
    if (answerStatus(item, answers[index]) === 'wrong' && !result.includes(id)) result.push(id)
  }
  return result
}

/** Đọc danh sách câu sai đã lưu; bộ nhớ trình duyệt lỗi thì coi như rỗng. */
export function loadWrongIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : []
  } catch {
    return []
  }
}

/** Lưu danh sách câu sai; bộ nhớ trình duyệt bị tắt hoặc đầy thì bỏ qua. */
export function saveWrongIds(ids: readonly string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    return
  }
}
