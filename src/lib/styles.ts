// Khung viền khi điều hướng bằng bàn phím.
const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'

export const buttonPrimary = `rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-40 ${focusRing}`

export const buttonSecondary = `rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 ${focusRing}`

export const buttonDanger = `rounded-xl bg-rose-600 px-4 py-2.5 font-semibold text-white transition-colors hover:bg-rose-700 ${focusRing}`
