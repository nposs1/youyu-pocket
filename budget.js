import { sum } from './common.js'
export function budget(b, today) {
  const month = today.slice(0, 7)
  const spent = sum(b.t.filter((t) => t.type === '支出' && t.date.startsWith(month)))
  const levels = b.limit ? b.levels : []
  const passed = (n) => spent >= Math.ceil((b.limit * n) / 100)
  const reached = levels.filter(passed).pop() || 0
  const next = levels.find((n) => !passed(n))
  return {
    month,
    spent,
    reached,
    next,
    remaining: b.limit - spent,
    until: next ? Math.ceil((b.limit * next) / 100) - spent : 0,
  }
}
// Record the highest threshold passed, even when editing settings silently.
// A lower balance following correction does not re-arm a previous notice.
export function markBudget(prev, b, today) {
  const { month, reached, spent } = budget(b, today)
  const prior = budget(prev, today)
  const was = Math.max(prior.reached, prev.seen?.month === month ? prev.seen.level : 0)
  const same = b.limit === prev.limit && b.levels.join() === prev.levels.join()
  const notice = same && spent > prior.spent && reached > was ? reached : 0
  const level = Math.max(was, reached)
  return { notice, book: { ...b, seen: { month, level } } }
}
