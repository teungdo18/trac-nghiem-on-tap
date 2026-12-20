import { describe, expect, it } from 'vitest'
import questions from './questions.json'

describe('questions.json', () => {
  it('contains 96 multiple-choice and 32 true/false questions', () => {
    const count = (type: string) =>
      questions.filter((q) => q.type === type).length

    expect(questions).toHaveLength(128)
    expect(count('mcq')).toBe(96)
    expect(count('tf')).toBe(32)
  })

  it('has unique ids', () => {
    const ids = questions.map((q) => q.id)

    expect(new Set(ids).size).toBe(ids.length)
  })

  it('every multiple-choice answer is one of its option keys', () => {
    const invalid = questions
      .filter((q) => q.type === 'mcq')
      .filter((q) => !q.options?.some((o) => o.key === q.answer))
      .map((q) => q.id)

    expect(invalid).toEqual([])
  })

  it('every true/false answer is "Đúng" or "Sai"', () => {
    const answers = questions
      .filter((q) => q.type === 'tf')
      .map((q) => q.answer)

    expect(new Set(answers)).toEqual(new Set(['Đúng', 'Sai']))
  })
})
