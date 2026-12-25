import React, { useState } from 'react'
import { EntryMoney } from './entry-tools.jsx'
import { options as pickCategories } from './catalog.js'
import { id, monthly, diff } from './common.js'
import { preferred } from './accounts.js'
import { allocate, terms } from './debt.js'
import { Picker, choices, Actions, Field, ChipGroup, cents } from './controls.jsx'

function availableBills(b, cat, date, exclude) {
  const periods = new Set(
    b.t.filter((t) => t.fixed && t.id !== exclude).map((t) => t.fixed + ':' + t.period),
  )
  const list = []
  for (const f of b.f.filter((f) => f.cat === cat)) {
    for (let i = 0; i < 4000; i++) {
      const due = monthly(f.start, i),
        key = f.id + ':' + due
      if (periods.has(key)) continue
      list.push({ id: key, f, period: due })
      if (due >= date && due >= monthly(date, 1, 1)) break
    }
  }
  return list
}

export function Entry({ b, x = {}, type, Category, show, save, fail, busy, today, remove, term, resume }) {
  const [identity] = useState(id)
  const old = !!x.id,
    linked = x.fixed || x.debt
  const [kind, K] = useState(x.type || type || '支出')
  const [math, setMath] = useState(false)
  const [cat, C] = useState(x.cat || pickCategories(b, kind)[0]?.id || '转账')
  const [loan, L] = useState(x.debt || '')
  const [first, F] = useState(term || x.parts?.[0]?.id || '')
  const [account, A] = useState(x.account || preferred(b, kind))
  const [to, T] = useState(x.to || '')
  const [amount, M] = useState(x.amount == null ? '' : String(x.amount / 100))
  const [date, D] = useState(x.date || today)
  const [bill, B] = useState(x.fixed ? x.fixed + ':' + x.period : '')
  const other = b.t.filter((t) => t.id !== x.id)
  const debt = b.d.find((d) => d.id === loan)
  const plan = debt ? terms(debt, other) : []
  const unpaid = plan.filter((r) => r.left)
  const preferredTerm = first || unpaid[0]?.id
  const fixed = !x.fixed && kind === '支出' && !loan && date ? availableBills(b, cat, date, x.id) : []
  const hint = fixed
    .filter((r) => r.f.amount === cents(amount))
    .sort((a, b) => Math.abs(diff(a.period, date)) - Math.abs(diff(b.period, date)))[0]
  const suggested =
    cat === '还款' && !linked && !loan && date && cents(amount) > 0
      ? b.d
          .flatMap((d) =>
            terms(d, other)
              .filter((r) => r.left === cents(amount) && r.date)
              .map((r) => ({ d, r })),
          )
          .sort((a, b) => Math.abs(diff(a.r.date, date)) - Math.abs(diff(b.r.date, date)))[0]
      : null
  const match = fixed.find((r) => r.id === bill)
  const accounts = choices(b, show)
  const options = accounts.filter((a) => a.id !== account)
  const payTo = debt?.credit || to
  const transfer = kind === '转账' && !debt
  const original = old && x.debt && x.amount === cents(amount) && preferredTerm === x.parts?.[0].id
  const partsFor = (n) => (original && n === x.amount ? x.parts : allocate(debt, other, n, preferredTerm))
  let preview = [],
    previewError = ''
  if (debt && cents(amount) > 0) {
    try {
      preview = partsFor(cents(amount))
    } catch (e) {
      previewError = e.message
    }
  }
  function category(c) {
    C(c)
    B('')
    F('')
    L('')
  }
  function change(v) {
    K(v)
    category(v === '转账' ? '转账' : pickCategories(b, v)[0].id)
    if (!x.account && !old) A(preferred(b, v))
  }
  function pickLoan(key) {
    const d = b.d.find((d) => d.id === key)
    L(key)
    F('')
    B('')
    if (!old && !x.account && d?.payer) A(d.payer)
    else if (d?.credit === account) A(b.a.find((a) => a.id !== account)?.id || account)
  }
  function submit(e) {
    e.preventDefault()
    if (math) return
    try {
      const f = new FormData(e.currentTarget)
      const n = cents(f.get('amount'))
      const row = {
        id: x.id || identity,
        date: f.get('date'),
        account: f.get('account'),
        amount: n,
        note: f.get('note').trim(),
        type: kind,
        cat,
      }
      if (transfer) {
        row.to = f.get('to')
        row.cat = '转账'
      }
      if (debt) {
        row.debt = debt.id
        row.parts = partsFor(n)
        if (debt.credit) {
          row.type = '转账'
          row.to = debt.credit
          row.cat = '转账'
        } else {
          row.type = '支出'
          row.cat = '还款'
        }
      }
      if (x.fixed) {
        row.fixed = x.fixed
        row.period = x.period
      } else if (match) {
        row.fixed = match.f.id
        row.period = match.period
      } else if (bill) throw Error('所选账期已变化，请重新选择')
      const data = { ...b, t: old ? b.t.map((t) => (t.id === row.id ? row : t)) : [row, ...b.t] }
      save(data, { row, again: e.nativeEvent.submitter?.name === 'again' })
    } catch (e) {
      fail(e.message)
    }
  }
  return (
    <form className={math ? 'entryForm doingMath' : 'entryForm'} onSubmit={submit}>
      {!linked ? (
        <ChipGroup options={['支出', '收入', '转账']} value={kind} onChange={change} />
      ) : (
        <div className="entryTitle">
          {debt?.name || b.f.find((r) => r.id === x.fixed)?.name} ·{' '}
          {debt ? (
            '债务还款'
          ) : (
            <>
              固定支出 <time>{x.period}</time>
            </>
          )}
        </div>
      )}
      <EntryMoney initial={x.amount} onAmount={M} open={math} setOpen={setMath} />
      <Picker
        title={transfer ? '转出账户' : '账户'}
        name="account"
        value={account}
        options={accounts.filter((a) => a.id !== debt?.credit)}
        onChange={(e) => A(e.target.value)}
      />
      {transfer && (
        <>
          <Picker
            title="转入账户"
            name="to"
            value={options.some((a) => a.id === payTo) ? payTo : options[0]?.id || ''}
            options={options}
            required
            onChange={(e) => T(e.target.value)}
          />
          {options.length ? (
            <small>仅登记一次，不计入收支。</small>
          ) : (
            <p role="alert" className="red">
              转账至少需要两个账户，请先新增账户。
            </p>
          )}
        </>
      )}
      {!linked && !transfer && (
        <div className="categories">
          {pickCategories(b, kind, x.cat).map(({ id: c, name, parent }) => (
            <button
              key={c}
              aria-pressed={c === cat}
              className={c === cat ? 'chosen' : ''}
              type="button"
              onClick={() => category(c)}
            >
              <Category b={b} type={kind} name={c} />
              <span className="catName">
                {parent ? '· ' : ''}
                {name}
              </span>
            </button>
          ))}
        </div>
      )}
      {cat === '还款' && !linked && b.d.length > 0 && (
        <Picker
          title="关联债务"
          value={loan}
          onChange={(e) => pickLoan(e.target.value)}
          options={[{ id: '', name: '不关联' }, ...b.d.filter((d) => terms(d, other).some((r) => r.left))]}
        />
      )}
      {suggested && (
        <button
          type="button"
          className="soft"
          onClick={() => {
            pickLoan(suggested.d.id)
            F(suggested.r.id)
          }}
        >
          <span>
            关联 {suggested.d.name} · 第 {suggested.r.n} 期 · <time>{suggested.r.date}</time>
          </span>
        </button>
      )}
      {!!fixed.length && (
        <div className="hintBox">
          {hint && !bill && (
            <button className="soft" type="button" onClick={() => B(hint.id)}>
              <span>
                关联 {hint.f.name} · <time>{hint.period}</time>
              </span>
            </button>
          )}
          <Picker
            title="关联固定账单"
            value={bill}
            onChange={(e) => B(e.target.value)}
            options={[
              { id: '', name: '独立支出，保留待付' },
              ...fixed.map((r) => ({
                id: r.id,
                name: r.f.name + ' · ' + r.period + ' · ' + show(r.f.amount),
              })),
            ]}
          />
          <small>
            {match
              ? '确认后本期整笔核销，实际支出按输入金额计算。'
              : '有同类账单。若本笔是账单付款，请选择对应期次，避免重复预留。'}
          </small>
        </div>
      )}
      {debt && (
        <div className="hintBox">
          {debt.credit && (
            <small>转入 {b.a.find((a) => a.id === debt.credit)?.name}，冲减欠款，不重复计入支出。</small>
          )}
          {debt.mode !== '灵活还款' && (
            <Picker
              title="优先偿还"
              value={preferredTerm}
              options={unpaid.map((r) => ({
                id: r.id,
                name: '第 ' + r.n + ' 期 · ' + r.date + ' · ' + show(r.left),
              }))}
              onChange={(e) => {
                F(e.target.value)
                const r = unpaid.find((r) => r.id === e.target.value)
                M(String(r.left / 100))
                e.target.form.elements.amount.value = String(r.left / 100)
              }}
            />
          )}
          {unpaid[0]?.date && unpaid[0].date < today && preferredTerm !== unpaid[0].id && (
            <>
              <small className="red">有更早的逾期款，当前优先抵扣所选期次。</small>
              <button type="button" className="soft" onClick={() => F(unpaid[0].id)}>
                先抵最早欠款
              </button>
            </>
          )}
          {preview.length > 0 && (
            <>
              <small>{preview.length > 1 ? '跨期分配 · 合计只记一笔' : '本次抵扣'}</small>
              {preview.map((p) => {
                const r = plan.find((r) => r.id === p.id)
                return (
                  <div className="line" key={p.id}>
                    <span>{r.date ? '第 ' + r.n + ' 期' : '灵活还款'}</span>
                    <b>{show(p.amount)}</b>
                  </div>
                )
              })}
            </>
          )}
          {previewError && <small className="red">{previewError}</small>}
        </div>
      )}
      <div className="pair">
        <Field
          title="日期"
          type="date"
          name="date"
          className="txnDate"
          defaultValue={x.date || today}
          max={today}
          onChange={(e) => D(e.target.value)}
        />
        <Field title="备注" name="note" defaultValue={x.note || ''} required={false} placeholder="可选" />
      </div>
      <Actions
        again={!old && !linked && !loan && !bill && !resume}
        title={old ? '保存' : '确认记账'}
        remove={old && remove}
        busy={busy}
        disabled={!!previewError || (transfer && !options.length)}
      />
    </form>
  )
}
