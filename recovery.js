import { shift, sum } from './common.js'
import { assets } from './accounts.js'
import { paid } from './debt.js'
export function activeBin(b, today) {
  const limit = shift(today, -30)
  return b.bin.filter((x) => x.deleted > limit)
}
export function detach(t) {
  const { debt, parts, fixed, period, ...rest } = t
  return rest
}
export function recycle(b, key, record, today) {
  const links = ['f', 'd'].includes(key)
    ? b.t.filter((t) => t.fixed === record.id || t.debt === record.id)
    : []
  const item = { key, record, deleted: today, links, index: b[key].findIndex((x) => x.id === record.id) }
  if (item.index < 0) throw Error('记录已移除')
  const next = {
    ...b,
    [key]: b[key].filter((x) => x.id !== record.id),
    bin: [item, ...activeBin(b, today)],
  }
  if (links.length) next.t = b.t.map((t) => (t.fixed === record.id || t.debt === record.id ? detach(t) : t))
  return next
}
export function recoverItem(b, id, today) {
  const bin = activeBin(b, today)
  const item = bin.find((i) => i.record.id === id)
  if (!item) throw Error('记录已过期或已恢复')
  const { key, links, record, index } = item
  const next = { ...b, [key]: [...b[key]], bin: bin.filter((i) => i !== item) }
  next[key].splice(index, 0, record)
  if (links.length) {
    const original = new Map(links.map((t) => [t.id, t]))
    const plain = b.t.filter((t) => original.has(t.id))
    if (
      plain.length !== links.length ||
      plain.some((t) => JSON.stringify(t) !== JSON.stringify(detach(original.get(t.id))))
    )
      throw Error('相关付款已删除或修改。请先恢复原付款，避免覆盖新记录。')
    next.t = b.t.map((t) => original.get(t.id) || t)
  }
  return next
}
export function compareBooks(current, incoming) {
  function summary(b) {
    return {
      count: b.t.length,
      total: sum(assets(b), (a) => a.value),
      accounts: b.a.length,
      debt: sum(b.d, (d) => d.amount - paid(b, d)),
      last: b.t.reduce((max, t) => (t.date > max ? t.date : max), ''),
      saved: sum(b.g, (g) => g.saved),
    }
  }
  const from = summary(current),
    to = summary(incoming)
  const ids = new Set(incoming.t.map((t) => t.id))
  const missing = current.t.filter((t) => !ids.has(t.id)).length
  return { from, to, missing, older: from.last > to.last }
}
