import type { McqOption, Question } from '../types'
import { isCorrect, type Answer, type Mode, type Session } from './quiz'
import type { TopicGroup } from './topics'

/** Kết quả của một lượt trả lời đã ghi nhận. */
export type Outcome = 'correct' | 'wrong'

/** Một lượt trả lời trong nhật ký; câu bỏ qua không được ghi. */
export interface LogEntry {
  /** Thời điểm ghi nhận (ms). */
  at: number
  id: string
  outcome: Outcome
  /** Khóa phương án người dùng chọn. */
  choice: string
  mode: Mode
  /** Vòng lặp nếu lượt này nằm trong một vòng lặp. */
  round?: number
}

export interface QuestionTally {
  /** Số lượt trả lời, đúng hoặc sai. */
  attempts: number
  correct: number
  wrong: number
  /** Số lượt làm lại trong vòng lặp, tức là vòng 2 trở đi. */
  repeats: number
  /** Số lần kết quả đổi so với lượt trước đó của cùng một câu (đúng ↔ sai). */
  flips: number
  /** Số lần chọn từng phương án, khóa theo khóa phương án. */
  choices: Record<string, number>
  last: Outcome | null
  /** Khóa phương án chọn ở lượt gần nhất. */
  lastChoice: string | null
  lastAt: number | null
}

export interface StatsStore {
  version: 1
  /** Số bài đã ghi nhận; các vòng lặp tiếp nối một bài không tính thành bài mới. */
  sessions: number
  questions: Record<string, QuestionTally>
  /** Các lượt gần nhất, cũ nhất đứng trước. */
  log: LogEntry[]
}

/** Số lượt giữ lại trong nhật ký; các con số tổng hợp thì không bị cắt. */
export const LOG_LIMIT = 200

const STORAGE_KEY = 'trac-nghiem:stats'

export const EMPTY_TALLY: QuestionTally = {
  attempts: 0,
  correct: 0,
  wrong: 0,
  repeats: 0,
  flips: 0,
  choices: {},
  last: null,
  lastChoice: null,
  lastAt: null,
}

export const EMPTY_STORE: StatsStore = { version: 1, sessions: 0, questions: {}, log: [] }

/**
 * Ghi các câu đã trả lời của một bài hoặc một vòng lặp vào thống kê.
 * Câu bỏ qua không tính; vòng lặp từ vòng 2 trở đi là "làm lại" và không tăng số bài.
 */
export function recordRound(
  store: StatsStore,
  session: Session,
  answers: readonly (Answer | undefined)[],
  at: number = Date.now(),
): StatsStore {
  const isRepeat = (session.round ?? 1) > 1
  const questions = { ...store.questions }
  const log = [...store.log]
  let answered = 0

  session.items.forEach((item, index) => {
    const choice = answers[index]
    // Câu bỏ qua thì không ghi.
    if (choice === null || choice === undefined) return
    const outcome: Outcome = isCorrect(item, choice) ? 'correct' : 'wrong'
    const id = item.question.id
    const previous = questions[id] ?? EMPTY_TALLY
    // "Lúc đúng lúc sai": kết quả lượt này khác kết quả lượt trước của cùng câu.
    const flipped = previous.last !== null && previous.last !== outcome

    questions[id] = {
      attempts: previous.attempts + 1,
      correct: previous.correct + (outcome === 'correct' ? 1 : 0),
      wrong: previous.wrong + (outcome === 'wrong' ? 1 : 0),
      repeats: previous.repeats + (isRepeat ? 1 : 0),
      flips: previous.flips + (flipped ? 1 : 0),
      choices: { ...previous.choices, [choice]: (previous.choices[choice] ?? 0) + 1 },
      last: outcome,
      lastChoice: choice,
      lastAt: at,
    }
    log.push({ at, id, outcome, choice, mode: session.setup.mode, round: session.round })
    answered++
  })

  // Không có câu nào được trả lời thì không ghi nhận gì, kể cả số bài.
  if (answered === 0) return store

  return {
    version: 1,
    sessions: store.sessions + (isRepeat ? 0 : 1),
    questions,
    log: log.slice(-LOG_LIMIT),
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isOutcome = (value: unknown): value is Outcome => value === 'correct' || value === 'wrong'

function isTally(value: unknown): value is QuestionTally {
  if (!isRecord(value)) return false
  const countFields = ['attempts', 'correct', 'wrong', 'repeats', 'flips']
  return (
    countFields.every((field) => typeof value[field] === 'number') &&
    isRecord(value.choices) &&
    (value.last === null || isOutcome(value.last)) &&
    (value.lastChoice === null || typeof value.lastChoice === 'string')
  )
}

function isLogEntry(value: unknown): value is LogEntry {
  if (!isRecord(value)) return false
  return (
    typeof value.at === 'number' &&
    typeof value.id === 'string' &&
    isOutcome(value.outcome) &&
    typeof value.choice === 'string' &&
    (value.mode === 'practice' || value.mode === 'test')
  )
}

/** Đọc chuỗi đã lưu; dữ liệu hỏng từng phần thì bỏ phần hỏng, giữ phần còn lại. */
function parseStats(raw: string | null): StatsStore {
  if (!raw) return EMPTY_STORE
  try {
    const parsed: unknown = JSON.parse(raw)
    if (
      !isRecord(parsed) ||
      parsed.version !== 1 ||
      typeof parsed.sessions !== 'number' ||
      !isRecord(parsed.questions) ||
      !Array.isArray(parsed.log)
    ) {
      return EMPTY_STORE
    }
    const tallies = Object.entries(parsed.questions).filter(
      (entry): entry is [string, QuestionTally] => isTally(entry[1]),
    )
    return {
      version: 1,
      sessions: parsed.sessions,
      questions: Object.fromEntries(tallies),
      log: parsed.log.filter(isLogEntry),
    }
  } catch {
    return EMPTY_STORE
  }
}

/** Đọc thống kê đã lưu; bộ nhớ trình duyệt lỗi hoặc dữ liệu khác phiên bản thì coi như rỗng. */
export function loadStats(): StatsStore {
  try {
    return parseStats(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return EMPTY_STORE
  }
}

/** Lưu thống kê; bộ nhớ trình duyệt bị tắt hoặc đầy thì bỏ qua. */
export function saveStats(store: StatsStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {
    return
  }
}

/** Xóa thống kê đã lưu. */
export function clearStats(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    return
  }
}

export interface QuestionRecord {
  question: Question
  tally: QuestionTally
  /** Tỉ lệ sai trên số lượt, từ 0 đến 1. */
  wrongRate: number
  /** Tỉ lệ đúng trên số lượt, tức mức ghi nhớ, từ 0 đến 1. */
  memoryRate: number
  /** Phương án sai được chọn nhiều nhất; null nếu chưa bao giờ chọn nhầm. */
  trap: McqOption | null
}

/** Phương án sai được chọn nhiều nhất; hòa thì lấy phương án đứng trước. */
function favoriteWrongOption(question: Question, tally: QuestionTally): McqOption | null {
  if (question.type !== 'mcq') return null
  let best: McqOption | null = null
  let bestCount = 0
  for (const option of question.options) {
    if (option.key === question.answer) continue
    const count = tally.choices[option.key] ?? 0
    if (count > bestCount) {
      best = option
      bestCount = count
    }
  }
  return best
}

/** Các câu đã từng trả lời, giữ thứ tự ngân hàng đề; câu không còn trong ngân hàng thì bỏ qua. */
export function questionRecords(store: StatsStore, all: readonly Question[]): QuestionRecord[] {
  return all.flatMap((question) => {
    const tally = store.questions[question.id]
    if (!tally || tally.attempts === 0) return []
    return [
      {
        question,
        tally,
        wrongRate: tally.wrong / tally.attempts,
        memoryRate: tally.correct / tally.attempts,
        trap: favoriteWrongOption(question, tally),
      },
    ]
  })
}

export type RankingSort = 'wrong' | 'repeats' | 'attempts' | 'wrongRate'

/** Sắp theo tiêu chí chọn, hòa thì xếp theo số lượt sai rồi theo id câu. */
export function sortRecords(records: QuestionRecord[], sort: RankingSort): QuestionRecord[] {
  const key = (record: QuestionRecord) => (sort === 'wrongRate' ? record.wrongRate : record.tally[sort])
  return [...records].sort(
    (a, b) =>
      key(b) - key(a) ||
      b.tally.wrong - a.tally.wrong ||
      a.question.id.localeCompare(b.question.id),
  )
}

export interface GroupSummary {
  group: TopicGroup
  /** Số câu trong nhóm đã từng trả lời. */
  touched: number
  attempts: number
  wrong: number
  repeats: number
  flips: number
  /** Các câu có ít nhất một lượt sai, câu sai nhiều nhất đứng trước. */
  weak: QuestionRecord[]
}

export function summarizeGroup(group: TopicGroup, store: StatsStore): GroupSummary {
  const records = questionRecords(store, group.questions)
  const total = (field: 'attempts' | 'wrong' | 'repeats' | 'flips') =>
    records.reduce((sum, record) => sum + record.tally[field], 0)
  return {
    group,
    touched: records.length,
    attempts: total('attempts'),
    wrong: total('wrong'),
    repeats: total('repeats'),
    flips: total('flips'),
    weak: sortRecords(
      records.filter((record) => record.tally.wrong > 0),
      'wrong',
    ),
  }
}

/** Mức dễ gây nhầm lẫn của một nhóm: số lượt sai cộng số lần lúc đúng lúc sai. */
export function confusionScore(summary: GroupSummary): number {
  return summary.wrong + summary.flips
}

/**
 * Câu dễ nhầm lẫn: đã vừa trả lời đúng vừa trả lời sai, nên trí nhớ chưa ổn định.
 * Câu luôn sai chỉ nằm trong danh sách câu sai, chưa bị xếp vào nhóm này.
 */
export function isConfused(tally: QuestionTally): boolean {
  return tally.correct > 0 && tally.wrong > 0
}

/** Các câu dễ nhầm lẫn: lúc đúng lúc sai nhiều hơn đứng trước, rồi tới tỉ lệ sai. */
export function confusedQuestions(store: StatsStore, all: readonly Question[]): QuestionRecord[] {
  return questionRecords(store, all)
    .filter((record) => isConfused(record.tally))
    .sort(
      (a, b) =>
        b.tally.flips - a.tally.flips ||
        b.wrongRate - a.wrongRate ||
        a.question.id.localeCompare(b.question.id),
    )
}

export interface Overview {
  sessions: number
  attempts: number
  correct: number
  /** Số câu khác nhau đã từng trả lời. */
  touched: number
  /** Câu có nhiều lượt sai nhất; null nếu chưa có lượt sai nào. */
  worst: QuestionRecord | null
}

export function summarize(store: StatsStore, all: readonly Question[]): Overview {
  const records = questionRecords(store, all)
  return {
    sessions: store.sessions,
    attempts: records.reduce((sum, record) => sum + record.tally.attempts, 0),
    correct: records.reduce((sum, record) => sum + record.tally.correct, 0),
    touched: records.length,
    worst: records.some((record) => record.tally.wrong > 0) ? sortRecords(records, 'wrong')[0] : null,
  }
}
