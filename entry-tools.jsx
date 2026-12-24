import React, { useState } from 'react'
import { Calculator, Delete, Bookmark, Plus, Pencil, ChevronRight } from 'lucide-react'
import { id, cash } from './common.js'
import { calculate } from './calculator.js'
import { options, nameOf, kinds } from './catalog.js'
import { Actions, Picker, Field, Money, ChipGroup, cents } from './controls.jsx'
import { preferred } from './accounts.js'

export function EntryMoney({ initial, onAmount, open, setOpen }) {
  const [expr, E] = useState('')
  const [error, fail] = useState('')
  const [solved, set] = useState(false)
  function key(k, form) {
    fail('')
    if (k === '取消') {
      setOpen(false)
      return
    }
    if (k === '清空') {
      E('')
      set(false)
      return
    }
    if (k === '=' || k === '使用结果') {
      try {
        const n = calculate(expr),
          v = String(n / 100)
        if (k === '=') {
          E(v)
          set(true)
          return
        }
        onAmount(v)
        form.elements.amount.value = v
        setOpen(false)
      } catch (err) {
        fail(err.message)
      }
      return
    }
    set(false)
    if (k === '退格') {
      E(expr.slice(0, -1))
      return
    }
    if (['+', '-'].includes(k)) {
      if (expr && !expr.endsWith('.')) E(expr.replace(/[+-]$/, '') + k)
      return
    }
    const prev = solved ? '' : expr
    const last = prev.split(/[+-]/).at(-1)
    if (
      prev.length >= 149 ||
      (last.includes('.') && (k === '.' || last.split('.')[1].length >= 2)) ||
      (!last.includes('.') && last.length >= 9 && k !== '.')
    )
      return
    E((last === '0' && k !== '.' ? prev.slice(0, -1) : prev) + (!last && k === '.' ? '0.' : k))
  }
  return (
    <div className="amountBox">
      <Money initial={initial} onChange={(e) => onAmount(e.target.value)} readOnly={open} />
      <button
        type="button"
        className="calcToggle"
        aria-label="记账计算器"
        aria-expanded={open}
        onClick={(e) => {
          E(e.currentTarget.form.elements.amount.value)
          fail('')
          set(false)
          setOpen(!open)
        }}
      >
        <Calculator size={20} />
      </button>
      {open && (
        <div className="mathPanel">
          <div className="line">
            <b>金额计算</b>
            <button type="button" onClick={() => setOpen(false)}>
              取消
            </button>
          </div>
          <output aria-live="polite">
            {solved
              ? cash(Math.round(Number(expr) * 100))
              : expr.replace(/\d+/g, (x, i) =>
                  expr[i - 1] === '.' ? x : x.replace(/\B(?=(\d{3})+(?!\d))/g, ','),
                ) || '0'}
          </output>
          {error && (
            <small className="red" role="alert">
              {error}
            </small>
          )}
          <div className="pad">
            {['7', '8', '9', '退格', '4', '5', '6', '+', '1', '2', '3', '-', '清空', '0', '.', '='].map(
              (k) => (
                <button type="button" key={k} aria-label={k} onClick={(e) => key(k, e.currentTarget.form)}>
                  {k === '退格' ? <Delete size={20} /> : k}
                </button>
              ),
            )}
          </div>
          <button className="primary" type="button" onClick={(e) => key('使用结果', e.currentTarget.form)}>
            使用结果
          </button>
        </div>
      )}
    </div>
  )
}
export function Templates({ b, open, show }) {
  return (
    <>
      <p>点模板填入金额、分类和账户，核对后再保存。</p>
      {b.templates.map((t) => (
        <div className="templateLine" key={t.id}>
          <button
            className="row"
            onClick={() =>
              open('t', {
                x: { type: t.type, account: t.account, cat: t.cat, note: t.note, amount: t.amount },
              })
            }
          >
            <Bookmark size={18} className="blue" />
            <div className="grow">
              <b>{t.name}</b>
              <small>
                {nameOf(b, t.type, t.cat)} · {b.a.find((a) => a.id === t.account).name}
              </small>
            </div>
            <strong>{show(t.amount)}</strong>
            <ChevronRight size={15} />
          </button>
          <button aria-label={'编辑' + t.name} onClick={() => open('template', { x: t })}>
            <Pencil size={17} />
          </button>
        </div>
      ))}
      <button className="primary" onClick={() => open('template')}>
        <Plus size={18} />
        新增模板
      </button>
    </>
  )
}
export function TemplateEditor({ b, x = {}, save, busy, fail }) {
  const [type, K] = useState(x.type || '支出')
  const [confirm, D] = useState(false)
  const rest = b.templates.filter((t) => t.id !== x.id)
  function submit(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const row = {
      id: x.id || id(),
      type,
      account: f.get('account'),
      name: f.get('name').trim(),
      note: f.get('note').trim(),
      cat: f.get('cat'),
      amount: cents(f.get('amount')),
    }
    if (rest.some((t) => t.name === row.name)) return fail('模板名称已使用')
    save({ ...b, templates: x.id ? b.templates.map((t) => (t.id === row.id ? row : t)) : [...rest, row] })
  }
  return (
    <form onSubmit={submit}>
      <Field title="模板名称" name="name" placeholder="例如 工作日午餐" defaultValue={x.name} />
      <ChipGroup options={kinds} value={type} onChange={K} />
      <Money initial={x.amount} />
      <Picker title="分类" key={type} name="cat" options={options(b, type, x.cat)} defaultValue={x.cat} />
      <Picker title="账户" name="account" options={b.a} defaultValue={x.account || preferred(b, type)} />
      <Field title="备注" name="note" required={false} defaultValue={x.note} />
      {confirm && (
        <button type="button" className="red soft" onClick={() => save({ ...b, templates: rest })}>
          确认删除模板
        </button>
      )}
      <Actions busy={busy} remove={x.id && (() => D(true))} />
    </form>
  )
}
