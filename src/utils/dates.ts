export function toDateKey(value: Date | string | number = new Date()): string {
  const date = value instanceof Date ? value : new Date(value)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(dateKey: string, amount: number): string {
  const [year = 0, month = 1, day = 1] = dateKey.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + amount)
  return toDateKey(date)
}

export function lastDateKeys(count: number, end = toDateKey()): string[] {
  return Array.from({ length: count }, (_, index) => addDays(end, index - count + 1))
}

const SHORT_DATE: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }

export function formatDate(dateKey: string, options = SHORT_DATE): string {
  const [year = 0, month = 1, day = 1] = dateKey.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, options).format(new Date(year, month - 1, day))
}
