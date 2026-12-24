import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank, upgrade, validate, balance, schedule, shift, sum } from '../model.js'
import { calculate } from '../calculator.js'
import { features, options, mergeCategory } from '../catalog.js'
import { period, budget, markBudget, dailyAllowance } from '../budget.js'
import { recycle, recoverItem, compareBooks, activeBin } from '../recovery.js'
import { plan } from '../store.js'
const day = '2026-07-22'
const tx = { id: 'tx', account: 'a', amount: 1000, cat: '餐饮', type: '支出', date: day, note: '午餐' }
function book() {
  const b = blank()
  b.a[0].amount = 1000000
  b.pay = 25
  b.limit = 120000
  return b
}
const child = { type: '支出', parent: '餐饮', name: '早餐', id: 'morning', color: '#3264ee', icon: '咖啡' }
test('加减使用分，精确拒绝异常和非正结果', () => {
  assert.equal(calculate('18+6.5+14'), 3850)
  assert.equal(calculate('0.10+0.20-0.01'), 29)
  assert.equal(calculate('999999999.99-0.01'), 99999999998)
  for (const expr of [
    '1+',
    '-1',
    '2-3',
    '1-1',
    '1.005',
    '1e9',
    '1*2',
    '1+2.',
    '1+1;',
    '999999999+1',
    '1/0',
  ])
    assert.throws(() => calculate(expr))
})
test('自然周、自然月、每日、月底发薪、跨年、自定义周期含首尾', () => {
  const b = book()
  for (const [kind, d, start, end] of [
    ['每周', '2026-01-01', '2025-12-29', '2026-01-04'],
    ['自然月', '2024-02-28', '2024-02-01', '2024-02-29'],
    ['每日', day, day, day],
    ['发薪周期', '2024-02-28', '2024-01-31', '2024-02-28'],
    ['发薪周期', '2024-02-29', '2024-02-29', '2024-03-30'],
    ['发薪周期', '2026-12-31', '2026-12-31', '2027-01-30'],
  ]) {
    const r = period({ ...b, pay: 31, cycle: { kind } }, d)
    assert.deepEqual([r.start, r.end], [start, end])
  }
  b.cycle = { kind: '自定义', start: '2026-07-21', end: day }
  b.t = ['2026-07-20', '2026-07-21', day].map((date, i) => ({ ...tx, id: 't' + i, date }))
  assert.equal(budget(b, day).spent, 2000)
  assert.equal(budget(b, shift(day, 1)).daily, null)
  assert.throws(() => validate({ ...b, cycle: { ...b.cycle, start: '2026-07-30' } }, day))
})
test('今日可花额度不会随每次支出被重新分配，次日重算且不超过现金上限', () => {
  const b = book()
  assert.equal(budget(b, day).daily, 12000)
  b.t = [{ ...tx, amount: 8000 }]
  assert.equal(budget(b, day).daily, 4000)
  assert.equal(budget(b, shift(day, 1)).daily, 12444)
  assert.equal(dailyAllowance(b, day, { days: 3, available: 10000 }), 0)
  assert.equal(dailyAllowance(b, day, { days: 3, available: 40000 }), 4000)
  assert.equal(dailyAllowance({ ...b, limit: 0 }, day, { days: 3, available: 40000 }), 8000)
})
test('每个分类提醒独立，父分类汇总子分类，转账不入支出，跨期允许重新触发', () => {
  const b = book()
  b.catalog.push(child)
  b.cycle = { kind: '发薪周期' }
  b.caps = [
    { cat: '餐饮', limit: 2000, levels: [30, 50] },
    { cat: 'morning', limit: 1000, levels: [80] },
  ]
  const t = [
    { ...tx, cat: 'morning' },
    { ...tx, id: 'w', to: 'b', cat: '转账', type: '转账' },
  ]
  const result = markBudget(b, validate({ ...b, t }, day), day)
  assert.deepEqual(
    result.notices.map((n) => n.level),
    [50, 80],
  )
  assert.equal(budget(result.book, day).spent, 1000)
  const less = markBudget(result.book, { ...result.book, t: [] }, day).book
  assert.deepEqual(markBudget(less, { ...less, t }, day).notices, [])
  const date = '2026-07-25'
  assert.equal(markBudget(less, { ...less, t: [{ ...t[0], date }] }, date).notices.length, 2)
})
test('隐藏、合并与重命名分类不改变总余额，模板和回收站同步更新', () => {
  const b = book()
  b.catalog.push({ ...child, hidden: true })
  b.t = [{ ...tx, cat: child.id }]
  b.templates = [{ ...b.t[0], name: '早餐' }]
  assert.equal(
    options(b, '支出').some((c) => c.id === child.id),
    false,
  )
  const removed = recycle(b, 't', b.t[0], day)
  const merged = mergeCategory(removed, '支出', child.id, '餐饮')
  const after = validate(recoverItem(merged, 'tx', day), day)
  assert.equal(balance(after, 'a'), balance(b, 'a'))
  assert.equal(after.t[0].cat, '餐饮')
  assert.equal(after.templates[0].cat, '餐饮')
  assert.throws(() => mergeCategory(b, '支出', '餐饮', child.id))
  assert.throws(() => validate({ ...b, catalog: [...b.catalog, child] }, day))
})
test('删除及恢复债务计划保留原实际付款，拒绝覆盖已编辑的关联流水', () => {
  const b = book()
  b.d = [{ id: 'loan', amount: 2500, inst: 1500, start: day, name: '分期' }]
  b.t = [{ ...tx, debt: 'loan', cat: '还款', parts: [{ id: 'p0', amount: 1000 }] }]
  const removed = validate(recycle(b, 'd', b.d[0], day), day)
  assert.equal(removed.t[0].debt, undefined)
  assert.equal(balance(removed, 'a'), balance(b, 'a'))
  const after = validate(recoverItem(removed, 'loan', day), day)
  assert.deepEqual(after, b)
  assert.throws(() => recoverItem({ ...removed, t: [{ ...tx, note: '变更' }] }, 'loan', day), /修改/)
  assert.throws(() => recoverItem(after, 'loan', day))
})
test('30 天到期，恢复前检查关联账户、重复核销与旧版备份', () => {
  const b = book()
  b.t = [tx]
  const deleted = recycle(b, 't', tx, day)
  assert.equal(activeBin(deleted, shift(day, 29)).length, 1)
  assert.equal(upgrade(deleted, shift(day, 30)).bin.length, 0)
  assert.throws(() => recoverItem(deleted, 'tx', shift(day, 30)))
  assert.throws(() => validate(recoverItem({ ...deleted, a: b.a.slice(1) }, 'tx', day), day))
  const other = { ...b, t: [{ ...tx, id: 'other', date: '2026-06-01' }] }
  const comp = compareBooks(b, other)
  assert.equal(comp.missing, 1)
  assert.equal(comp.older, true)
  b.f = [{ id: 'rent', name: '租金', start: day, cat: '房租', amount: 1000 }]
  b.t = [{ ...tx, cat: '房租', fixed: 'rent', period: day }]
  const r = recycle(b, 't', b.t[0], day)
  r.t = [{ ...b.t[0], id: 'replacement' }]
  assert.throws(() => validate(recoverItem(r, tx.id, day), day), /重复/)
})
test('转账、固定账单、账户和存款目标依次撤销不改变余额与预留', () => {
  const b = book()
  b.t = [{ ...tx, type: '转账', to: 'b', cat: '转账' }]
  b.g = [{ id: 'g', amount: 50000, saved: 2000, end: day, name: '机票' }]
  b.f = [{ id: 'f', amount: 4000, cat: '话费', start: day, name: '手机' }]
  let next = b
  for (const key of ['t', 'g', 'f', 'a']) {
    const x = key === 'a' ? b.a.at(-1) : b[key][0]
    const r = validate(recycle(next, key, x, day), day)
    next = validate(recoverItem(r, x.id, day), day)
  }
  assert.deepEqual(schedule(next, day), schedule(b, day))
  assert.deepEqual(next, b)
})
test('v2 迁移保留旧账、偏好、提醒，首次落盘建立升级前快照', () => {
  const old = book()
  for (const k of Object.keys(features())) delete old[k]
  old.v = 2
  old.seen = { month: '2026-07', level: 80 }
  old.t = [tx]
  const original = structuredClone(old)
  const b = upgrade(old, day)
  assert.equal(b.v, 3)
  assert.deepEqual(old, original)
  assert.equal(b.t[0].amount, tx.amount)
  const step = plan({ book: old, serial: 1, rev: 1, history: [] }, { op: 'save', book: b, rev: 1 })
  assert.equal(step.result.history[0].label, '升级前备份')
  assert.throws(() => validate({ ...b, home: { ...b.home, quick: ['missing'] } }, day))
  assert.throws(() => validate({ ...b, caps: [{ cat: '餐饮', limit: 1, levels: [0] }] }, day))
})
test('全年 365 天模拟，逐日与独立流水台账核对，导出恢复 10000 笔', () => {
  const b = book(),
    start = '2025-07-01'
  let a = 1000000,
    wallet = 0,
    totalSpent = 0
  const annual = []
  for (let i = 0; i < 365; i++) {
    const date = shift(start, i)
    const n = i < 145 ? 28 : 27
    for (let j = 0; j < n; j++) {
      const amount = (i + 1) * 100 + j + 1
      const row = { ...tx, id: 'x' + i + '-' + j, date, amount }
      if (j === 0) {
        row.type = '收入'
        row.cat = '工资'
        row.amount = 850000
        a += 850000
      } else if (j === 1) {
        row.type = '转账'
        row.to = 'b'
        row.cat = '转账'
        a -= amount
        wallet += amount
      } else if (j === 2) {
        row.type = '转账'
        row.account = 'b'
        row.to = 'a'
        row.cat = '转账'
        row.amount = amount - 2
        wallet -= row.amount
        a += row.amount
      } else {
        a -= amount
        totalSpent += amount
      }
      annual.push(row)
    }
    assert.equal(balance({ ...b, t: annual }, 'a'), a)
  }
  b.t = annual
  assert.equal(annual.length, 10000)
  const today = '2026-06-30'
  const now = performance.now()
  const copy = upgrade(JSON.parse(JSON.stringify(validate(b, today))), today)
  const s = schedule(copy, today)
  const spent = sum(copy.t.filter((t) => t.type === '支出'))
  console.log('10k validate, JSON round trip & forecast', Math.round(performance.now() - now), 'ms')
  assert.equal(spent, totalSpent)
  assert.equal(s.total, a + wallet)
  assert.deepEqual(copy, b)
})

test('消费速度按已过天数估算，已结束和极短样本不展示预测', () => {
  const b = book()
  const month = '2026-06-01'
  b.t = [{ ...tx, date: month, amount: 66000 }]
  assert.equal(budget(b, '2026-06-02').estimate, null)
  assert.equal(budget(b, '2026-06-12').estimate, 165000)
  assert.equal(budget(b, '2026-06-30').estimate, null)
  b.cycle = { kind: '自定义', start: month, end: '2026-06-20' }
  assert.equal(budget(b, day).range.days, 0)
  assert.equal(budget(b, day).estimate, null)
})
test('回收站和分类范围异常时拒绝导入，不能复活冲突的流水', () => {
  const b = book()
  b.t = [tx]
  const removed = recycle(b, 't', tx, day)
  assert.throws(() => upgrade({ ...removed, t: [tx] }, day))
  assert.throws(() => upgrade({ ...removed, bin: [{ ...removed.bin[0], key: 'prefs' }] }, day))
  assert.throws(() => upgrade({ ...b, catalog: [...b.catalog, { ...child, parent: 'missing' }] }, day))
  assert.throws(() => upgrade({ ...b, templates: [{ ...tx, name: '早餐', account: 'missing' }] }, day))
  assert.throws(() =>
    upgrade({ ...b, cycle: { kind: '自定义', start: '2026-02-29', end: '2026-04-18' } }, day),
  )
})
