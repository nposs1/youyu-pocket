import React, { useState } from 'react'
import { Bell, ChevronRight, Plus, Check, CalendarDays, Info } from 'lucide-react'
import { budget } from './budget.js'
import { Actions, Field, Money, cents } from './controls.jsx'

export function BudgetSettings({ b, save, busy, show, fail }) {
  const [levels, set] = useState(b.levels)
  const [extra, E] = useState('')
  const [limit, L] = useState(b.limit)
  const valid = (n) => Number.isInteger(n) && n >= 1 && n <= 100
  const add = (n) => [...new Set([...levels, n])].sort((a, b) => a - b)
  function toggle(n) {
    set(levels.includes(n) ? levels.filter((x) => x !== n) : add(n))
  }
  function submit(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (extra && !valid(+extra)) return fail('请输入 1 至 100 的整数')
    save({
      ...b,
      levels: extra ? add(+extra) : levels,
      limit: cents(f.get('limit')),
      pay: +f.get('pay'),
      daily: cents(f.get('daily')),
    })
  }
  return (
    <form onSubmit={submit}>
      <Money
        title="月度支出预算"
        name="limit"
        initial={b.limit}
        zero
        onChange={(e) => L(cents(e.target.value))}
      />
      <div>
        <b>提醒比例</b>
        <small>点击切换，可多选。全部取消或预算为零时不提醒。</small>
      </div>
      <div className={show(limit).length > 10 ? 'thresholds wideLimits' : 'thresholds'}>
        {[...new Set([30, 50, 60, 80, 90, 100, ...levels])]
          .sort((a, b) => a - b)
          .map((n) => (
            <button key={n} type="button" aria-pressed={levels.includes(n)} onClick={() => toggle(n)}>
              <b>
                {levels.includes(n) && <Check size={14} />}
                {n}%
              </b>
              <small>{show(Math.ceil((limit * n) / 100))}</small>
            </button>
          ))}
      </div>
      <div className="customPct">
        <input
          value={extra}
          type="number"
          min="1"
          max="100"
          inputMode="numeric"
          aria-label="自定义比例"
          placeholder="自定义比例 1–100%"
          onChange={(e) => E(e.target.value)}
        />
        <button
          className="soft"
          disabled={!valid(+extra)}
          type="button"
          onClick={() => {
            set(add(+extra))
            E('')
          }}
        >
          <Plus size={16} />
          添加
        </button>
      </div>
      <Field
        name="pay"
        title="每月发薪日"
        inputMode="numeric"
        type="number"
        min="1"
        max="31"
        defaultValue={b.pay}
      />
      <Money title="每日预计日常开销" name="daily" initial={b.daily} zero />
      <small>短月发薪取月末。每日开销设为 0 自动取近 30 天日均支出。提醒在应用内显示，每月每档一次。</small>
      <Actions busy={busy} />
    </form>
  )
}
export function BudgetCard({ b, today, show, open, go, compact = false }) {
  const { spent, remaining, reached, next, until } = budget(b, today)
  const percent = b.limit ? Math.floor((100 * spent) / b.limit) : 0
  const over = remaining < 0
  return (
    <section className={'budgetCard' + (compact ? ' compact' : '')}>
      <div className="head">
        <h2>本月预算</h2>
        {compact ? (
          <button className="link" onClick={() => go(6)}>
            查看预算
            <ChevronRight size={16} />
          </button>
        ) : (
          <button className="link" onClick={() => open('settings')}>
            编辑预算
          </button>
        )}
      </div>
      {b.limit > 0 ? (
        <div className={show(Math.abs(remaining)).length > 10 ? 'budget wideBudget' : 'budget'}>
          <div className="line">
            <span className={over ? 'red' : ''}>
              {over ? '已超支' : '剩余'} <b>{show(Math.abs(remaining))}</b>
            </span>
            <b className={spent >= b.limit ? 'red' : 'blue'}>{percent}%</b>
          </div>
          <div className="track">
            <i
              style={{
                width: Math.min(100, percent) + '%',
                background: spent >= b.limit ? 'var(--danger)' : reached ? 'var(--orange)' : undefined,
              }}
            />
          </div>
          <div className="line">
            <small>已用 {show(spent)}</small>
            <small>共 {show(b.limit)}</small>
          </div>
          {!compact && (
            <>
              <div className="budgetNote">
                <Bell size={16} />
                {next
                  ? '距离 ' + next + '% 提醒还有 ' + show(until)
                  : reached
                    ? '已达到 ' + reached + '% 提醒线'
                    : '提醒已关闭'}
              </div>
              <small>自然月实际支出，包含普通债务还款。不含转账、目标预留、余额调整和估值。</small>
            </>
          )}
        </div>
      ) : (
        <button className="soft" onClick={() => open('settings')}>
          设置月度预算
        </button>
      )}
    </section>
  )
}
export function Forecast({ s, show, open }) {
  return (
    <section
      className={
        [s.left, s.available, s.per].some((n) => show(n).length > 10) ? 'forecast wideAmounts' : 'forecast'
      }
    >
      <div className="head">
        <h2>发薪前预测</h2>
        <button className="badge" onClick={() => open('settings')}>
          <CalendarDays size={15} />
          距发薪 {s.days} 天
        </button>
      </div>
      <button className="pred" onClick={() => open('forecast')}>
        {s.left < 0 ? '预计资金缺口' : '预计可保留'} <Info size={15} />
      </button>
      <strong className={'big ' + (s.left < 0 ? 'red' : 'blue')}>{show(Math.abs(s.left))}</strong>
      <div className="split">
        <div>
          <small>发薪前可支配</small>
          <b>{show(s.available)}</b>
        </div>
        <div>
          <small>每日可用</small>
          <b>{show(Math.max(0, s.per))}</b>
        </div>
      </div>
      <div className="line">
        <small>已预留账单及还款</small>
        <b>{show(s.fixed)}</b>
      </div>
    </section>
  )
}
