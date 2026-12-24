import { monthly, id, sum } from './common.js'

export const modes = ['固定月供', '自定义分期', '灵活还款']
export const paid = (b, d) => sum(b.t.filter((t) => t.debt === d.id))

// Fixed schedules have deterministic keys until converted to editable rows.
// Their keys survive a change to the unpaid part of the schedule.
export function buildTerms(total, inst, start, fixed = false) {
  if (!Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(inst) || inst <= 0 || !start)
    throw Error('请填写总额、每期金额与首次应付日')
  const count = Math.ceil(total / inst)
  if (count > 3000) throw Error('计划超过 3000 期，请核对每期金额')
  return Array.from({ length: count }, (_, i) => ({
    id: fixed ? 'p' + i : id(),
    date: monthly(start, i),
    amount: Math.min(inst, total - i * inst),
  }))
}
export function baseTerms(d) {
  if (d.mode === '自定义分期') return d.terms
  if (d.mode === '灵活还款') return [{ id: 'flex', date: '', amount: d.amount }]
  return buildTerms(d.amount, d.inst, d.start, true)
}
export function terms(d, tx) {
  const taken = new Map()
  for (const t of tx)
    if (t.debt === d.id) {
      for (const p of t.parts) taken.set(p.id, (taken.get(p.id) || 0) + p.amount)
    }
  return baseTerms(d).map((row, i) => {
    const paid = taken.get(row.id) || 0
    return { ...row, n: i + 1, paid, left: row.amount - paid }
  })
}
export function allocate(d, tx, amount, first) {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw Error('请输入正数还款金额')
  const rows = terms(d, tx).filter((r) => r.left > 0)
  if (first) {
    const i = rows.findIndex((r) => r.id === first)
    if (i < 0) throw Error('所选期次已付清，请重新选择')
    rows.unshift(...rows.splice(i, 1))
  }
  const parts = []
  for (const r of rows) {
    if (!amount) break
    const take = Math.min(amount, r.left)
    parts.push({ id: r.id, amount: take })
    amount -= take
  }
  if (amount || !parts.length) throw Error('还款金额超过剩余债务或无效')
  return parts
}
export function checkChanges(prev, d, tx) {
  if (!prev) return
  const locked = terms(prev, tx).filter((t) => t.paid)
  if (!locked.length) return
  if ((prev.credit || '') !== (d.credit || '')) throw Error('有还款记录时不能更改关联信用账户')
  const rows = baseTerms(d)
  for (const row of locked) {
    const next = rows.find((r) => r.id === row.id)
    if (!next || next.date !== row.date || next.amount !== row.amount)
      throw Error('已付款期次已锁定，请只修改未付部分')
  }
}
// v1 stored only the total paid. Replay once in chronological order, oldest first.
export function migrateParts(b) {
  const tx = b.t.map((t) => ({ ...t }))
  const loans = new Map(b.d.map((d) => [d.id, d]))
  const queues = new Map()
  for (const t of tx
    .slice()
    .reverse()
    .sort((a, b) => a.date.localeCompare(b.date))) {
    if (!t.debt) continue
    if (!queues.has(t.debt)) queues.set(t.debt, baseTerms(loans.get(t.debt)).reverse())
    const queue = queues.get(t.debt)
    let left = t.amount
    t.parts = []
    while (left > 0) {
      const row = queue[queue.length - 1]
      if (!row) throw Error('已付金额超出原计划')
      const amount = Math.min(left, row.amount)
      t.parts.push({ id: row.id, amount })
      left -= amount
      row.amount -= amount
      if (!row.amount) queue.pop()
    }
  }
  return tx
}
