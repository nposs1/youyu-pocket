import { features, checkFeatures, category } from './catalog.js'
import { activeBin } from './recovery.js'
import { day, shift, monthly, diff, cats, incomes, sum } from './common.js'
import { assets, defaults, kinds, reasons } from './accounts.js'
import { terms, baseTerms, paid, migrateParts, modes } from './debt.js'
export * from './common.js'
export { balance } from './accounts.js'
export { paid } from './debt.js'

export const blank = () => ({
  v: 3,
  ...features(),
  pay: 10,
  limit: 0,
  daily: 0,
  levels: [80, 100],
  prefs: defaults('a'),
  a: [
    { id: 'a', name: '银行卡', amount: 0 },
    { id: 'b', name: '微信钱包', amount: 0 },
    { id: 'c', name: '支付宝', amount: 0 },
    { id: 'e', name: '现金', amount: 0 },
  ],
  t: [],
  f: [],
  d: [],
  g: [],
})

export function upgrade(raw, today = day()) {
  if (![1, 2, 3].includes(raw?.v)) throw Error('账本版本不受支持，请保留原文件')
  validate(raw, today)
  if (raw.v === 3) return { ...raw, bin: activeBin(raw, today) }
  raw = JSON.parse(JSON.stringify(raw))
  if (raw.v === 1) raw = { ...raw, levels: [80, 100], prefs: defaults(raw.a[0].id), t: migrateParts(raw) }
  return validate({ ...raw, ...features(), v: 3 }, today)
}
export function schedule(b, today = day()) {
  if (b.v === 1) b = upgrade(b, today)
  let next = monthly(today, 0, b.pay)
  if (next <= today) next = monthly(today, 1, b.pay)
  const days = diff(next, today),
    due = []
  const marked = new Set(b.t.filter((t) => t.fixed).map((t) => t.fixed + ':' + t.period))
  for (const x of b.f) {
    for (let i = 0; i < 4000; i++) {
      const date = monthly(x.start, i)
      if (marked.has(x.id + ':' + date)) continue
      due.push({ date, amount: x.amount, x, debt: false })
      if (date >= next) break
    }
  }
  const rows = assets(b),
    total = sum(rows, (r) => r.value)
  let liquid = sum(rows, (r) => (r.include === false ? 0 : r.value))
  let net = total
  for (const x of b.d) {
    const plan = terms(x, b.t)
    const outstanding = x.amount - paid(b, x)
    const card = x.credit && rows.find((a) => a.id === x.credit)
    // A linked statement is already reflected in the negative card balance.
    // Reserve the dated instalments instead of subtracting that debt twice.
    const overlap = card ? Math.min(outstanding, Math.max(0, -card.value)) : 0
    net -= outstanding - overlap
    if (card && card.include !== false) liquid += overlap
    for (const r of plan) {
      if (!r.left || !r.date) continue
      due.push({ date: r.date, amount: r.left, x, debt: true, term: r.id, n: r.n })
      if (r.date >= next) break
    }
  }
  due.sort((a, b) => a.date.localeCompare(b.date))
  const pending = due.filter((x) => x.date < next),
    fixed = sum(pending),
    saved = sum(b.g, (x) => x.saved)
  const cutoff = shift(today, -30)
  const variable = b.t.filter((t) => t.type === '支出' && !t.fixed && !t.debt && t.date > cutoff)
  const avg = b.daily || Math.round(sum(variable) / 30)
  const living = avg * (days - 1) + Math.max(0, avg - sum(variable.filter((t) => t.date === today)))
  const available = liquid - saved - fixed
  return {
    due,
    pending,
    fixed,
    saved,
    total,
    net,
    liquid,
    available,
    avg,
    living,
    days,
    next,
    left: available - living,
    per: Math.floor(available / days),
  }
}

function check(ok, msg = '请检查账本数据和金额格式') {
  if (!ok) throw Error(msg)
}
const money = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 99999999999
const positive = (n) => money(n) && n > 0
const date = (s) =>
  typeof s === 'string' &&
  /^(19|20|21)\d\d-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  shift(s, 0) === s
const str = (s) => typeof s === 'string' && s.length <= 80
const key = (s) => typeof s === 'string' && /^[a-zA-Z0-9-]{1,48}$/.test(s)
const bool = (s) => s === undefined || typeof s === 'boolean'
export function validate(b, today = day()) {
  check(
    [1, 2, 3].includes(b?.v) &&
      money(b.limit) &&
      money(b.daily) &&
      Number.isInteger(b.pay) &&
      b.pay > 0 &&
      b.pay <= 31,
  )
  const v2 = b.v >= 2
  const allowed = (type, k) =>
    b.v === 3 ? category(b, type, k) : (type === '支出' ? cats : incomes).includes(k)
  check(
    new TextEncoder().encode(JSON.stringify(b)).length <= (v2 ? 3500000 : 1750000),
    '账本接近容量上限，请先导出备份并整理旧流水',
  )
  const ids = new Set(),
    periods = new Set(),
    debts = new Map(),
    fixed = new Map(),
    cards = new Set()
  for (const k of ['a', 't', 'd', 'g', 'f']) {
    check(Array.isArray(b[k]) && b[k].length < 20000)
    for (const x of b[k]) {
      check(key(x.id) && !ids.has(x.id), '记录编号重复或无效')
      ids.add(x.id)
      check(
        typeof x.amount === 'number' && (k === 'a' ? money(Math.abs(x.amount)) : positive(x.amount)),
        '请输入有效金额',
      )
      if (k !== 't') check(str(x.name) && x.name.trim(), '请填写名称')
      if (k === 'a')
        check((!x.kind || kinds.includes(x.kind)) && bool(x.allow) && bool(x.include) && x.id !== 'last')
      if (k === 'g') check(money(x.saved) && x.saved <= x.amount && date(x.end), '已存金额不能超过目标')
      if (k === 'f') {
        check(date(x.start) && allowed('支出', x.cat))
        fixed.set(x.id, x)
      }
    }
  }
  const accounts = new Map(b.a.map((a) => [a.id, a])),
    acc = (i) => accounts.has(i)
  check(
    b.a.length > 0 && new Set(b.a.map((a) => a.name)).size === b.a.length,
    '请保留至少一个账户，账户名称不可重复',
  )
  if (b.v === 3) checkFeatures(b, { check, positive, str, key, date, acc })
  if (v2) {
    check(['余额升序', '余额降序', '自定义'].includes(b.prefs?.sort) && bool(b.prefs.strict))
    for (const type of ['支出', '收入', '转账']) {
      const choice = b.prefs.defaults?.[type]
      check(choice === 'last' || acc(choice), '请先在记账偏好中更换默认账户')
    }
    check(
      Array.isArray(b.levels) &&
        b.levels.every((n, i) => Number.isInteger(n) && n > 0 && n <= 100 && (!i || b.levels[i - 1] < n)),
      '提醒比例应在 1% 至 100% 之间且不能重复',
    )
    if (b.seen)
      check(
        date(b.seen.month + '-01') &&
          Number.isInteger(b.seen.level) &&
          b.seen.level >= 0 &&
          b.seen.level <= 100,
      )
  }
  for (const x of [...b.f, ...b.d]) check(!x.payer || acc(x.payer), '请先修改账单的付款账户')
  let totalTerms = 0
  for (const d of b.d) {
    const mode = d.mode || modes[0]
    check(v2 ? modes.includes(mode) : !d.mode)
    if (d.credit) {
      check(
        v2 && accounts.get(d.credit)?.kind === '信用账户' && d.credit !== d.payer && !cards.has(d.credit),
        '请为每个信用账户关联一份独立计划，并选择其他付款账户',
      )
      cards.add(d.credit)
    }
    if (mode === modes[0])
      check(date(d.start) && positive(d.inst) && d.inst <= d.amount, '请输入有效的月供与首次日期')
    if (mode === modes[1]) {
      check(Array.isArray(d.terms) && d.terms.length > 0 && d.terms.length <= 3000)
      check(
        d.terms.every(
          (r, i) =>
            key(r.id) && positive(r.amount) && date(r.date) && (!i || d.terms[i - 1].date <= r.date),
        ),
        '分期日期或金额有误',
      )
      check(sum(d.terms) === d.amount, '各期合计须等于债务总额')
    }
    const count = mode === modes[0] ? Math.ceil(d.amount / d.inst) : mode === modes[1] ? d.terms.length : 1
    totalTerms += count
    check(count <= 3000 && totalTerms <= 50000, '单笔债务最多 3000 期，账本最多 50000 期，请核对还款计划')
    if (d.changes !== undefined)
      check(
        v2 &&
          Array.isArray(d.changes) &&
          d.changes.every(
            (c) =>
              date(c.date) &&
              str(c.reason) &&
              positive(c.before) &&
              positive(c.after) &&
              Number.isInteger(c.count) &&
              c.count > 0,
          ),
        '计划变更记录有误',
      )
    const rows = baseTerms(d),
      left = new Map(rows.map((r) => [r.id, r.amount]))
    check(left.size === rows.length, '期次编号重复')
    debts.set(d.id, { d, left, balance: d.amount })
  }
  for (const t of b.t) {
    check(
      date(t.date) && t.date <= today && str(t.note) && acc(t.account),
      '请检查日期和账户，已有流水的账户需先移走流水',
    )
    if (t.type === '转账')
      check(acc(t.to) && t.account !== t.to && t.cat === '转账', '请选择两个不同的账户')
    else if (t.type === '调整')
      check(
        v2 &&
          !t.to &&
          !t.fixed &&
          !t.debt &&
          ['余额调整', '估值变动'].includes(t.cat) &&
          t.reason === t.cat,
      )
    else check(!t.to && ['支出', '收入'].includes(t.type) && allowed(t.type, t.cat))
    if (t.reason || t.type === '调整') {
      check(reasons.includes(t.reason) && Number.isSafeInteger(t.before) && Number.isSafeInteger(t.after))
      const delta = t.after - t.before
      const expected =
        reasons.indexOf(t.reason) < 2
          ? '调整'
          : ['利息或收益', '漏记收入'].includes(t.reason)
            ? '收入'
            : '支出'
      check(t.type === expected && !t.fixed && !t.debt, '变动原因与流水类型不一致')
      check(
        Math.abs(delta) === t.amount && (t.type === '调整' || t.type === (delta > 0 ? '收入' : '支出')),
        '余额调整金额不一致',
      )
    }
    if (t.debt) {
      const q = debts.get(t.debt)
      check(
        q &&
          (q.d.credit ? t.type === '转账' && t.to === q.d.credit : t.type === '支出' && t.cat === '还款'),
        '请检查关联债务',
      )
      q.balance -= t.amount
      check(q.balance >= 0, '还款金额超过剩余债务')
      if (v2) {
        check(
          Array.isArray(t.parts) && t.parts.length && sum(t.parts) === t.amount,
          '还款分配合计与付款不符',
        )
        const used = new Set()
        for (const p of t.parts) {
          check(
            positive(p.amount) && !used.has(p.id) && q.left.get(p.id) >= p.amount,
            '还款分配无效或超过该期剩余金额',
          )
          q.left.set(p.id, q.left.get(p.id) - p.amount)
          used.add(p.id)
        }
      }
    } else check(t.parts === undefined)
    if (t.fixed) {
      const x = fixed.get(t.fixed),
        k = t.fixed + ':' + t.period
      check(
        !t.debt && t.type === '支出' && x && date(t.period) && !periods.has(k),
        '同一期账单不可重复入账',
      )
      periods.add(k)
    }
  }
  return b
}
