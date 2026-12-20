import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Question } from '../types'
import { createSession, type Answer, type Session } from './quiz'
import {
  clearStats,
  confusedQuestions,
  confusionScore,
  EMPTY_STORE,
  EMPTY_TALLY,
  isConfused,
  loadStats,
  LOG_LIMIT,
  questionRecords,
  recordRound,
  saveStats,
  sortRecords,
  summarize,
  summarizeGroup,
  type QuestionRecord,
  type QuestionTally,
  type RankingSort,
  type StatsStore,
} from './stats'
import type { TopicGroup } from './topics'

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
    { key: 'C', text: 'Đáp án C' },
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

/** Một bài làm trên cả ngân hàng; `round` có mặt thì đây là một vòng lặp. */
const round = (options: Partial<Session> = {}): Session => ({
  ...createSession(bank, { typeFilter: 'all', count: 'all', mode: 'practice', shuffle: false }),
  ...options,
})

/** Một vòng lặp chỉ gồm câu M1. */
const onlyM1 = (loopRound: number): Session => ({
  ...round({ round: loopRound }),
  items: [round().items[0]],
})

const tally = (overrides: Partial<QuestionTally>): QuestionTally => ({
  ...EMPTY_TALLY,
  attempts: 1,
  wrong: 1,
  last: 'wrong',
  ...overrides,
})

const storeWith = (questions: Record<string, QuestionTally>): StatsStore => ({
  ...EMPTY_STORE,
  questions,
})

describe('recordRound', () => {
  it('counts only the questions that were answered', () => {
    const store = recordRound(EMPTY_STORE, round(), ['A', null, 'B', 'Đúng', undefined], 1000)

    expect(Object.keys(store.questions).sort()).toEqual(['M1', 'M3', 'T1'])
    expect(store.questions.M1).toEqual({
      attempts: 1,
      correct: 1,
      wrong: 0,
      repeats: 0,
      flips: 0,
      choices: { A: 1 },
      last: 'correct',
      lastChoice: 'A',
      lastAt: 1000,
    })
    expect(store.questions.M3).toMatchObject({ correct: 0, wrong: 1, last: 'wrong', lastChoice: 'B' })
    expect(store.sessions).toBe(1)
    expect(store.log).toEqual([
      { at: 1000, id: 'M1', outcome: 'correct', choice: 'A', mode: 'practice', round: undefined },
      { at: 1000, id: 'M3', outcome: 'wrong', choice: 'B', mode: 'practice', round: undefined },
      { at: 1000, id: 'T1', outcome: 'correct', choice: 'Đúng', mode: 'practice', round: undefined },
    ])
  })

  it('adds up every choice of the same question across sessions', () => {
    let store = recordRound(EMPTY_STORE, round(), ['B', 'A', 'A', 'Đúng', 'Đúng'])
    store = recordRound(store, round(), ['C', 'A', 'A', 'Đúng', 'Đúng'], 2000)

    expect(store.questions.M1).toMatchObject({
      attempts: 2,
      correct: 0,
      wrong: 2,
      choices: { B: 1, C: 1 },
      last: 'wrong',
      lastChoice: 'C',
      lastAt: 2000,
    })
    expect(store.sessions).toBe(2)
  })

  it('counts a loop round from the second one as a repeat, not as a new session', () => {
    let store = recordRound(EMPTY_STORE, round(), ['B', 'A', 'A', 'Đúng', 'Đúng'])

    // "Luyện tập các câu này" bắt đầu ở vòng 1: tính là một bài mới, chưa phải làm lại.
    store = recordRound(store, onlyM1(1), ['B'])
    expect(store.sessions).toBe(2)
    expect(store.questions.M1).toMatchObject({ attempts: 2, repeats: 0 })

    // Vòng 2, 3 của một vòng lặp là làm lại và không tăng số bài.
    store = recordRound(store, onlyM1(2), ['B'])
    store = recordRound(store, onlyM1(3), ['A'])
    expect(store.sessions).toBe(2)
    expect(store.questions.M1).toMatchObject({ attempts: 4, correct: 1, wrong: 3, repeats: 2 })
    const m1Rounds = store.log.filter((entry) => entry.id === 'M1').map((entry) => entry.round)
    expect(m1Rounds).toEqual([undefined, 1, 2, 3])
  })

  it('flags a result that flips between two attempts of the same question', () => {
    const again = (store: StatsStore, choice: Answer, at: number) =>
      recordRound(store, onlyM1(1), [choice], at)

    const steadyWrong = again(again(EMPTY_STORE, 'B', 1), 'B', 2)
    expect(steadyWrong.questions.M1.flips).toBe(0)

    const recovered = again(steadyWrong, 'A', 3)
    expect(recovered.questions.M1).toMatchObject({ flips: 1, last: 'correct' })

    const wavering = again(again(again(EMPTY_STORE, 'A', 1), 'B', 2), 'A', 3)
    expect(wavering.questions.M1).toMatchObject({ flips: 2, correct: 2, wrong: 1 })
  })

  it('keeps only the newest log entries while the totals stay complete', () => {
    let store = EMPTY_STORE
    for (let i = 0; i < LOG_LIMIT + 5; i++) store = recordRound(store, onlyM1(1), ['A'], i)

    expect(store.log).toHaveLength(LOG_LIMIT)
    expect(store.log[0].at).toBe(5)
    expect(store.log[LOG_LIMIT - 1].at).toBe(LOG_LIMIT + 4)
    expect(store.questions.M1.attempts).toBe(LOG_LIMIT + 5)
  })

  it('returns the same store when nothing was answered', () => {
    const store = recordRound(EMPTY_STORE, round(), ['A', null, null, null, null])

    expect(recordRound(store, round(), [null, undefined])).toBe(store)
  })

  it('leaves the given store untouched', () => {
    const first = recordRound(EMPTY_STORE, round(), ['A', 'A', 'A', 'Đúng', 'Đúng'])
    const snapshot = JSON.stringify(first)

    recordRound(first, round(), ['B', 'B', 'B', 'Sai', 'Sai'])

    expect(JSON.stringify(first)).toBe(snapshot)
  })
})

describe('stats storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const stubStorage = (storage: unknown) => vi.stubGlobal('window', { localStorage: storage })

  const recorded = recordRound(EMPTY_STORE, round(), ['A', null, 'B', 'Đúng', 'Sai'])

  it('round-trips the stats through JSON and clears them', () => {
    let stored: string | null = null
    stubStorage({
      getItem: () => stored,
      setItem: (_key: string, value: string) => {
        stored = value
      },
      removeItem: () => {
        stored = null
      },
    })

    saveStats(recorded)
    expect(loadStats()).toEqual(recorded)

    clearStats()
    expect(loadStats()).toEqual(EMPTY_STORE)
  })

  it('returns empty stats when storage is missing, corrupt or from another version', () => {
    vi.stubGlobal('window', undefined)
    expect(loadStats()).toEqual(EMPTY_STORE)

    stubStorage({ getItem: () => '{not json' })
    expect(loadStats()).toEqual(EMPTY_STORE)

    stubStorage({ getItem: () => JSON.stringify({ ...recorded, version: 2 }) })
    expect(loadStats()).toEqual(EMPTY_STORE)
  })

  it('drops malformed tallies and log entries but keeps the rest', () => {
    const goodEntry = { at: 1, id: 'M1', outcome: 'correct', choice: 'A', mode: 'practice' }
    stubStorage({
      getItem: () =>
        JSON.stringify({
          version: 1,
          sessions: 3,
          questions: { M1: { ...EMPTY_TALLY, attempts: 2 }, BAD: { attempts: 'nhiều' } },
          log: [goodEntry, { at: 2, id: 'M1' }],
        }),
    })

    expect(loadStats()).toEqual({
      version: 1,
      sessions: 3,
      questions: { M1: { ...EMPTY_TALLY, attempts: 2 } },
      log: [goodEntry],
    })
  })

  it('does not throw when the browser blocks storage', () => {
    stubStorage({
      getItem: () => {
        throw new Error('SecurityError')
      },
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      removeItem: () => {
        throw new Error('SecurityError')
      },
    })

    expect(() => saveStats(recorded)).not.toThrow()
    expect(() => clearStats()).not.toThrow()
    expect(loadStats()).toEqual(EMPTY_STORE)
  })
})

describe('questionRecords', () => {
  it('joins tallies with the bank and skips questions never answered or no longer in the bank', () => {
    const store = storeWith({
      M1: tally({ attempts: 3, correct: 2, wrong: 1 }),
      M2: EMPTY_TALLY,
      GONE: tally({}),
    })
    const records = questionRecords(store, bank)

    expect(records.map((record) => record.question.id)).toEqual(['M1'])
    expect(records[0].wrongRate).toBe(1 / 3)
    expect(records[0].memoryRate).toBe(2 / 3)
  })

  it('points at the wrong option chosen most often', () => {
    const mixed = storeWith({ M1: tally({ choices: { A: 2, B: 1, C: 3 } }) })
    expect(questionRecords(mixed, bank)[0].trap).toEqual({ key: 'C', text: 'Đáp án C' })

    // Chưa bao giờ chọn nhầm, hoặc câu Đúng – Sai, thì không có phương án nào để nhắc.
    const clean = storeWith({ M1: tally({ wrong: 0, correct: 1, last: 'correct', choices: { A: 3 } }) })
    expect(questionRecords(clean, bank)[0].trap).toBeNull()
    const trueFalse = storeWith({ T1: tally({ choices: { Sai: 1 } }) })
    expect(questionRecords(trueFalse, bank)[0].trap).toBeNull()
  })
})

describe('sortRecords', () => {
  const recordOf = (id: string, overrides: Partial<QuestionTally>): QuestionRecord => {
    const entry = tally(overrides)
    return {
      question: bank.find((question) => question.id === id)!,
      tally: entry,
      wrongRate: entry.wrong / entry.attempts,
      memoryRate: entry.correct / entry.attempts,
      trap: null,
    }
  }

  const records = [
    recordOf('M1', { attempts: 10, wrong: 4, repeats: 1 }),
    recordOf('M2', { attempts: 2, wrong: 2, repeats: 3 }),
    recordOf('M3', { attempts: 6, wrong: 4, repeats: 0 }),
  ]
  const ids = (sort: RankingSort) => sortRecords(records, sort).map((record) => record.question.id)

  it('orders by the chosen measure and breaks ties by wrong answers then id', () => {
    expect(ids('wrong')).toEqual(['M1', 'M3', 'M2'])
    expect(ids('repeats')).toEqual(['M2', 'M1', 'M3'])
    expect(ids('attempts')).toEqual(['M1', 'M3', 'M2'])
    expect(ids('wrongRate')).toEqual(['M2', 'M3', 'M1'])
  })

  it('does not reorder the list it was given', () => {
    sortRecords(records, 'repeats')

    expect(records.map((record) => record.question.id)).toEqual(['M1', 'M2', 'M3'])
  })
})

describe('summarizeGroup', () => {
  const group: TopicGroup = {
    topic: { id: 'test', name: 'Nhóm thử' },
    questions: [bank[0], bank[1]],
  }

  it('adds up the questions of the group and lists the wrong ones first', () => {
    const summary = summarizeGroup(
      group,
      storeWith({
        M1: tally({ attempts: 4, wrong: 1, repeats: 2, flips: 1 }),
        M2: tally({ attempts: 3, wrong: 2 }),
        M3: tally({ attempts: 9 }),
      }),
    )

    expect(summary).toMatchObject({ touched: 2, attempts: 7, wrong: 3, repeats: 2, flips: 1 })
    expect(summary.weak.map((record) => record.question.id)).toEqual(['M2', 'M1'])
    expect(confusionScore(summary)).toBe(4)
  })

  it('stays empty for a group nobody has answered', () => {
    const summary = summarizeGroup(group, storeWith({ M3: tally({}) }))

    expect(summary).toMatchObject({ touched: 0, attempts: 0, wrong: 0, weak: [] })
  })
})

describe('confusedQuestions', () => {
  it('keeps questions that have been both right and wrong, most unstable first', () => {
    const store = storeWith({
      M1: tally({ attempts: 4, correct: 2, wrong: 2, flips: 1, last: 'wrong' }),
      M2: tally({ attempts: 3, correct: 0, wrong: 3, flips: 0 }),
      M3: tally({ attempts: 5, correct: 2, wrong: 3, flips: 3, last: 'correct' }),
      T1: tally({ attempts: 2, correct: 2, wrong: 0, flips: 0, last: 'correct' }),
    })

    expect(isConfused(store.questions.M1)).toBe(true)
    expect(isConfused(store.questions.M2)).toBe(false)
    expect(confusedQuestions(store, bank).map((record) => record.question.id)).toEqual(['M3', 'M1'])
    expect(confusedQuestions(store, bank)[0].memoryRate).toBe(2 / 5)
  })

  it('is empty when nobody has mixed results yet', () => {
    expect(confusedQuestions(storeWith({ M1: tally({}) }), bank)).toEqual([])
  })
})

describe('summarize', () => {
  it('totals every attempt and points at the most wrong question', () => {
    const overview = summarize(
      storeWith({
        M1: tally({ attempts: 4, correct: 3, wrong: 1 }),
        M2: tally({ attempts: 2, correct: 0, wrong: 2 }),
      }),
      bank,
    )

    expect(overview).toMatchObject({ attempts: 6, correct: 3, touched: 2 })
    expect(overview.worst?.question.id).toBe('M2')
  })

  it('has no worst question before the first wrong answer', () => {
    const overview = summarize(
      storeWith({ M1: tally({ wrong: 0, correct: 1, last: 'correct' }) }),
      bank,
    )

    expect(overview.worst).toBeNull()
  })
})
