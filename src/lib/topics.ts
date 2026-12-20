import type { Question } from '../types'

export interface Topic {
  id: string
  name: string
}

export interface TopicGroup {
  topic: Topic
  /** Các câu của chủ đề này, giữ thứ tự của ngân hàng đề. */
  questions: Question[]
}

interface TopicRule extends Topic {
  /** Khớp trên thân đề bài. */
  stem: RegExp
  /**
   * Khớp trên đáp án đúng, chỉ dùng khi thân đề không có từ khóa nào (các câu dạng
   * "Đây là hình thức gì?"). Bỏ các từ chung như "tiết kiệm" để không xếp nhầm.
   */
  answer: RegExp
}

/**
 * Ngân hàng đề không có nhãn chủ đề nên câu được phân nhóm theo từ khóa.
 * - Chủ đề đứng trước thắng: DS32 nhắc tới ODA nhưng hỏi về kiều hối.
 * - Chỉ khớp trên thân đề và đáp án đúng, vì phương án nhiễu thường nhắc sang chủ đề khác.
 */
const TOPIC_RULES: TopicRule[] = [
  {
    id: 'remittance',
    name: 'Kiều hối',
    stem: /kiều hối/i,
    answer: /kiều hối/i,
  },
  {
    id: 'hotmoney',
    name: 'Dòng vốn ngắn hạn',
    stem: /hot money|dòng vốn ngắn hạn|kiểm soát vốn|đảo chiều/i,
    answer: /hot money|dòng vốn ngắn hạn|kiểm soát vốn/i,
  },
  {
    id: 'climate',
    name: 'Tài chính khí hậu & xanh',
    stem: /khí hậu|năng lượng|\bxanh\b|greenwashing|icma|\bgcf\b|jetp|thích ứng|giảm nhẹ/i,
    answer: /khí hậu|năng lượng|trái phiếu xanh|tín dụng xanh|greenwashing|icma|\bgcf\b|jetp/i,
  },
  {
    id: 'debt',
    name: 'Nợ nước ngoài',
    stem: /nợ nước ngoài|phục vụ nợ|\bdsa\b|nội tệ mất giá/i,
    answer: /nợ nước ngoài|phục vụ nợ|\bdsa\b/i,
  },
  {
    id: 'oda',
    name: 'ODA & viện trợ',
    stem: /\boda\b|viện trợ|tied aid|giải ngân|vốn đối ứng|thành tố ưu đãi|blended|tài chính kết hợp|nhóm tư vấn|\bgni\b/i,
    answer: /\boda\b|viện trợ|tied aid|vốn đối ứng|thành tố ưu đãi|blended|tài chính kết hợp/i,
  },
  {
    id: 'fdi',
    name: 'FDI, FPI & mô hình OLI',
    stem: /\bfdi\b|\bfpi\b|\boli\b|đầu tư trực tiếp|đầu tư gián tiếp|greenfield|m&a|sáp nhập|\bspv\b|đàn sếu|flying geese|akamatsu|đa quốc gia|nội bộ hóa|quyền biểu quyết|vốn mỏng|dunning/i,
    answer: /\bfdi\b|\bfpi\b|\boli\b|greenfield|m&a|sáp nhập|\bspv\b|nội bộ hóa|lợi thế (sở hữu|địa điểm)|đàn sếu/i,
  },
  {
    id: 'repression',
    name: 'Kiềm chế & tự do hóa tài chính',
    stem: /kiềm chế tài chính|tự do hóa|trần lãi suất|lãi suất|dự trữ bắt buộc|washington consensus|mckinnon|\bshaw\b|gia nhập ngành|ngân hàng nước ngoài/i,
    answer: /kiềm chế tài chính|tự do hóa|trần lãi suất|lãi suất|dự trữ bắt buộc|washington consensus|mckinnon/i,
  },
  {
    id: 'tax',
    name: 'Thuế, ngân sách & doanh nghiệp nhà nước',
    stem: /thuế|\bvat\b|lũy thoái|lũy tiến|ngân sách|cổ phần hóa|doanh nghiệp nhà nước|bất bình đẳng/i,
    answer: /\bvat\b|lũy thoái|lũy tiến|cổ phần hóa|doanh nghiệp nhà nước/i,
  },
  {
    id: 'inclusion',
    name: 'Bao trùm & tài chính phi chính thức',
    stem: /bao trùm|phi chính thức|bán chính thức|họ, hụi|chính sách xã hội|fintech|quỹ tín dụng|nông thôn/i,
    answer: /bao trùm|phi chính thức|bán chính thức|họ, hụi|fintech|chi phí thấp/i,
  },
  {
    id: 'markets',
    name: 'Thị trường tài chính',
    stem: /thị trường tiền tệ|thị trường vốn|thị trường chứng khoán|cổ phiếu|kỳ hạn|tín phiếu/i,
    answer: /thị trường tiền tệ|thị trường vốn|cổ phiếu|trái phiếu doanh nghiệp/i,
  },
  {
    id: 'development',
    name: 'Tài chính phát triển & tăng trưởng',
    stem: /tiết kiệm|tăng trưởng|hai khoảng cách|vòng luẩn quẩn|chenery|strout|nurkse|goldsmith|năng suất|nước đang phát triển|nghèo đói/i,
    answer: /hai khoảng cách|vòng luẩn quẩn|chenery|strout|nurkse|goldsmith/i,
  },
]

/** Câu không khớp chủ đề nào thường hỏi về chức năng của hệ thống tài chính và vai trò Chính phủ. */
export const DEFAULT_TOPIC: Topic = { id: 'system', name: 'Hệ thống tài chính & vai trò Chính phủ' }

export function topicOf(question: Question): Topic {
  const byStem = TOPIC_RULES.find((rule) => rule.stem.test(question.question))
  if (byStem) return byStem

  const answer =
    question.type === 'mcq'
      ? question.options.find((option) => option.key === question.answer)?.text
      : undefined
  const byAnswer = answer ? TOPIC_RULES.find((rule) => rule.answer.test(answer)) : undefined
  return byAnswer ?? DEFAULT_TOPIC
}

export function topicGroups(all: readonly Question[]): TopicGroup[] {
  const groups = new Map<string, TopicGroup>()
  for (const question of all) {
    const topic = topicOf(question)
    const group = groups.get(topic.id) ?? { topic, questions: [] }
    group.questions.push(question)
    groups.set(topic.id, group)
  }
  return [...groups.values()]
}
