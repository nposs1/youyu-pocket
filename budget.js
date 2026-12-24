import { shift, monthly, diff, sum } from './common.js'
import { members } from './catalog.js'

export const cycles = ['自然月', '发薪周期', '每周', '每日', '自定义']
export function period(b, today) {
  const kind = b.cycle?.kind || '自然月'
  let start = today,
    end = today
  if (kind === '自然月') {
    start = today.slice(0, 7) + '-01'
    end = shift(monthly(start, 1), -1)
  }
  if (kind === '发薪周期') {
    const offset = monthly(today, 0, b.pay) > today ? -1 : 0
    start = monthly(today, offset, b.pay)
    end = shift(monthly(today, offset + 1, b.pay), -1)
  }
  if (kind === '每周') {
    start = shift(today, -((new Date(today).getUTCDay() + 6) % 7))
    end = shift(start, 6)
  }
  if (kind === '自定义') {
    start = b.cycle.start
    end = b.cycle.end
  }
  const span = diff(end, start) + 1
  const elapsed = Math.min(span, Math.max(0, diff(today, start) + 1))
  return {
    kind,
    start,
    end,
    span,
    elapsed,
    days: today > end ? 0 : Math.min(span, diff(end, today) + 1),
    active: today >= start && today <= end,
    key: kind + start + end,
  }
}
export function budget(b, today, cap = b) {
  const range = period(b, today)
  const { start, end, active, elapsed, span } = range
  const group = cap.cat ? members(b, cap.cat) : null
  const rows = b.t.filter(
    (t) => t.type === '支出' && t.date >= start && t.date <= end && (!group || group.has(t.cat)),
  )
  const spent = sum(rows)
  const todaySpent = sum(rows.filter((t) => t.date === today))
  const levels = cap.limit ? cap.levels : []
  const threshold = (n) => Math.ceil((cap.limit * n) / 100)
  const reached = levels.filter((n) => spent >= threshold(n)).pop() || 0
  const next = levels.find((n) => spent < threshold(n))
  const remaining = cap.limit - spent
  const daily =
    active && cap.limit ? Math.max(0, Math.floor((remaining + todaySpent) / range.days) - todaySpent) : null
  const estimate =
    active && elapsed >= 3 && elapsed < span && cap.limit ? Math.round((spent / elapsed) * span) : null
  return {
    month: today.slice(0, 7),
    range,
    spent,
    todaySpent,
    reached,
    next,
    remaining,
    daily,
    estimate,
    until: next ? threshold(next) - spent : 0,
  }
}
export function dailyAllowance(b, today, s) {
  const { daily } = budget(b, today)
  // Rebuild the opening allowance before subtracting today's variable outflows.
  const used = sum(
    b.t.filter(
      (t) =>
        t.type === '支出' &&
        t.date === today &&
        !t.debt &&
        !t.fixed &&
        b.a.find((a) => a.id === t.account)?.include !== false,
    ),
  )
  const cash = Math.max(0, Math.floor((s.available + used) / s.days) - used)
  return daily == null ? cash : Math.min(cash, daily)
}
export function markBudget(prev, b, today) {
  const marks = [],
    notices = []
  for (const cap of [b, ...(b.caps || [])]) {
    const id = cap.cat || 'total'
    const current = budget(b, today, cap)
    const old = cap.cat ? prev.caps?.find((c) => c.cat === cap.cat) : prev
    const prior = old && budget(prev, today, old)
    const period = current.range.key
    const legacy =
      !cap.cat && current.range.kind === '自然月' && prev.seen?.month === current.month
        ? prev.seen.level
        : 0
    const was = Math.max(
      prev.marks?.find((m) => m.id === id && m.period === period)?.level || 0,
      legacy,
      prior?.range.key === period ? prior.reached : 0,
    )
    if (
      current.range.active &&
      prior?.range.key === period &&
      cap.limit === old.limit &&
      cap.levels.join() === old.levels.join() &&
      current.spent > prior.spent &&
      current.reached > was
    )
      notices.push({ id, level: current.reached })
    marks.push({ id, period, level: Math.max(was, current.reached) })
  }
  const { seen, ...next } = b
  return { book: { ...next, marks }, notice: notices.find((x) => x.id === 'total')?.level || 0, notices }
}
