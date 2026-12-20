import { describe, expect, it } from 'vitest'
import { questionCounts, questions } from './data'

const byId = (id: string) => questions.find((question) => question.id === id)

describe('questions (loaded data)', () => {
  it('fixes the mangled ampersand in the three affected questions', () => {
    expect(byId('TN34')?.question).toContain('Chenery & Strout')
    expect(byId('TN41')?.question).toContain('King & Levine')
    expect(byId('TN54')?.question).toContain('McKinnon & Shaw')
  })

  it('has no leftover "****" marker anywhere', () => {
    expect(JSON.stringify(questions)).not.toContain('****')
  })

  it('counts questions by type', () => {
    expect(questionCounts).toEqual({ all: 128, mcq: 96, tf: 32 })
  })

  it('normalizes true/false answers to Đúng / Sai', () => {
    const answers = new Set(
      questions.filter((question) => question.type === 'tf').map((question) => question.answer),
    )

    expect(answers).toEqual(new Set(['Đúng', 'Sai']))
  })

  it('flags exactly the questions marked uncertain in the source', () => {
    const ids = questions.filter((question) => question.uncertain).map((question) => question.id)

    expect(ids).toEqual(['TN05', 'TN18', 'TN42'])
  })
})
