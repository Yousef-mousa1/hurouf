export const cn = (...classes) => classes.filter(Boolean).join(' ')

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export const uid = (prefix = 'id') =>
  `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`

export function shuffle(list, seed = 7) {
  const arr = [...list]
  let s = seed
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280
    const j = Math.floor((s / 233280) * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function formatMinutes(totalMinutes) {
  const h = Math.floor(totalMinutes / 60)
  const m = Math.round(totalMinutes % 60)
  if (h <= 0) return `${m} د`
  return `${h} س ${m} د`
}

export function timeAgo(dateISO) {
  const diff = Date.now() - new Date(dateISO).getTime()
  const mins = Math.round(diff / 60000)
  if (mins < 1) return 'الآن'
  if (mins < 60) return `قبل ${mins} د`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `قبل ${hours} س`
  const days = Math.round(hours / 24)
  return `قبل ${days} ي`
}

export const todayISO = () => new Date().toISOString()
