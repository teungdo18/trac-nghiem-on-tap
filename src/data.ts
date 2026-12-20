import raw from './questions.json'
import type { McqQuestion, Question, TfQuestion } from './types'

// Vài câu trong đề bị lỗi mã hóa dấu "&" thành "****&****"; sửa lại khi nạp.
const tidy = (text: string) => text.replaceAll('****&****', '&')

function toQuestion(item: (typeof raw)[number]): Question {
  const base = {
    id: item.id,
    question: tidy(item.question),
    explanation: tidy(item.explanation),
    uncertain: item.uncertain,
  }
  const { options } = item

  if (options) {
    const question: McqQuestion = {
      ...base,
      type: 'mcq',
      options: options.map((option) => ({ key: option.key, text: tidy(option.text) })),
      answer: item.answer,
    }
    return question
  }

  const question: TfQuestion = {
    ...base,
    type: 'tf',
    answer: item.answer === 'Sai' ? 'Sai' : 'Đúng',
  }
  return question
}

export const questions: Question[] = raw.map(toQuestion)

export const questionCounts = {
  all: questions.length,
  mcq: questions.filter((question) => question.type === 'mcq').length,
  tf: questions.filter((question) => question.type === 'tf').length,
}
