import { describe, expect, it } from 'vitest'
import { questions } from '../data'
import { DEFAULT_TOPIC, topicGroups, topicOf } from './topics'

const byId = (id: string) => questions.find((question) => question.id === id)!
const topicId = (id: string) => topicOf(byId(id)).id

describe('topics', () => {
  it('sorts every question of the real bank into one of the 12 topics', () => {
    const groups = topicGroups(questions)
    const sizes = Object.fromEntries(groups.map((group) => [group.topic.id, group.questions.length]))

    expect(groups).toHaveLength(12)
    expect(groups.flatMap((group) => group.questions)).toHaveLength(questions.length)
    expect(sizes).toEqual({
      markets: 5,
      climate: 12,
      repression: 14,
      system: 13,
      inclusion: 9,
      fdi: 19,
      development: 14,
      tax: 8,
      oda: 17,
      hotmoney: 4,
      debt: 7,
      remittance: 6,
    })
  })

  it('keeps the bank order inside each group and assigns each question once', () => {
    const position = new Map(questions.map((question, index) => [question.id, index]))
    const seen: string[] = []

    for (const group of topicGroups(questions)) {
      const positions = group.questions.map((question) => position.get(question.id)!)
      expect(positions).toEqual([...positions].sort((a, b) => a - b))
      seen.push(...group.questions.map((question) => question.id))
    }

    expect(new Set(seen).size).toBe(questions.length)
  })

  it('follows the question stem, not the distractors', () => {
    // TN01 có phương án nhiễu "Tăng dự trữ bắt buộc" nhưng hỏi về thị trường chứng khoán.
    expect(topicId('TN01')).toBe('markets')
    // TN47 nhắc FDI ở phương án nhiễu, nhưng hỏi về việc hạn chế ngân hàng nước ngoài gia nhập.
    expect(topicId('TN47')).toBe('repression')
  })

  it('uses the correct answer when the stem names no topic', () => {
    // Các câu dạng "Đây là hình thức gì?" chỉ nhắc chủ đề ở đáp án đúng.
    expect(topicId('TN27')).toBe('fdi')
    expect(topicId('TN72')).toBe('fdi')
    expect(topicId('TN93')).toBe('fdi')
  })

  it('lets the topic being asked about win over one that is only mentioned', () => {
    expect(topicId('DS32')).toBe('remittance') // nhắc ODA nhưng hỏi về kiều hối
    expect(topicId('TN78')).toBe('hotmoney') // nhắc FPI nhưng hỏi về đảo chiều dòng vốn
    expect(topicId('DS11')).toBe('repression') // nhắc "thuế ngầm" nhưng là câu về trần lãi suất
    expect(topicId('DS30')).toBe('debt') // nhắc tăng trưởng nhưng hỏi về nợ nước ngoài
    expect(topicId('TN71')).toBe('climate') // nhắc tiết kiệm nhưng hỏi về tín dụng xanh
  })

  it('falls back to the financial system topic for questions about functions and roles', () => {
    for (const id of ['TN04', 'TN25', 'TN41', 'TN60', 'TN66', 'DS18', 'DS27']) {
      expect(topicOf(byId(id))).toBe(DEFAULT_TOPIC)
    }
  })
})
