import React, { useState } from 'react'
import { Bell, ChevronRight, Plus, Check, CalendarDays, Info } from 'lucide-react'
import { nameOf, options } from './catalog.js'
import { budget, cycles, period, dailyAllowance } from './budget.js'
import { Actions, Field, Money, cents, Picker } from './controls.jsx'

export function BudgetSettings({ b, save, busy, show, fail, today, cap, categoryMode = false }) {
  const [cycle, K] = useState(b.cycle.kind)
  const choices = options(b, '支出', '', true).filter(
    (c) => c.id === cap?.cat || !b.caps.some((r) => r.cat === c.id),
  )
  const initial = cap || (categoryMode ? { limit: 0, levels: [80, 100] } : b)
  const [levels, set] = useState(initial.levels)
  const [extra, E] = useState('')
  const [limit, L] = useState(initial.limit)
  const valid = (n) => Number.isInteger(n) && n >= 1 && n <= 100
  const add = (n) => [...new Set([...levels, n])].sort((a, b) => a - b)
  function toggle(n) {
    set(levels.includes(n) ? levels.filter((x) => x !== n) : add(n))
  }
  function submit(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (extra && !valid(+extra)) return fail('请输入 1 至 100 的整数')
    const ratios = extra ? add(+extra) : levels
    if (categoryMode) {
      const row = { cat: f.get('capCat'), limit: cents(f.get('limit')), levels: ratios }
      return save({ ...b, caps: [...b.caps.filter((x) => x.cat !== cap?.cat), row] })
    }
    save({
      ...b,
      cycle:
        cycle === '自定义' ? { kind: cycle, start: f.get('start'), end: f.get('end') } : { kind: cycle },
      levels: ratios,
      limit: cents(f.get('limit')),
      pay: +f.get('pay'),
      daily: cents(f.get('daily')),
    })
  }
  return (
    <form onSubmit={submit}>
      {categoryMode ? (
        <>
          <Picker title="预算分类" name="capCat" options={choices} defaultValue={cap?.cat} required />
          <small>同总预算周期。一级分类包含下属子分类，统计总支出时每笔只算一次。</small>
        </>
      ) : (
        <>
          <Picker title="预算周期" options={cycles} value={cycle} onChange={(e) => K(e.target.value)} />
          {cycle === '自定义' && (
            <div className="pair">
              <Field title="起始日期" name="start" type="date" defaultValue={b.cycle.start || today} />
              <Field title="截止日期" name="end" type="date" defaultValue={b.cycle.end || today} />
            </div>
          )}
          <small>
            {cycle === '发薪周期'
              ? '从发薪日到下次发薪日前一天，短月取月末。'
              : cycle === '每周'
                ? '每周一至周日。'
                : '切换周期时，请同步核对总预算和分类限额。'}
          </small>
        </>
      )}
      <Money
        title={categoryMode ? '分类支出上限' : '每期支出预算'}
        name="limit"
        initial={initial.limit}
        zero={!categoryMode}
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
      {!categoryMode && (
        <>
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
          <small>
            短月发薪取月末。每日开销设为 0 自动取近 30 天日均支出。提醒在应用内显示，每期每档一次。
          </small>
        </>
      )}
      {cap && (
        <button
          type="button"
          className="link red"
          onClick={() => save({ ...b, caps: b.caps.filter((x) => x.cat !== cap.cat) })}
        >
          移除此分类预算
        </button>
      )}
      <Actions busy={busy} />
    </form>
  )
}
export function BudgetCard({ b, today, show, open, go, compact = false }) {
  const { spent, remaining, reached, next, until, range, estimate } = budget(b, today)
  const percent = b.limit ? Math.floor((100 * spent) / b.limit) : 0
  const over = remaining < 0
  return (
    <section className={'budgetCard' + (compact ? ' compact' : '')}>
      <div className="head">
        <h2>{range.kind === '自然月' ? '本月预算' : range.kind + '预算'}</h2>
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
      {!compact && (
        <small className="periodText">
          {range.start} 至 {range.end} ·{' '}
          {range.active ? '含今天还剩 ' + range.days + ' 天' : today > range.end ? '已结束' : '未开始'}
        </small>
      )}
      {b.limit > 0 ? (
        <div className={show(Math.abs(remaining)).length > 10 ? 'budget wideBudget' : 'budget'}>
          <div className="line">
            <span className={over ? 'red' : ''}>
              {over ? '已超支' : '剩余'} <b>{show(Math.abs(remaining))}</b>
            </span>
            <b className={spent >= b.limit ? 'red' : 'blue'}>{percent}%</b>
          </div>
          <button
            type="button"
            aria-label="查看本期预算流水"
            className="track clickable"
            onClick={() => go(1, { period: range, type: '支出' }, true)}
          >
            <i
              style={{
                width: Math.min(100, percent) + '%',
                background: spent >= b.limit ? 'var(--danger)' : reached ? 'var(--orange)' : undefined,
              }}
            />
          </button>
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
              {estimate > 0 && (
                <p className={estimate > b.limit ? 'caution' : 'onTrack'}>
                  {estimate > b.limit
                    ? '按当前日均预计超支 ' + show(estimate - b.limit)
                    : '按当前日均预计期末剩余 ' + show(b.limit - estimate)}
                </p>
              )}
              <small>含普通还款。转账、预留、估值和调整不计入。消费预测按已过天数平均估算。</small>
              <button className="link drill" onClick={() => go(1, { period: range, type: '支出' }, true)}>
                本期支出明细
                <ChevronRight size={16} />
              </button>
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
export function Forecast({ b, today, s, show, open }) {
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
          <small>今日建议可花</small>
          <b>{show(dailyAllowance(b, today, s))}</b>
        </div>
      </div>
      <div className="line">
        <small>已预留账单及还款</small>
        <b>{show(s.fixed)}</b>
      </div>
    </section>
  )
}

export function CategoryBudgets({ b, today, show, open, go, Category }) {
  const range = period(b, today)
  return (
    <section className="capList">
      <div className="head">
        <h2>分类预算</h2>
        {b.caps.length < options(b, '支出', '', true).length && (
          <button className="link" onClick={() => open('cap', { categoryMode: true })}>
            <Plus size={16} />
            新增分类预算
          </button>
        )}
      </div>
      {!b.caps.length && <small>给餐饮、通勤等项目单独设限。可分别设置提醒比例。</small>}
      {b.caps.map((cap) => {
        const { spent, remaining, estimate, reached } = budget(b, today, cap)
        const name = nameOf(b, '支出', cap.cat),
          percent = Math.floor((spent * 100) / cap.limit)
        return (
          <div className="capLine" key={cap.cat}>
            <button
              className="row"
              onClick={() => go(1, { period: range, group: cap.cat, type: '支出' }, true)}
            >
              <Category b={b} name={cap.cat} />
              <div className="grow">
                <div className="line">
                  <b>{name}</b>
                  <b className={percent >= 100 ? 'red' : 'blue'}>{percent}%</b>
                </div>
                <div className="track">
                  <i
                    style={{
                      width: Math.min(100, percent) + '%',
                      background: remaining < 0 ? 'var(--danger)' : reached ? 'var(--orange)' : undefined,
                    }}
                  />
                </div>
                <small>
                  {show(spent)} / {show(cap.limit)} · {remaining < 0 ? '超支 ' : '剩余 '}
                  {show(Math.abs(remaining))}
                </small>
                {estimate > cap.limit && remaining >= 0 && (
                  <small className="red">按当前日均预计超支 {show(estimate - cap.limit)}</small>
                )}
              </div>
            </button>
            <button
              className="link"
              aria-label={'编辑' + name + '预算'}
              onClick={() => open('cap', { categoryMode: true, cap })}
            >
              编辑
            </button>
          </div>
        )
      })}
    </section>
  )
}
