import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, validate, upgrade, balance, schedule } from '../model.js'
import { terms, allocate, buildTerms } from '../debt.js'
import { assets, preferred, shortfalls, reconcile } from '../accounts.js'
import { budget, markBudget } from '../budget.js'
import { plan } from '../store.js'
const day = '2026-06-18'
const spend = { id: 'tx', type: '支出', cat: '餐饮', account: 'a', amount: 2500, note: '午餐', date: day }
const loan = { id: 'loan', name: '手机', amount: 80000, inst: 50000, start: '2026-05-20' }
const old = (data = {}) => ({
  v: 1,
  limit: 0,
  pay: 25,
  daily: 1000,
  a: blank().a,
  t: [],
  d: [loan],
  f: [],
  g: [],
  ...data,
})
test('上期欠 500，点选本期 300，付款和撤销只影响选定期次', () => {
  const b = upgrade(old()),
    d = b.d[0]
  const [first, last] = schedule(b, day).pending
  assert.equal(last.amount, 30000)
  b.t = [{ ...spend, cat: '还款', debt: d.id, amount: 30000, parts: allocate(d, [], 30000, last.term) }]
  validate(b, day)
  assert.deepEqual(
    terms(d, b.t).map((q) => q.left),
    [50000, 0],
  )
  assert.equal(schedule(b, day).pending[0].term, first.term)
  assert.equal(schedule(b, day).fixed, 50000)
  assert.equal(schedule({ ...b, t: [] }, day).fixed, 80000)
})
test('迁移不更改原账，修改未来月供后已清期不再出现', () => {
  const raw = old({ t: [{ ...spend, cat: '还款', debt: 'loan', amount: 50000 }] })
  const before = JSON.stringify(raw)
  const b = upgrade(raw),
    d = b.d[0]
  const [locked] = terms(d, b.t)
  b.d[0] = {
    ...d,
    mode: '自定义分期',
    terms: [{ id: locked.id, date: locked.date, amount: 50000 }, ...buildTerms(30000, 20000, '2026-06-20')],
  }
  assert.deepEqual(
    schedule(validate(b, day), day).pending.map((q) => q.amount),
    [20000],
  )
  assert.equal(JSON.stringify(raw), before)
  const step = plan({ book: raw, rev: 8, serial: 8, history: [] }, { op: 'save', rev: 8, book: b })
  assert.equal(step.result.history[0].label, '升级前备份')
  assert.throws(() => upgrade({ ...raw, v: 7 }))
})
test('资产按余额排序和记账偏好彼此独立，追加账户不抢默认值', () => {
  const b = blank()
  b.a[2].amount = 2200
  b.a.push({ id: 'new', name: '零钱通', amount: 1000 })
  b.a.reverse()
  assert.equal(preferred(b, '支出'), 'a')
  assert.equal(assets(b)[0].id, 'c')
  b.prefs.defaults['支出'] = 'last'
  b.t = [{ ...spend, account: 'new' }]
  assert.equal(preferred(b, '支出'), 'new')
  assert.equal(preferred(b, '收入'), 'a')
  assert.equal(shortfalls({ ...b, t: [] }, b)[0].after, -1500)
})
test('余额校准与估值改变资产，但不虚增收入或日均消费', () => {
  const b = blank()
  b.a[0].amount = 100000
  b.a[1].include = false
  b.t = [reconcile(b, 'a', 101236, day, '余额调整'), reconcile(b, 'b', 1000000, day, '估值变动')]
  const s = schedule(validate(b, day), day)
  assert.equal(s.total, 1101236)
  assert.equal(s.liquid, 101236)
  assert.equal(s.avg, 0)
  assert.equal(budget(b, day).spent, 0)
  assert.equal(balance({ ...b, t: b.t.slice(1) }, 'a'), 100000)
})
test('百分比临界值、一次跨多档、同月不重弹、次月重置', () => {
  let b = { ...blank(), limit: 100000, levels: [30, 50, 80], t: [{ ...spend, amount: 29999 }] }
  assert.equal(budget(b, day).reached, 0)
  const update = (n, date = day) => markBudget(b, { ...b, t: [{ ...spend, date, amount: n }] }, date)
  const jump = update(55000)
  assert.equal(jump.notice, 50)
  b = jump.book
  b = update(10000).book
  assert.equal(update(50000).notice, 0)
  assert.equal(update(30000, '2026-07-01').notice, 30)
  assert.equal(budget({ ...b, limit: 0 }, day).reached, 0)
})

test('同月两期和跳月支持部分与跨期还款，尾款精确到分且不可超额', () => {
  const d = {
    id: 'custom',
    name: '定制',
    mode: '自定义分期',
    amount: 200001,
    terms: [
      { id: 'apr', date: '2026-04-30', amount: 50000 },
      { id: 'first', date: '2026-06-15', amount: 80000 },
      { id: 'second', date: '2026-06-20', amount: 70001 },
    ],
  }
  const t = { ...spend, debt: d.id, cat: '还款', amount: 80001, parts: allocate(d, [], 80001, 'second') }
  assert.deepEqual(t.parts, [
    { id: 'second', amount: 70001 },
    { id: 'apr', amount: 10000 },
  ])
  const b = validate({ ...blank(), pay: 25, t: [t], d: [d] }, day)
  assert.equal(schedule(b, day).fixed, 120000)
  assert.throws(() => allocate(d, b.t, 120001))
  assert.throws(() => allocate(d, b.t, -1))
  assert.throws(() => validate({ ...b, d: [{ ...d, amount: 200000 }] }, day))
  assert.throws(() => validate({ ...b, t: [{ ...t, parts: [{ id: 'first', amount: 80001 }] }] }, day))
  assert.throws(() => validate({ ...b, t: [{ ...t, parts: [{ id: 'first', amount: 80000 }] }] }, day))
})
test('关联信用账户的偿还使用转账，欠款只预留一次，净额不变', () => {
  const b = upgrade(old())
  Object.assign(b.a[0], { amount: 200000 })
  Object.assign(b.a[1], { kind: '信用账户', amount: -80000 })
  const d = b.d[0]
  d.credit = 'b'
  for (const include of [true, false]) {
    b.a[1].include = include
    b.t = []
    const before = schedule(validate(b, day), day)
    assert.equal(before.net, 120000)
    assert.equal(before.available, 120000)
    b.t = [{ ...spend, cat: '转账', type: '转账', to: 'b', debt: d.id, parts: allocate(d, [], 2500) }]
    const after = schedule(validate(b, day), day)
    assert.equal(after.net, before.net)
    assert.equal(after.available, before.available)
    assert.equal(budget(b, day).spent, 0)
    assert.equal(balance(b, 'b'), -77500)
  }
  assert.throws(() => validate({ ...b, d: [d, { ...d, id: 'extra' }] }, day))
})
test('历史转入删除、补记和修改按日核对，旧有负数可以逐步还清', () => {
  const tx = { ...spend, id: 'in', type: '转账', cat: '转账', account: 'b', to: 'a', date: '2026-06-12' }
  const b = { ...blank(), t: [tx, spend] }
  const fewer = { ...b, t: [spend] }
  assert.deepEqual(
    shortfalls(b, fewer).map((x) => [x.a.id, x.date, x.after]),
    [['a', day, -2500]],
  )
  assert.deepEqual(
    shortfalls(fewer, b).map((x) => x.a.id),
    ['b'],
  )
  assert.equal(shortfalls(fewer, { ...fewer, t: [{ ...spend, amount: 1200 }] }).length, 0)
  assert.equal(shortfalls(b, { ...b, t: [tx, { ...spend, date: '2026-06-11' }] })[0].date, '2026-06-11')
  assert.equal(shortfalls(b, { ...fewer, a: b.a.map((a) => ({ ...a, allow: true })) }).length, 0)
})
test('旧账完整迁移与换机保留余额、预测、目标和固定核销，拒绝损坏的设置', () => {
  const b = old({
    g: [{ id: 'g', name: '存钱', saved: 20000, amount: 100000, end: '2026-06-30' }],
    f: [{ id: 'f', name: '房租', amount: 10000, start: '2026-06-20', cat: '房租' }],
    t: [
      { ...spend, id: 'cross', amount: 50500, cat: '还款', debt: 'loan' },
      { ...spend, id: 'rent', cat: '房租', fixed: 'f', period: '2026-06-20', amount: 10000 },
      { ...spend, type: '转账', cat: '转账', amount: 1000, to: 'b' },
    ],
  })
  b.a[0].amount = 200000
  const next = upgrade(b, day)
  const result = schedule(next, day)
  assert.deepEqual(
    next.t[0].parts.map((p) => p.amount),
    [50000, 500],
  )
  assert.deepEqual(
    next.a.map((a) => balance(next, a.id)),
    [138500, 1000, 0, 0],
  )
  assert.deepEqual([result.total, result.fixed, result.saved, result.left], [139500, 29500, 20000, 83000])
  assert.deepEqual(upgrade(JSON.parse(JSON.stringify(next)), day), next)
  for (const fields of [
    { prefs: {} },
    { levels: [0] },
    { levels: [100, 30] },
    { levels: [30, 30] },
    { v: 4 },
  ])
    assert.throws(() => upgrade({ ...next, ...fields }, day))
})
test('修改预算不追发提醒，关闭后不再提醒，转账不计入', () => {
  const b = { ...blank(), t: [spend], limit: 10000, levels: [30, 50] }
  const updated = markBudget(b, { ...b, limit: 5000 }, day)
  assert.equal(updated.notice, 0)
  assert.equal(
    markBudget(updated.book, { ...updated.book, t: [{ ...spend, amount: 3000 }] }, day).notice,
    0,
  )
  assert.equal(budget({ ...b, levels: [] }, day).next, undefined)
  assert.equal(budget({ ...b, t: [{ ...spend, type: '转账', to: 'b', cat: '转账' }] }, day).spent, 0)
})

test('存储层阻止篡改已付款期次，修改未付月供不影响已清期次', () => {
  const b = upgrade(old({ t: [{ ...spend, amount: 50000, cat: '还款', debt: 'loan' }] }))
  const head = { book: b, serial: 1, rev: 1, history: [] }
  const edited = { ...b, d: [{ ...b.d[0], inst: 80000 }] }
  assert.throws(() => plan(head, { op: 'save', rev: 1, book: edited }), /锁定/)
  const next = {
    ...b,
    d: [
      {
        ...b.d[0],
        mode: '自定义分期',
        terms: [{ id: 'p0', amount: 50000, date: '2026-05-20' }, ...buildTerms(30000, 24000, '2026-06-20')],
      },
    ],
  }
  assert.equal(plan(head, { op: 'save', rev: 1, book: next }).result.rev, 2)
})
