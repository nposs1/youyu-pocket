import { id, sum, day } from './common.js'
export const kinds = ['日常账户', '信用账户', '投资理财', '定期存款']
export const defaults = (key) => ({
  sort: '余额降序',
  strict: false,
  defaults: { 支出: key, 收入: key, 转账: key },
})
export function preferred(b, type) {
  const pref = b.prefs.defaults[type]
  if (pref === 'last') return b.t.find((t) => t.type === type)?.account || b.a[0].id
  return pref
}
export function changeFor(t, key) {
  if (t.to === key) return t.amount
  if (t.account !== key) return 0
  if (t.type === '调整') return t.after - t.before
  return (t.type === '收入' ? 1 : -1) * t.amount
}
export function balance(b, key, until = '') {
  return (
    b.a.find((a) => a.id === key).amount +
    sum(b.t, (t) => (until && t.date > until ? 0 : changeFor(t, key)))
  )
}
export function assets(b) {
  const amounts = new Map(b.a.map((a) => [a.id, a.amount]))
  for (const t of b.t) {
    amounts.set(t.account, amounts.get(t.account) + changeFor(t, t.account))
    if (t.to) amounts.set(t.to, amounts.get(t.to) + t.amount)
  }
  const rows = b.a.map((a) => ({ ...a, value: amounts.get(a.id) }))
  const sort = b.prefs.sort
  return sort === '自定义'
    ? rows
    : rows.sort((a, b) => (sort === '余额升序' ? a.value - b.value : b.value - a.value))
}
export const canOverdraw = (a) => a.kind === '信用账户' || a.allow === true
// Compare daily closing balances. Preserve existing deficits and allow corrections
// which reduce them. Editing or deleting incoming money also affects the recipient.
export function shortfalls(old, next) {
  const result = []
  const changed = new Set()
  if (old.t !== next.t) {
    const touched = new Set(old.t)
    for (const t of next.t) if (!touched.delete(t)) touched.add(t)
    for (const t of touched) {
      changed.add(t.account)
      if (t.to) changed.add(t.to)
    }
  }
  const previous = new Map(old.a.map((a) => [a.id, a]))
  for (const a of next.a) {
    if (canOverdraw(a)) continue
    const start = previous.get(a.id)
    if (start?.amount === a.amount && !changed.has(a.id)) continue
    let before = start?.amount || 0,
      after = a.amount
    const changes = new Map()
    for (const [index, book] of [old, next].entries())
      for (const t of book.t) {
        const amount = changeFor(t, a.id)
        if (!amount) continue
        const pair = changes.get(t.date) || [0, 0]
        pair[index] += amount
        changes.set(t.date, pair)
      }
    const check = (date) => {
      if (after < Math.min(0, before)) {
        result.push({ a, before, after, date })
        return true
      }
    }
    if (check('期初')) continue
    for (const date of [...changes.keys()].sort()) {
      const [was, now] = changes.get(date)
      before += was
      after += now
      if (check(date)) break
    }
  }
  return result
}
export const reasons = ['余额调整', '估值变动', '利息或收益', '漏记收入', '漏记支出', '手续费']
export function reconcile(b, account, after, date = day(), reason = '余额调整', note = '') {
  const before = balance(b, account, date),
    delta = after - before
  if (!Number.isSafeInteger(after) || !delta) throw Error('请填写与账面不同的实际余额')
  const type = ['余额调整', '估值变动'].includes(reason)
    ? '调整'
    : ['利息或收益', '漏记收入'].includes(reason)
      ? '收入'
      : '支出'
  if (type !== '调整' && (type === '收入') !== delta > 0) throw Error('差额方向与原因不符，请核实')
  const cat =
    type === '调整' ? reason : reason === '利息或收益' ? '利息' : reason === '手续费' ? '手续费' : '其他'
  return {
    id: id(),
    type,
    cat,
    account,
    date,
    amount: Math.abs(delta),
    before,
    after,
    reason,
    note: note || reason,
  }
}
