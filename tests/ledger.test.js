import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, validate, balance, schedule, monthly, shift } from '../model.js'

const when = '2026-01-29'
const expense = { id: 't', type: '支出', amount: 3250, account: 'a', cat: '餐饮', date: when, note: '午饭' }
test('交易以分为单位，转账一条两端更新、总额不变', () => {
  const b = blank()
  b.a[0].amount = 200000
  b.t = [
    expense,
    { ...expense, id: 'w', type: '收入', amount: 9999, cat: '工资' },
    { ...expense, id: 'o', type: '转账', amount: 3999, to: 'b', cat: '转账' },
  ]
  validate(b, when)
  assert.equal(balance(b, 'a'), 202750)
  assert.equal(balance(b, 'b'), 3999)
  assert.equal(schedule(b, when).total, 206749)
  b.t[2].to = 'a'
  assert.throws(() => validate(b, when))
})
test('备份防错，拒绝重复流水、非法金额、日期和悬空账户', () => {
  for (let t of [
    { amount: 0.1 },
    { amount: 0 },
    { date: '2026-02-30' },
    { date: '2026-01-30' },
    { account: 'foo' },
    { type: '退款' },
  ]) {
    assert.throws(() => validate({ ...blank(), t: [{ ...expense, ...t }] }, when))
  }
  assert.throws(() => validate({ ...blank(), t: [expense, expense] }, when))
})
test('月底，跨年、闰月、工资日当天', () => {
  assert.equal(monthly('2024-01-31', 1), '2024-02-29')
  assert.equal(monthly('2026-12-31', 1), '2027-01-31')
  assert.equal(schedule({ ...blank(), pay: 31 }, '2026-01-31').next, '2026-02-28')
})
test('还款、固定账单保留至发薪前一天，已支付的项目只扣一次', () => {
  const b = { ...blank(), v: 1 }
  b.a[0].amount = 500000
  b.daily = 8000
  b.pay = 2
  b.g = [{ id: 'g', amount: 130000, saved: 30000, name: '旅行', end: '2026-07-01' }]
  b.f = [
    { id: 'rent', amount: 150000, name: '房租', cat: '房租', start: '2026-01-31' },
    { id: 'other', amount: 50000, name: '话费', cat: '话费', start: '2026-02-02' },
  ]
  b.d = [{ id: 'loan', name: '分期', inst: 50000, amount: 120000, start: '2026-02-01' }]
  b.t = [expense]
  const s = schedule(validate(b, when), when)
  assert.equal(s.days, 4)
  assert.equal(s.fixed, 200000)
  assert.equal(s.living, 28750)
  assert.equal(s.left, 238000)
  b.t.push(
    { ...expense, id: 'repay', amount: 15000, cat: '还款', debt: 'loan' },
    { ...expense, id: 'r', amount: 150000, cat: '房租', fixed: 'rent', period: '2026-01-31' },
  )
  let a = schedule(validate(b, when), when)
  assert.equal(a.fixed, 35000)
  assert.equal(a.left, s.left)
  b.t.push({ ...b.t.at(-1), id: 'repeat' })
  assert.throws(() => validate(b, when))
})
test('提前还款和最后一期正确抵扣，拒绝超还', () => {
  let b = { ...blank(), v: 1 }
  b.d = [{ id: 'loan', name: '分期', inst: 50000, amount: 120000, start: when }]
  b.t = [{ ...expense, cat: '还款', debt: 'loan', amount: 100000 }]
  assert.equal(schedule(validate(b, when), when).due[0].amount, 20000)
  b.t[0].amount = 120000
  assert.equal(schedule(b, when).due.length, 0)
  b.t[0].amount++
  assert.throws(() => validate(b, when))
})
test('30 天日均支出和现金不足', () => {
  let b = blank()
  b.t = [
    { ...expense, amount: 3000, date: shift(when, -1) },
    { ...expense, id: 'old', date: shift(when, -30) },
  ]
  let s = schedule(b, when)
  assert.equal(s.avg, 100)
  assert.ok(s.left < 0)
})
