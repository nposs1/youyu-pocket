import React, { useState } from 'react'
import { Plus, Trash2, ChevronRight, CircleCheck, CalendarDays } from 'lucide-react'
import { id, sum, monthly } from './common.js'
import { modes, terms, buildTerms, baseTerms, checkChanges } from './debt.js'
import { Actions, Field, Money, Picker, ChipGroup, cents } from './controls.jsx'
export function DebtEditor({ b, x = {}, save, busy, remove, today, fail, show }) {
  const initial = x.id ? terms(x, b.t) : []
  const locked = initial.filter((r) => r.paid)
  const [mode, setMode] = useState(
    locked.length && x.mode !== '灵活还款' ? '自定义分期' : x.mode || modes[0],
  )
  const [rows, setRows] = useState(() => initial.map((r) => ({ ...r, value: String(r.amount / 100) })))
  const [amount, A] = useState(x.amount ? String(x.amount / 100) : '')
  const [credit, C] = useState(x.credit || '')
  const [start, S] = useState(initial.find((r) => !r.paid)?.date || x.start || today)
  const [inst, I] = useState(x.inst ? String(x.inst / 100) : '')
  const total = cents(amount)
  const remaining = total - sum(rows, (r) => cents(r.value))
  const custom = mode === modes[1],
    flex = mode === modes[2]
  function add() {
    let date = rows.at(-1)?.date || start
    if (rows.length && date) date = monthly(date, 1)
    setRows([...rows, { id: id(), date, value: remaining > 0 ? String(remaining / 100) : '' }])
  }
  function generate() {
    try {
      const rest = buildTerms(total - sum(locked), cents(inst), start)
      setRows([
        ...rows.filter((r) => r.paid),
        ...rest.map((r) => ({ ...r, value: String(r.amount / 100) })),
      ])
      fail('')
    } catch (e) {
      fail(e.message)
    }
  }
  function update(key, data) {
    setRows(rows.map((r) => (r.id === key ? { ...r, ...data } : r)))
  }
  function submit(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    try {
      const d = {
        id: x.id || id(),
        name: f.get('name').trim(),
        amount: total,
        mode,
        payer: f.get('payer'),
        credit,
      }
      if (custom)
        d.terms = rows
          .map((r) => ({ id: r.id, date: r.date, amount: cents(r.value) }))
          .sort((a, b) => a.date.localeCompare(b.date))
      else if (!flex) {
        d.start = start
        d.inst = cents(inst)
      }
      checkChanges(x.id ? x : null, d, b.t)
      if (x.id) {
        const shape = (rows) => JSON.stringify(rows.map((r) => [r.date, r.amount]))
        const next = baseTerms(d)
        if (x.changes) d.changes = x.changes
        if (shape(initial) !== shape(next) || mode !== (x.mode || modes[0])) {
          const reason = f.get('reason').trim() || '调整还款计划'
          d.changes = [
            { date: today, before: x.amount, after: total, count: next.length, reason },
            ...(x.changes || []),
          ]
        }
      }
      save({ ...b, d: x.id ? b.d.map((item) => (item.id === x.id ? d : item)) : [d, ...b.d] })
    } catch (e) {
      fail(e.message)
    }
  }
  return (
    <form onSubmit={submit}>
      <Field title="名称" name="name" defaultValue={x.name} placeholder="例如 手机分期" />
      <Money
        title="债务总额（含利息）"
        value={amount}
        onChange={(e) => A(e.target.value)}
        readOnly={flex && !!locked.length}
      />
      {locked.length ? (
        <small>已付和部分还款的期次已锁定。{!flex && '可修改未付期次，或按新月供重新生成未付部分。'}</small>
      ) : (
        <ChipGroup
          options={modes}
          value={mode}
          onChange={(m) => {
            setMode(m)
            fail('')
          }}
        />
      )}
      {!flex && (
        <div className="pair">
          <Money
            title="每月还款金额"
            name="inst"
            value={inst}
            required={!custom}
            onChange={(e) => I(e.target.value)}
          />
          <Field
            title={locked.length ? '未付起始日期' : '首次应付日期'}
            name="start"
            type="date"
            value={start}
            required={!custom}
            onChange={(e) => S(e.target.value)}
          />
        </div>
      )}
      {custom ? (
        <>
          <button type="button" className="soft" onClick={generate}>
            按月生成并替换未付期次
          </button>
          <div className="line">
            <b>共 {rows.length} 期</b>
            <span className={remaining ? 'red' : 'green'}>
              {remaining ? '待分配 ' + show(remaining) : '金额已配平'}
            </span>
          </div>
          <div className="termsEdit">
            {rows.map((r, i) => (
              <div className="termEdit" key={r.id}>
                <span>{i + 1}</span>
                <input
                  type="date"
                  aria-label={'第' + (i + 1) + '期日期'}
                  required
                  readOnly={!!r.paid}
                  value={r.date}
                  onChange={(e) => update(r.id, { date: e.target.value })}
                />
                <input
                  type="number"
                  step=".01"
                  inputMode="decimal"
                  aria-label={'第' + (i + 1) + '期金额'}
                  min=".01"
                  placeholder="金额"
                  required
                  readOnly={!!r.paid}
                  value={r.value}
                  onChange={(e) => update(r.id, { value: e.target.value })}
                />
                {r.paid ? (
                  <CircleCheck className="green" size={18} />
                ) : (
                  <button
                    type="button"
                    className="red"
                    aria-label={'移除第' + (i + 1) + '期'}
                    onClick={() => setRows(rows.filter((q) => q.id !== r.id))}
                  >
                    <Trash2 size={17} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <button type="button" className="link" onClick={add}>
            <Plus size={16} />
            增加一期
          </button>
          <small>允许同月多期或跳月。保存时按日期排序，已支付金额不会重新分配。</small>
        </>
      ) : (
        <small>
          {flex
            ? '灵活还款可随时记录，不预留未约定到期日的金额。'
            : '每月按首次应付日还款，短月取月末，尾款按实际剩余金额计算。'}
        </small>
      )}
      {b.a.some((a) => a.kind === '信用账户') && (
        <>
          <Picker
            title="对应的信用账户"
            disabled={!!locked.length}
            value={credit}
            onChange={(e) => C(e.target.value)}
            options={[{ id: '', name: '独立债务' }, ...b.a.filter((a) => a.kind === '信用账户')]}
          />
          {credit && <small>仅关联已经计入该账户负余额的欠款。还款以转账冲减欠款，不再计入支出。</small>}
        </>
      )}
      <Picker
        title="常用付款账户"
        name="payer"
        defaultValue={x.payer || ''}
        options={[{ id: '', name: '跟随记账偏好' }, ...b.a.filter((a) => a.id !== credit)]}
      />
      {x.id && <Field title="调整原因" name="reason" required={false} placeholder="可选，例如 月供调整" />}
      <Actions remove={x.id && remove} busy={busy} />
    </form>
  )
}

export function DebtPlan({ b, x, show, pay, today }) {
  const plan = terms(x, b.t)
  const due = plan.filter((r) => r.left)
  const [mode, M] = useState(due.length ? '仅未付' : '全部')
  const [year, Y] = useState('')
  const all = mode === '仅未付' ? due : plan
  const years = [...new Set(all.map((r) => r.date.slice(0, 4)).filter(Boolean))]
  const shown = all.filter((r) => !year || r.date.startsWith(year))
  let last = ''
  const left = sum(due, (r) => r.left)
  function choose(r, all = false) {
    pay({ debt: true, x, term: r.id, date: r.date, n: r.n, amount: all ? left : r.left })
  }
  return (
    <>
      <div className="summaryBox">
        <small>{x.name} · 剩余待还</small>
        <strong className={show(left).length > 10 ? 'big wideValue' : 'big'}>{show(left)}</strong>
        <small>
          {x.mode === '灵活还款' ? '灵活还款' : due.length + ' 期待付 · 共 ' + plan.length + ' 期'}
        </small>
        {!!due.length && (
          <button className="link" onClick={() => choose(due[0], true)}>
            提前结清全部
            <ChevronRight size={16} />
          </button>
        )}
      </div>
      {plan.length > 1 && (
        <div className="debtFilter">
          <ChipGroup
            options={['仅未付', '全部']}
            value={mode}
            onChange={(v) => {
              M(v)
              Y('')
            }}
          />
          {years.length > 1 && (
            <select aria-label="还款年份" value={year} onChange={(e) => Y(e.target.value)}>
              <option value="">所有年份</option>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          )}
          {!!due.length && (
            <button
              className="link"
              onClick={() => {
                M('仅未付')
                Y('')
                requestAnimationFrame(() =>
                  document.querySelector('.timeline .row')?.scrollIntoView({ block: 'center' }),
                )
              }}
            >
              定位最近未付
            </button>
          )}
        </div>
      )}
      <div className="timeline">
        {shown.length === 0 && <p>全部已付清</p>}
        {shown.map((r) => {
          const y = r.date.slice(0, 4),
            heading = y !== last && years.length > 1
          last = y
          return (
            <React.Fragment key={r.id}>
              {heading && <b className="yearHeading">{y} 年</b>}
              <button key={r.id} className="row" disabled={!r.left} onClick={() => choose(r)}>
                {r.left ? (
                  <CalendarDays className="blue" size={18} />
                ) : (
                  <CircleCheck className="green" size={18} />
                )}
                <div className="grow">
                  <b className="termDate">
                    {r.date ? (
                      <>
                        <span>第 {r.n} 期</span> <time>{r.date}</time>
                      </>
                    ) : (
                      '随时还款'
                    )}
                  </b>
                  <small className={r.left && r.date && r.date < today ? 'red' : ''}>
                    {r.left && r.date && r.date < today ? '逾期 · ' : ''}
                    {r.left ? (r.paid ? '部分还款' : '待还') : '已还清'} · 已还 <span>{show(r.paid)}</span>
                    {' / '}
                    <span>{show(r.amount)}</span>
                  </small>
                </div>
                <strong>{show(r.left)}</strong>
                {!!r.left && <ChevronRight size={16} />}
              </button>
            </React.Fragment>
          )
        })}
      </div>
      {x.changes?.length > 0 && (
        <>
          <h2>计划调整记录</h2>
          {x.changes.map((c, i) => (
            <div className="summaryBox" key={i}>
              <b>{c.reason}</b>
              <small>
                <time>{c.date}</time> · 调整后 {c.count} 期 · 总额 {show(c.before)} → {show(c.after)}
              </small>
            </div>
          ))}
        </>
      )}
    </>
  )
}
