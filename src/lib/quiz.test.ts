import { describe, expect, it } from 'vitest'
import { questions } from '../data'
import type { Question } from '../types'
import {
  checkRange,
  createSession,
  filterByType,
  fitRange,
  formatDuration,
  percentCorrect,
  pickQuestions,
  scoreSession,
  shuffle,
  verdict,
  type Setup,
} from './quiz'

const mcq = (id: string): Question => ({
  id,
  type: 'mcq',
  question: `Câu ${id}`,
  answer: 'A',
  explanation: '',
  uncertain: false,
  options: [
    { key: 'A', text: 'Đáp án A' },
    { key: 'B', text: 'Đáp án B' },
  ],
})

const tf = (id: string): Question => ({
  id,
  type: 'tf',
  question: `Câu ${id}`,
  answer: 'Đúng',
  explanation: '',
  uncertain: false,
})

const bank: Question[] = [mcq('M1'), mcq('M2'), mcq('M3'), tf('T1'), tf('T2')]

const setup = (overrides: Partial<Setup> = {}): Setup => ({
  typeFilter: 'all',
  count: 'all',
  mode: 'practice',
  shuffle: false,
  ...overrides,
})

/** Nguồn ngẫu nhiên tái lập được. */
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state * 9301 + 49297) % 233280
    return state / 233280
  }
}

describe('shuffle', () => {
  it('keeps every element and leaves the input untouched', () => {
    const input = [1, 2, 3, 4, 5]
    const output = shuffle(input, seeded(7))

    expect(output).toHaveLength(input.length)
    expect([...output].sort()).toEqual(input)
    expect(input).toEqual([1, 2, 3, 4, 5])
  })

  it('returns the same order for the same random source', () => {
    expect(shuffle(bank, seeded(3)).map((q) => q.id)).toEqual(
      shuffle(bank, seeded(3)).map((q) => q.id),
    )
  })

  it('actually reorders for some random source', () => {
    const ids = bank.map((q) => q.id)
    const orders = new Set(
      Array.from({ length: 20 }, (_, seed) => shuffle(bank, seeded(seed)).map((q) => q.id).join()),
    )

    expect(orders.size).toBeGreaterThan(1)
    expect(ids).toHaveLength(5)
  })
})

describe('pickQuestions', () => {
  it('filters by question type', () => {
    expect(pickQuestions(bank, setup({ typeFilter: 'mcq' })).map((q) => q.id)).toEqual([
      'M1',
      'M2',
      'M3',
    ])
    expect(pickQuestions(bank, setup({ typeFilter: 'tf' })).map((q) => q.id)).toEqual(['T1', 'T2'])
  })

  it('slices to the requested count and keeps the original order by default', () => {
    expect(pickQuestions(bank, setup({ count: 2 })).map((q) => q.id)).toEqual(['M1', 'M2'])
  })

  it('never returns more questions than are available', () => {
    expect(pickQuestions(bank, setup({ typeFilter: 'tf', count: 40 }))).toHaveLength(2)
  })
})

describe('createSession', () => {
  it('offers exactly Đúng / Sai for true-false questions', () => {
    const session = createSession(bank, setup())

    expect(session.items[0].options).toHaveLength(2)
    expect(session.items[3].options.map((o) => o.key)).toEqual(['Đúng', 'Sai'])
  })

  it('pulls the real question bank in the expected sizes', () => {
    expect(createSession(questions, setup()).items).toHaveLength(128)
    expect(createSession(questions, setup({ typeFilter: 'mcq' })).items).toHaveLength(96)
    expect(createSession(questions, setup({ typeFilter: 'tf' })).items).toHaveLength(32)
  })

  it('gives a shuffled 20-question session 20 distinct questions', () => {
    const session = createSession(questions, setup({ count: 20, shuffle: true }), seeded(11))
    const ids = session.items.map((item) => item.question.id)

    expect(ids).toHaveLength(20)
    expect(new Set(ids).size).toBe(20)
  })
})

describe('question range', () => {
  const range = (from: number, to: number) => ({ range: { from, to } })

  it('takes the inclusive slice of the list for the chosen type', () => {
    expect(pickQuestions(bank, setup(range(2, 4))).map((q) => q.id)).toEqual(['M2', 'M3', 'T1'])
    expect(pickQuestions(bank, setup({ typeFilter: 'mcq', ...range(2, 3) })).map((q) => q.id)).toEqual([
      'M2',
      'M3',
    ])
  })

  it('overrides the question count', () => {
    expect(pickQuestions(bank, setup({ count: 2, ...range(3, 5) })).map((q) => q.id)).toEqual([
      'M3',
      'T1',
      'T2',
    ])
  })

  it('keeps every question of the range when shuffling, only in a new order', () => {
    const picked = pickQuestions(bank, setup({ ...range(2, 4), shuffle: true }), seeded(9))

    expect(picked).toHaveLength(3)
    expect(picked.map((q) => q.id).sort()).toEqual(['M2', 'M3', 'T1'])
  })

  it('follows the id numbers of the real bank', () => {
    // 96 câu trắc nghiệm đứng trước 32 câu Đúng – Sai nên ở "Tất cả" câu 97 là DS01.
    const ids = createSession(questions, setup({ typeFilter: 'mcq', ...range(50, 60) })).items.map(
      (item) => item.question.id,
    )
    expect(ids).toHaveLength(11)
    expect([ids[0], ids.at(-1)]).toEqual(['TN50', 'TN60'])
    expect(createSession(questions, setup({ ...range(97, 97) })).items[0].question.id).toBe('DS01')
    expect(createSession(questions, setup({ typeFilter: 'tf', ...range(5, 5) })).items[0].question.id).toBe(
      'DS05',
    )
  })

  it('never falls outside the list', () => {
    expect(pickQuestions(bank, setup(range(0, 2))).map((q) => q.id)).toEqual(['M1', 'M2'])
    expect(pickQuestions(bank, setup(range(4, 99))).map((q) => q.id)).toEqual(['T1', 'T2'])
    expect(pickQuestions(bank, setup(range(9, 10)))).toEqual([])
  })
})

describe('filterByType', () => {
  it('lists the questions of one type in bank order', () => {
    expect(filterByType(questions, 'tf').map((q) => q.id)).toEqual(
      expect.arrayContaining(['DS01', 'DS32']),
    )
    expect(filterByType(questions, 'mcq')).toHaveLength(96)
    expect(filterByType(questions, 'all')).toEqual(questions)
  })
})

describe('fitRange', () => {
  it('trims a range to the questions that still exist', () => {
    expect(fitRange({ from: 90, to: 128 }, 96)).toEqual({ from: 90, to: 96 })
    expect(fitRange({ from: 1, to: 128 }, 128)).toEqual({ from: 1, to: 128 })
    expect(fitRange({ from: 100, to: 128 }, 32)).toBeNull()
  })
})

describe('checkRange', () => {
  it('accepts a range inside the list', () => {
    expect(checkRange('50', '60', 96)).toEqual({ range: { from: 50, to: 60 }, error: null })
    expect(checkRange('7', '7', 96)).toEqual({ range: { from: 7, to: 7 }, error: null })
  })

  it('rejects empty, fractional, out-of-bounds and reversed input with a message', () => {
    expect(checkRange('', '60', 96).range).toBeNull()
    expect(checkRange('50', '', 96).error).not.toBeNull()
    expect(checkRange('1.5', '60', 96).range).toBeNull()
    expect(checkRange('0', '60', 96).error).toBe('Câu phải nằm trong khoảng từ 1 đến 96.')
    expect(checkRange('50', '97', 96).error).toBe('Câu phải nằm trong khoảng từ 1 đến 96.')
    // Vượt danh sách thì báo vượt, chứ không báo là nhập ngược.
    expect(checkRange('120', '60', 96).error).toBe('Câu phải nằm trong khoảng từ 1 đến 96.')
    expect(checkRange('60', '50', 96).error).toBe(
      'Câu bắt đầu phải nhỏ hơn hoặc bằng câu kết thúc.',
    )
  })
})

describe('scoreSession', () => {
  it('counts correct, wrong and skipped answers', () => {
    const session = createSession(bank, setup())
    const score = scoreSession(session, ['A', 'B', null, 'Đúng', 'Sai'])

    expect(score).toEqual({ correct: 2, wrong: 2, skipped: 1 })
    expect(percentCorrect(score)).toBe(40)
  })

  it('treats a missing answer as skipped', () => {
    const session = createSession(bank, setup())

    expect(scoreSession(session, []).skipped).toBe(5)
    expect(percentCorrect(scoreSession(session, []))).toBe(0)
  })
})

describe('formatDuration', () => {
  it('formats as mm:ss or h:mm:ss', () => {
    expect(formatDuration(0)).toBe('00:00')
    expect(formatDuration(65_000)).toBe('01:05')
    expect(formatDuration(3_723_000)).toBe('1:02:03')
    expect(formatDuration(-5)).toBe('00:00')
  })
})

describe('verdict', () => {
  it('picks a message for each score band', () => {
    expect(verdict(100)).toBe('Xuất sắc!')
    expect(verdict(75)).toBe('Làm tốt lắm!')
    expect(verdict(50)).toBe('Khá ổn, ôn thêm một chút nhé.')
    expect(verdict(10)).toBe('Cần ôn lại nhiều hơn nhé.')
  })
})
