import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Question } from '../types'
import { createSession, type Answer, type Session, type Setup } from './quiz'
import {
  applyRoundToSaved,
  EMPTY_STATS,
  finishRound,
  hardestQuestions,
  loadWrongIds,
  saveWrongIds,
  startFromSaved,
} from './loop'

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

const bank: Question[] = [mcq('M1'), mcq('M2'), mcq('M3'), mcq('M4')]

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

const idsOf = (session: Session) => session.items.map((item) => item.question.id)
const sorted = (ids: string[]) => [...ids].sort()

/** Trả lời theo id câu, bất kể vòng đã bị xáo trộn thế nào: sai, bỏ qua, còn lại đúng. */
function answerBy(session: Session, wrongIds: string[], skippedIds: string[] = []): Answer[] {
  return session.items.map((item) => {
    const id = item.question.id
    if (skippedIds.includes(id)) return null
    return wrongIds.includes(id) ? 'B' : 'A'
  })
}

function continuing(outcome: ReturnType<typeof finishRound>) {
  if (outcome.kind !== 'continue') throw new Error('expected the loop to continue')
  return outcome
}

describe('finishRound', () => {
  it('next round contains only the questions answered wrong', () => {
    const round1 = createSession(bank, setup())
    const outcome = continuing(
      finishRound(EMPTY_STATS, round1, answerBy(round1, ['M2', 'M4'], ['M3']), seeded(1)),
    )

    expect(sorted(idsOf(outcome.next))).toEqual(['M2', 'M4'])
    expect(outcome.next.round).toBe(2)
    expect(outcome.summary).toMatchObject({ round: 1, correct: 1, total: 4 })
    expect(sorted(outcome.summary.remainingIds)).toEqual(['M2', 'M4'])
  })

  it('keeps going until a round has no wrong answers, then stops', () => {
    const round1 = createSession(bank, setup())
    const second = continuing(finishRound(EMPTY_STATS, round1, answerBy(round1, ['M1']), seeded(1)))

    const third = continuing(
      finishRound(second.stats, second.next, answerBy(second.next, ['M1']), seeded(2)),
    )
    expect(third.next.round).toBe(3)

    const end = finishRound(third.stats, third.next, answerBy(third.next, []), seeded(3))
    expect(end.kind).toBe('done')
    expect(end.stats.roundsDone).toBe(3)
  })

  it('stops right after the first round when nothing is wrong', () => {
    const round1 = createSession(bank, setup())
    const outcome = finishRound(EMPTY_STATS, round1, answerBy(round1, []), seeded(1))

    expect(outcome).toEqual({ kind: 'done', stats: { roundsDone: 1, wrongCounts: {} } })
  })

  it('counts how many times each question was answered wrong', () => {
    const round1 = createSession(bank, setup())
    const r2 = continuing(finishRound(EMPTY_STATS, round1, answerBy(round1, ['M1', 'M2', 'M3']), seeded(1)))
    const r3 = continuing(finishRound(r2.stats, r2.next, answerBy(r2.next, ['M1', 'M3']), seeded(2)))
    const r4 = continuing(finishRound(r3.stats, r3.next, answerBy(r3.next, ['M1']), seeded(3)))
    const end = finishRound(r4.stats, r4.next, answerBy(r4.next, []), seeded(4))

    expect(end.kind).toBe('done')
    expect(end.stats.roundsDone).toBe(4)
    expect(end.stats.wrongCounts).toEqual({ M1: 3, M2: 1, M3: 2 })
    expect(hardestQuestions(end.stats)).toEqual([
      { id: 'M1', count: 3 },
      { id: 'M3', count: 2 },
    ])
    expect(hardestQuestions(r2.stats)).toEqual([])
  })

  it('reshuffles the question order from one round to the next', () => {
    const round1 = createSession(bank, setup())
    const answers = answerBy(round1, ['M1', 'M2', 'M3', 'M4'])
    const orders = new Set(
      Array.from({ length: 16 }, (_, seed) => idsOf(continuing(finishRound(EMPTY_STATS, round1, answers, seeded(seed))).next).join()),
    )

    expect(orders.size).toBeGreaterThan(1)
    for (const order of orders) expect(sorted(order.split(','))).toEqual(['M1', 'M2', 'M3', 'M4'])
  })

  it('runs loop rounds as practice even when the first round was a test', () => {
    const round1 = createSession(bank, setup({ mode: 'test' }))
    const outcome = continuing(finishRound(EMPTY_STATS, round1, answerBy(round1, ['M4']), seeded(1)))

    expect(outcome.next.setup.mode).toBe('practice')
    expect(outcome.next.setup.shuffle).toBe(true)
  })
})

describe('applyRoundToSaved', () => {
  it('removes questions answered correctly from the saved list', () => {
    const round = createSession(bank, setup())

    expect(applyRoundToSaved(['M1', 'M2', 'M3'], round, answerBy(round, ['M2'], ['M3']))).toEqual([
      'M2',
      'M3',
    ])
  })

  it('keeps unfinished questions when the user stops mid-round', () => {
    const round = createSession(bank, setup())
    // Đã làm đúng M1, làm sai M2, chưa đụng tới M3 và M4 thì bấm Dừng.
    const stopped: Answer[] = ['A', 'B', null, null]

    expect(applyRoundToSaved(['M1', 'M2', 'M3'], round, stopped)).toEqual(['M2', 'M3'])
    expect(applyRoundToSaved(['M4'], round, stopped)).toEqual(['M4', 'M2'])
  })

  it('adds newly wrong questions once, without duplicates', () => {
    const round = createSession(bank, setup())
    const answers = answerBy(round, ['M2', 'M4'])

    expect(applyRoundToSaved(['M2'], round, answers)).toEqual(['M2', 'M4'])
    expect(applyRoundToSaved([], round, answerBy(round, []))).toEqual([])
  })

  it('leaves saved ids that are not part of the round untouched', () => {
    const round = createSession(bank.filter((q) => q.id !== 'M4'), setup())

    expect(applyRoundToSaved(['M4', 'DS01'], round, answerBy(round, []))).toEqual(['M4', 'DS01'])
  })
})

describe('startFromSaved', () => {
  it('builds a shuffled practice round from the saved questions, skipping unknown ids', () => {
    const run = startFromSaved(['M3', 'NOPE', 'M1'], bank, seeded(5))

    expect(sorted(idsOf(run.session))).toEqual(['M1', 'M3'])
    expect(run.session.round).toBe(1)
    expect(run.session.setup.mode).toBe('practice')
    expect(run.stats).toEqual({ roundsDone: 0, wrongCounts: { M3: 1, M1: 1 } })
  })
})

describe('saved wrong list storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const stubStorage = (storage: unknown) => vi.stubGlobal('window', { localStorage: storage })

  it('returns an empty list when storage is missing or corrupt', () => {
    vi.stubGlobal('window', undefined)
    expect(loadWrongIds()).toEqual([])

    stubStorage({ getItem: () => '{not json' })
    expect(loadWrongIds()).toEqual([])

    stubStorage({ getItem: () => 'null' })
    expect(loadWrongIds()).toEqual([])
  })

  it('keeps only string ids from the stored value', () => {
    stubStorage({ getItem: () => JSON.stringify(['TN01', 4, null, 'DS02']) })

    expect(loadWrongIds()).toEqual(['TN01', 'DS02'])
  })

  it('round-trips the list through JSON', () => {
    let stored: string | null = null
    stubStorage({
      getItem: () => stored,
      setItem: (_key: string, value: string) => {
        stored = value
      },
    })

    saveWrongIds(['TN01', 'DS02'])
    expect(loadWrongIds()).toEqual(['TN01', 'DS02'])
  })

  it('does not throw when the browser blocks storage', () => {
    stubStorage({
      getItem: () => {
        throw new Error('SecurityError')
      },
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    })

    expect(() => saveWrongIds(['TN01'])).not.toThrow()
    expect(loadWrongIds()).toEqual([])
  })
})
