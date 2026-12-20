import type { ReactNode } from 'react'

type Tone = 'neutral' | 'muted' | 'success' | 'error' | 'warning'

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700',
  muted: 'border border-slate-200 bg-white text-slate-500',
  success: 'bg-emerald-100 text-emerald-800',
  error: 'bg-rose-100 text-rose-800',
  warning: 'bg-amber-100 text-amber-800',
}

interface BadgeProps {
  tone: Tone
  children: ReactNode
  title?: string
}

export function Badge({ tone, children, title }: BadgeProps) {
  return (
    <span
      title={title}
      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  )
}
