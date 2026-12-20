import type { McqOption, Question } from '../types'

export type Mode = 'practice' | 'test'
export type TypeFilter = 'mcq' | 'tf' | 'all'
/** Khóa phương án người dùng chọn, hoặc null nếu chưa trả lời. */
export type Answer = string | null
export type AnswerStatus = 'correct' | 'wrong' | 'skipped'

/** Khoảng câu hỏi trong danh sách của loại đã chọn: tính từ 1 và bao gồm cả hai đầu. */
export interface QuestionRange {
  from: number
  to: number
}

export interface Setup {
  typeFilter: TypeFilter
  /** Số câu của một bài, hoặc 'all' để làm hết. */
  count: number | 'all'
  /** Có thì chỉ lấy các câu trong khoảng này, bỏ qua `count`. */
  range?: QuestionRange
  mode: Mode
  shuffle: boolean
}

export interface SessionItem {
  question: Question
  /** Phương án hiển thị; giữ đúng thứ tự gốc của đề. */
  options: McqOption[]
}

export interface Session {
  setup: Setup
  items: SessionItem[]
  /** Có mặt khi đây là một vòng lặp: luôn luyện tập và không dùng đồng hồ. */
  round?: number
}

export interface Score {
  correct: number
  wrong: number
  skipped: number
}

export const TF_OPTIONS: McqOption[] = [
  { key: 'Đúng', text: 'Đúng' },
  { key: 'Sai', text: 'Sai' },
]

/** Các mức số câu ngoài "Tất cả"; mức nào nhiều hơn số câu có sẵn thì không hiển thị. */
export const COUNT_CHOICES: readonly number[] = [10, 20, 40]

/** Xáo trộn Fisher–Yates trên bản sao, không sửa mảng gốc. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
  }
  return result
}

/** Danh sách câu của loại đã chọn, giữ nguyên thứ tự của đề. */
export function filterByType(all: readonly Question[], typeFilter: TypeFilter): Question[] {
  return all.filter((question) => typeFilter === 'all' || question.type === typeFilter)
}

/** Cắt khoảng về những câu thực sự có trong danh sách `available` câu; null nếu không còn câu nào. */
export function fitRange(range: QuestionRange, available: number): QuestionRange | null {
  const from = Math.max(1, range.from)
  const to = Math.min(available, range.to)
  return from <= to ? { from, to } : null
}

/** Kết quả kiểm tra hai ô "từ câu … đến câu …": hợp lệ thì có `range`, nếu không thì có `error`. */
export interface RangeCheck {
  range: QuestionRange | null
  error: string | null
}

/** Kiểm tra số người dùng gõ vào hai ô "từ câu … đến câu …" của danh sách `available` câu. */
export function checkRange(from: string, to: string, available: number): RangeCheck {
  if (from.trim() === '' || to.trim() === '') {
    return { range: null, error: 'Hãy nhập số câu ở cả hai ô.' }
  }
  const start = Number(from)
  const end = Number(to)
  if (!Number.isInteger(start) || !Number.isInteger(end)) {
    return { range: null, error: 'Chỉ được nhập số nguyên.' }
  }
  if (start < 1 || start > available || end < 1 || end > available) {
    return { range: null, error: `Câu phải nằm trong khoảng từ 1 đến ${available}.` }
  }
  if (start > end) {
    return { range: null, error: 'Câu bắt đầu phải nhỏ hơn hoặc bằng câu kết thúc.' }
  }
  return { range: { from: start, to: end }, error: null }
}

export function pickQuestions(
  all: readonly Question[],
  setup: Setup,
  random: () => number = Math.random,
): Question[] {
  const pool = filterByType(all, setup.typeFilter)
  if (setup.range) {
    // Chọn khoảng thì lấy trọn các câu trong khoảng; xáo trộn chỉ đổi thứ tự của chúng.
    const fitted = fitRange(setup.range, pool.length)
    const within = fitted ? pool.slice(fitted.from - 1, fitted.to) : []
    return setup.shuffle ? shuffle(within, random) : within
  }
  const ordered = setup.shuffle ? shuffle(pool, random) : pool
  return setup.count === 'all' ? ordered : ordered.slice(0, setup.count)
}

export function createSession(
  all: readonly Question[],
  setup: Setup,
  random: () => number = Math.random,
): Session {
  return {
    setup,
    items: pickQuestions(all, setup, random).map((question) => ({
      question,
      options: question.type === 'mcq' ? question.options : TF_OPTIONS,
    })),
  }
}

export function isCorrect(item: SessionItem, answer: Answer): boolean {
  return answer !== null && answer === item.question.answer
}

export function answerStatus(item: SessionItem, answer: Answer | undefined): AnswerStatus {
  if (answer === null || answer === undefined) return 'skipped'
  return isCorrect(item, answer) ? 'correct' : 'wrong'
}

export function scoreSession(
  session: Session,
  answers: readonly (Answer | undefined)[],
): Score {
  const score: Score = { correct: 0, wrong: 0, skipped: 0 }
  session.items.forEach((item, index) => {
    score[answerStatus(item, answers[index])]++
  })
  return score
}

export function percentCorrect(score: Score): number {
  const total = score.correct + score.wrong + score.skipped
  return total === 0 ? 0 : Math.round((score.correct / total) * 100)
}

export function verdict(percent: number): string {
  if (percent >= 90) return 'Xuất sắc!'
  if (percent >= 75) return 'Làm tốt lắm!'
  if (percent >= 50) return 'Khá ổn, ôn thêm một chút nhé.'
  return 'Cần ôn lại nhiều hơn nhé.'
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`
}
