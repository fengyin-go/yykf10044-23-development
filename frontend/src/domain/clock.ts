/** 本地字段时间：统一用 YYYY-MM-DDTHH:mm（田间设备不依赖时区显示）。 */

export function nowLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** 把 2026-12-02T09:40:00 这样的字段时间格式化成 12-02 09:40。 */
export function formatStamp(stamp: string | null | undefined): string {
  if (!stamp) return '—'
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(stamp)
  if (!match) return stamp
  const [, , month, day, hour, minute] = match
  return `${month}-${day} ${hour}:${minute}`
}
