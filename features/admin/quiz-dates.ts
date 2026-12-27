// IST is a fixed UTC+05:30 offset. Keep storage and database comparisons in UTC,
// while the administrator sees separate local date and clock-time values.
const IST_OFFSET = 330 * 60_000
const datePattern = /^\d{4}-\d{2}-\d{2}$/
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/

export type QuizDateFields = { fromDate: string; toDate: string; fromTime: string; toTime: string }
export function validQuizDate(value: string): boolean {
  if (!datePattern.test(value) || value < '1900-01-01' || value > '9999-12-30') return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function quizDateRange(fields: QuizDateFields): {
  from: string | null
  to: string | null
  error?: string
} {
  const { fromDate, toDate, fromTime, toTime } = fields
  const invalid =
    (fromDate && !validQuizDate(fromDate)) ||
    (toDate && !validQuizDate(toDate)) ||
    (fromTime && (!fromDate || !timePattern.test(fromTime))) ||
    (toTime && (!toDate || !timePattern.test(toTime)))
  if (invalid) return { from: null, to: null, error: 'Choose valid dates for each time filter.' }
  const point = (date: string, time: string) =>
    new Date(
      date + 'T' + (time ? (time.length === 5 ? time + ':00' : time) : '00:00:00') + '+05:30',
    ).getTime()
  const from = fromDate ? point(fromDate, fromTime) : null
  // Inclusive end date / minute / second, expressed as an exclusive UTC bound.
  const to = toDate
    ? point(toDate, toTime) + (toTime ? (toTime.length === 5 ? 60_000 : 1000) : 86_400_000)
    : null
  if (from !== null && to !== null && from >= to)
    return { from: null, to: null, error: 'The end date and time must not be before the start.' }
  return {
    from: from === null ? null : new Date(from).toISOString(),
    to: to === null ? null : new Date(to).toISOString(),
  }
}

export function istDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso))
}
export function istTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(new Date(iso))
}
export function istQuickDates(now: Date) {
  const day = (offset: number) =>
    new Date(now.getTime() + IST_OFFSET + offset * 86_400_000).toISOString().slice(0, 10)
  return [
    { label: 'Today', fromDate: day(0), toDate: day(0) },
    { label: 'Yesterday', fromDate: day(-1), toDate: day(-1) },
    { label: 'Last 7 days', fromDate: day(-6), toDate: day(0) },
    { label: 'Last 30 days', fromDate: day(-29), toDate: day(0) },
  ]
}
