export interface McqOption {
  key: string
  text: string
}

interface QuestionBase {
  id: string
  question: string
  answer: string
  explanation: string
  /** Đáp án chưa chắc chắn, cần đối chiếu lại giáo trình. */
  uncertain: boolean
}

/** Câu trắc nghiệm bốn phương án, đánh dấu A–D theo đúng thứ tự của đề. */
export interface McqQuestion extends QuestionBase {
  type: 'mcq'
  options: McqOption[]
}

/** Câu Đúng – Sai. */
export interface TfQuestion extends QuestionBase {
  type: 'tf'
  answer: 'Đúng' | 'Sai'
}

export type Question = McqQuestion | TfQuestion
