import React, { useState, useRef } from 'react'
import {
  Wallet,
  Landmark,
  ArrowUp,
  ArrowDown,
  GripVertical,
  ArrowLeftRight,
  CreditCard,
  TrendingUp,
  ChevronRight,
  SlidersHorizontal,
  Plus,
  Coins,
  Pencil,
  Scale,
} from 'lucide-react'
import { assets, balance, reconcile, kinds, reasons, canOverdraw } from './accounts.js'
import { Actions, Picker, Field, Money, Toggle, cents } from './controls.jsx'
import { id } from './common.js'

export function Accounts({ b, s, show, open, go, save, busy }) {
  const sorted = assets(b)
  return (
    <>
      <section
        className={
          'assetSummary' +
          (Math.max(...[s.total, s.net, s.liquid].map((n) => show(n).length)) > 10 ? ' wideAmounts' : '')
        }
      >
        <div className="head">
          <h2>账户总余额</h2>
          <button className="link" onClick={() => open('prefs')}>
            <SlidersHorizontal size={16} />
            记账偏好
          </button>
        </div>
        <strong className="big">{show(s.total)}</strong>
        <div className="split">
          <div>
            <small>计入预算的资金</small>
            <b>{show(s.liquid)}</b>
          </div>
          <div>
            <small>扣除债务后</small>
            <b>{show(s.net)}</b>
          </div>
        </div>
        <div className="actions">
          <button className="soft" onClick={() => open('t', { type: '转账' })}>
            <ArrowLeftRight size={17} />
            账户间转账
          </button>
          <button className="primary" onClick={() => open('a')}>
            <Plus size={18} />
            新增账户
          </button>
        </div>
      </section>
      <section className="accountList">
        <div className="head">
          <h2>
            我的账户 <small>{b.a.length}</small>
          </h2>
          <select
            aria-label="资产排序"
            value={b.prefs.sort}
            disabled={busy}
            onChange={(e) => save({ ...b, prefs: { ...b.prefs, sort: e.target.value } })}
          >
            {['余额降序', '余额升序', '自定义'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        {sorted.map((a) => {
          const Icon =
            a.kind === '信用账户'
              ? CreditCard
              : a.kind === '投资理财'
                ? TrendingUp
                : a.kind === '定期存款' || a.name.includes('银行')
                  ? Landmark
                  : a.name === '现金'
                    ? Coins
                    : Wallet
          const x = b.a.find((r) => r.id === a.id)
          return (
            <button
              className={'row' + (show(a.value).length > 10 || a.name.length > 10 ? ' stackedAccount' : '')}
              key={x.id}
              onClick={() => open('account', { x })}
            >
              <span className={'symbol kind' + Math.max(0, kinds.indexOf(a.kind))}>
                <Icon size={21} />
              </span>
              <div className="grow">
                <b>{a.name}</b>
                <small>
                  {a.value < 0 ? (canOverdraw(a) ? '已透支' : '余额不足') : a.kind || kinds[0]}
                  {a.include === false ? ' · 不计预算' : ''}
                  {b.prefs.defaults.支出 === a.id ? ' · 默认支出' : ''}
                </small>
              </div>
              <strong className={a.value < 0 ? 'red' : ''}>{show(a.value)}</strong>
              <ChevronRight size={16} />
            </button>
          )
        })}
      </section>
    </>
  )
}
export function AccountView({ b, x, show, open, go }) {
  const value = balance(b, x.id)
  return (
    <>
      <div className="summaryBox">
        <small>{x.name} · 当前余额</small>
        <strong className={show(value).length > 10 ? 'big wideValue' : 'big'}>{show(value)}</strong>
        {value < 0 && (
          <small className="red">
            {canOverdraw(x) ? '已透支，待偿' : '余额不足，差额'} {show(-value)}
          </small>
        )}
        <small>
          初始余额 {show(x.amount)}　{x.include === false ? '不计入预算' : '计入预算'}
        </small>
      </div>
      <div className="toolgrid">
        <button onClick={() => open('t', { x: { account: x.id } })}>
          <Plus />
          记一笔
        </button>
        <button onClick={() => open('reconcile', { x })}>
          <Scale />
          {x.kind === '投资理财' ? '更新估值' : '核对余额'}
        </button>
        <button onClick={() => go(1, { account: x.id, all: '1' }, true)}>
          <ArrowLeftRight />
          查看流水
        </button>
        <button onClick={() => open('a', { x })}>
          <Pencil />
          编辑账户
        </button>
      </div>
    </>
  )
}
export function AccountEdit({ x = {}, b, save, busy, remove }) {
  const [kind, set] = useState(x.kind || kinds[0])
  const [include, includeSet] = useState(x.include !== false)
  function submit(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const account = {
      id: x.id || id(),
      kind,
      include,
      allow: kind === '信用账户' || f.has('allow'),
      name: f.get('name').trim(),
      amount: cents(f.get('amount')),
    }
    save({ ...b, a: x.id ? b.a.map((a) => (a.id === x.id ? account : a)) : [...b.a, account] })
  }
  return (
    <form onSubmit={submit}>
      <Field title="名称" name="name" defaultValue={x.name} placeholder="例如 工资卡" />
      <Picker
        title="账户类型"
        options={kinds}
        value={kind}
        onChange={(e) => {
          set(e.target.value)
          includeSet(kinds.indexOf(e.target.value) === 0)
        }}
      />
      <Money title="初始余额" initial={x.amount ?? 0} allowNegative />
      <small>
        {kind === '信用账户'
          ? '已欠金额填写负数。未用信用额度不属于资产。'
          : '仅用于建账或纠正期初数据。实际余额变动请使用「核对余额」。'}
      </small>
      <Toggle title="计入可用预算" checked={include} onChange={(e) => includeSet(e.target.checked)} />
      {kind !== '信用账户' && (
        <Toggle title="允许此账户透支" name="allow" defaultChecked={x.allow && x.kind !== '信用账户'} />
      )}
      <Actions busy={busy} remove={x.id && remove} />
    </form>
  )
}
export function Preferences({ b, save, busy }) {
  const [rows, set] = useState(b.a),
    [drag, grab] = useState(''),
    ref = useRef(null)
  function move(key, to) {
    set((list) => {
      const from = list.findIndex((a) => a.id === key)
      if (from === to || from < 0 || to < 0 || to >= list.length) return list
      const copy = [...list]
      copy.splice(to, 0, ...copy.splice(from, 1))
      return copy
    })
  }
  function pointer(e, a) {
    e.currentTarget.closest('.orderList').setPointerCapture?.(e.pointerId)
    ref.current = setTimeout(() => grab(a.id), 240)
  }
  function end() {
    clearTimeout(ref.current)
    grab('')
  }
  function submit(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const defaults = Object.fromEntries(['支出', '收入', '转账'].map((k) => [k, f.get(k)]))
    save({ ...b, a: rows, prefs: { ...b.prefs, strict: f.has('strict'), defaults } })
  }
  return (
    <form onSubmit={submit}>
      <div>
        <b>记账时的账户顺序</b>
        <small>长按左侧手柄拖动，或点箭头调整。默认账户不会跟着变化。</small>
      </div>
      <div
        className="orderList"
        onPointerMove={(e) => {
          if (!drag) return
          const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-order]')
          if (el) move(drag, Number(el.dataset.order))
        }}
        onPointerUp={end}
        onLostPointerCapture={end}
        onPointerCancel={end}
      >
        {rows.map((a, i) => (
          <div className={'orderRow ' + (drag === a.id ? 'dragging' : '')} data-order={i} key={a.id}>
            <button
              className="grip"
              type="button"
              aria-label={'拖动' + a.name}
              onPointerDown={(e) => pointer(e, a)}
            >
              <GripVertical size={19} />
            </button>
            <div className="grow" title={a.name}>
              {a.name}
            </div>
            <button
              type="button"
              disabled={!i}
              aria-label={'上移' + a.name}
              onClick={() => move(a.id, i - 1)}
            >
              <ArrowUp size={17} />
            </button>
            <button
              type="button"
              disabled={i === rows.length - 1}
              aria-label={'下移' + a.name}
              onClick={() => move(a.id, i + 1)}
            >
              <ArrowDown size={17} />
            </button>
          </div>
        ))}
      </div>
      {['支出', '收入', '转账'].map((k) => (
        <Picker
          key={k}
          name={k}
          title={'默认' + (k === '转账' ? '转出' : k) + '账户'}
          options={[...rows, { id: 'last', name: '沿用上次使用' }]}
          defaultValue={b.prefs.defaults[k]}
        />
      ))}
      <Toggle title="严格模式 · 禁止普通账户新增透支" defaultChecked={b.prefs.strict} name="strict" />
      <Actions busy={busy} />
    </form>
  )
}
export function Reconcile({ x, b, save, busy, today, show, fail }) {
  const [date, D] = useState(today),
    [actual, A] = useState(''),
    [reason, R] = useState(x.kind === '投资理财' ? '估值变动' : '余额调整')
  const before = balance(b, x.id, date),
    delta = cents(actual) - before
  const neutral = reasons.indexOf(reason) < 2
  function submit(e) {
    e.preventDefault()
    try {
      const row = reconcile(
        b,
        x.id,
        cents(actual),
        date,
        reason,
        e.currentTarget.elements.note.value.trim(),
      )
      save({ ...b, t: [row, ...b.t] })
    } catch (e) {
      fail(e.message)
    }
  }
  return (
    <form onSubmit={submit}>
      <div className="summaryBox">
        <small>{x.name} · 当日账面余额</small>
        <strong className="big">{show(before)}</strong>
      </div>
      <Money title="实际余额" allowNegative value={actual} onChange={(e) => A(e.target.value)} />
      <div className="line">
        <span>本次差额</span>
        <b className={delta < 0 ? 'red' : 'green'}>{actual === '' ? '—' : show(delta)}</b>
      </div>
      <Picker title="变动原因" options={reasons} value={reason} onChange={(e) => R(e.target.value)} />
      <Field title="核对日期" type="date" value={date} max={today} onChange={(e) => D(e.target.value)} />
      <Field title="备注" name="note" required={false} placeholder="可选" />
      <small>
        {neutral ? '只更新余额与资产，不计入收支、月预算或日均开销。' : '这笔差额会计入实际收支统计。'}
        将保留调整前后金额，可在明细中撤销。账户间移动请记转账。
      </small>
      <Actions busy={busy} title="确认调整" />
    </form>
  )
}
