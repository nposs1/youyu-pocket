import { TxButton } from './gestures.jsx'
import { Templates, TemplateEditor } from './entry-tools.jsx'
import { CatalogEditor, EditCategory, LayoutEditor } from './organize.jsx'
import { category, nameOf, options as optionsFor, glyphs, members } from './catalog.js'
import { recycle, recoverItem } from './recovery.js'
import { Bin, RestorePreview } from './recovery-ui.jsx'
import { PawPrint, Coffee, Plane, Tags, Bookmark, PanelsTopLeft, History } from 'lucide-react'
import { dateTicks, progressPercent } from './display.js'
import { bindViewport } from './viewport.js'
import { api, originalBook, android } from './store.js'
import { Install, download, installApp } from './install.jsx'
import React, { useState as state, useEffect, useLayoutEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  CalendarClock,
  CreditCard,
  Target,
  ChartPie,
  Settings,
  ChevronDown,
  ChevronRight,
  Plus,
  Eye,
  EyeOff,
  Bell,
  CalendarDays,
  X,
  Utensils,
  TrainFront,
  ShoppingBag,
  House,
  Gamepad2,
  Smartphone,
  Hospital,
  GraduationCap,
  Ellipsis,
  Banknote,
  BriefcaseBusiness,
  Gift,
  TrendingUp,
  Coins,
  ArrowDownLeft,
  ArrowUpRight,
  Scale,
  Download,
  Upload,
  Pencil,
  TriangleAlert,
  SlidersHorizontal,
  Menu,
  Clock3,
  ChartNoAxesCombined,
  ReceiptText,
  ArrowRightLeft,
} from 'lucide-react'
import {
  day,
  id,
  shift,
  monthly,
  fmt,
  cash,
  blank,
  cats,
  incomes,
  sum,
  schedule,
  paid,
  validate,
  diff,
  upgrade,
} from './model.js'
import { preferred, shortfalls } from './accounts.js'
import { budget, markBudget, dailyAllowance } from './budget.js'
import { Accounts, AccountView, AccountEdit, Preferences, Reconcile } from './account-ui.jsx'
import { DebtEditor, DebtPlan } from './debt-ui.jsx'
import { Entry } from './entry.jsx'
import { BudgetCard, BudgetSettings, Forecast, CategoryBudgets } from './budget-ui.jsx'
import { Field, Money, Picker, Actions, cents } from './controls.jsx'
import { ArrowLeft, Percent } from 'lucide-react'
installApp()
const pages = [
  '财务总览',
  '收支明细',
  '账户资产',
  '固定支出',
  '债务还款',
  '存钱目标',
  '预算管理',
  '设置与备份',
]
const icons = [
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  CalendarClock,
  CreditCard,
  Target,
  ChartPie,
  Settings,
]
const colors = [
  '#3666fa',
  '#29c6ac',
  '#ffab54',
  '#9577f8',
  '#ff7991',
  '#53b3ff',
  '#5983d0',
  '#f27455',
  '#87b342',
  '#de75ca',
  '#517daa',
  '#a2afc7',
]
const catIcons = [
  Utensils,
  TrainFront,
  ShoppingBag,
  House,
  Gamepad2,
  Smartphone,
  House,
  CreditCard,
  Hospital,
  GraduationCap,
  Coins,
  Ellipsis,
  Banknote,
  Gift,
  BriefcaseBusiness,
  TrendingUp,
  Plane,
  Percent,
  Coffee,
  PawPrint,
]
const mm = (d) => +d.slice(5, 7) + '月' + +d.slice(8) + '日'
const current = () => day().slice(0, 7)
const cnMonth = (s) => s.slice(0, 4) + '年' + +s.slice(5, 7) + '月'
const signed = (t) =>
  t.type === '收入' || (t.type === '调整' && t.after > t.before)
    ? '+'
    : t.type === '支出' || t.type === '调整'
      ? '−'
      : ''
const types = ['支出', '收入', '转账']
function KeyboardDismiss() {
  return (
    <button
      type="button"
      className="keyboardDismiss"
      aria-label="收起键盘"
      onPointerDown={(e) => e.preventDefault()}
      onClick={(e) => {
        const dialog = e.currentTarget.closest('dialog')
        dialog.querySelector('input:focus,textarea:focus,select:focus')?.blur()
      }}
    >
      收起
    </button>
  )
}
function SymbolBox({ icon: I, color = '#3166fc' }) {
  return (
    <span className="symbol" style={{ color, background: color + '17' }}>
      <I size={20} />
    </span>
  )
}
function Category({ name, b, type = '支出', glyph, color }) {
  const c = b && category(b, type, name)
  if (c || glyph)
    return (
      <SymbolBox icon={catIcons[glyphs.indexOf(glyph || c.icon)] || Ellipsis} color={color || c.color} />
    )
  let i = [...cats, ...incomes].indexOf(name)
  return (
    <SymbolBox
      icon={catIcons[i] || ArrowLeftRight}
      color={i < 0 ? '#647bba' : i >= cats.length ? '#12af88' : colors[i]}
    />
  )
}
function Seg({ options, value, on }) {
  return (
    <div className="seg">
      {options.map((x) => (
        <button
          type="button"
          key={x}
          aria-pressed={value === x}
          onClick={() => on(x)}
          className={value === x ? 'on' : ''}
        >
          {x}
        </button>
      ))}
    </div>
  )
}
function Progress({ v, color }) {
  return (
    <div className="track">
      <i style={{ width: Math.min(100, Math.max(0, v)) + '%', background: color }} />
    </div>
  )
}
function PlanProgress({ debt, value, total, show }) {
  const label = debt ? '还款进度' : '存钱进度'
  const percent = progressPercent(value, total)
  return (
    <div className="planProgress">
      <div className="planPair">
        <span>{label}</span>
        <b className={percent === 100 ? 'green' : 'blue'}>{percent}%</b>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={percent}>
        <Progress v={(value * 100) / total} color={percent === 100 ? 'var(--income)' : undefined} />
      </div>
      <div className="planPair planAmounts">
        <span>
          {debt ? '已还' : '已存'} <b>{show(value)}</b>
        </span>
        <span>
          {debt ? '总额' : '目标'} <b>{show(total)}</b>
        </span>
      </div>
    </div>
  )
}
function Empty({ text = '暂无记录' }) {
  return (
    <div className="empty">
      <ReceiptText size={30} />
      {text}
    </div>
  )
}
function Dialog({ children, title, close }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const el = ref.current
    if (el.showModal) el.showModal()
    else el.setAttribute('open', '')
    if (title === '记一笔') el.querySelector('[name=amount]')?.focus({ preventScroll: true })
    const release = bindViewport(el)
    return () => {
      release()
      el.close?.()
    }
  }, [])
  useEffect(() => {
    const el = ref.current
    const alert = el.querySelector('.dialog > [role=alert]')
    if (el.querySelector('.guard')) {
      el.scrollTop = 0
      return
    }
    if (!alert) return
    el.querySelector('input:focus,select:focus')?.blur()
    el.scrollTop = el.scrollHeight
  }, [children])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !e.currentTarget.querySelector('form')) close()
      }}
    >
      <div className="dialog">
        <div className="head">
          <h2>{title}</h2>
          <button aria-label="关闭" onClick={close}>
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function Chart({ end, list, hide }) {
  const plot = useRef(null)
  let [range, set] = state('近7天'),
    [tip, hover] = state(-1)
  const n = range === '近7天' ? 7 : 30,
    days = Array.from({ length: n }, (_, i) => shift(end, i - n + 1))
  useLayoutEffect(() => {
    const area = plot.current
    const labels = [...area.querySelectorAll('.xlabel')]
    const axis = [...area.querySelectorAll('.gridLine span')]
    const measure = () => {
      const gutter = Math.max(...axis.map((e) => e.offsetWidth)) + 14
      area.style.marginLeft = Math.max(36, gutter) + 'px'
      const width = area.clientWidth
      // Update before the resize frame paints. The first date is always visible.
      const pixels = Math.ceil(labels[0].getBoundingClientRect().width)
      const ticks = new Set(dateTicks(n, width, pixels))
      labels.forEach((el, i) => {
        el.hidden = !ticks.has(i)
      })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(area)
    observer.observe(labels[0])
    for (const e of axis) observer.observe(e)
    return () => observer.disconnect()
  }, [n, end])
  const data = React.useMemo(() => {
    const sums = new Map()
    for (const t of list) {
      if (t.date < days[0] || t.date > end) continue
      const key = t.type + t.date
      sums.set(key, (sums.get(key) || 0) + t.amount)
    }
    return ['收入', '支出'].map((type) => days.map((d) => (sums.get(type + d) || 0) / 100))
  }, [list, end, n])
  let max = Math.max(4, ...data.flat()),
    base = 10 ** Math.floor(Math.log10(max / 4)),
    step = Math.ceil(max / 4 / base) * base
  const x = (i) => (i * 550) / (n - 1),
    y = (v) => 172 - (v * 168) / (step * 4)
  function line(arr) {
    return arr
      .map((v, i) =>
        i
          ? 'C' +
            (x(i) - x(1) * 0.52) +
            ' ' +
            y(arr[i - 1]) +
            ' ' +
            (x(i) - x(1) * 0.48) +
            ' ' +
            y(v) +
            ' ' +
            x(i) +
            ' ' +
            y(v)
          : 'M0 ' + y(v),
      )
      .join(' ')
  }
  return (
    <section className="trend">
      <div className="head">
        <h2>收支趋势</h2>
        <Seg
          value={range}
          options={['近7天', '近30天']}
          on={(v) => {
            hover(-1)
            set(v)
          }}
        />
      </div>
      <div className="legend">
        <span>
          <i />
          收入
        </span>
        <span>
          <i />
          支出
        </span>
      </div>
      <div
        className="plot"
        ref={plot}
        onPointerLeave={() => hover(-1)}
        onPointerMove={(e) => {
          let r = e.currentTarget.getBoundingClientRect()
          hover(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))))
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="gridLine" key={i} style={{ bottom: ((i * 168) / 4 / 176) * 100 + 2.27 + '%' }}>
            <span>
              {hide
                ? '***'
                : step * i >= 10000
                  ? +((step * i) / 10000).toFixed(2) + '万'
                  : (step * i).toLocaleString()}
            </span>
          </div>
        ))}
        <svg viewBox="0 0 550 176" preserveAspectRatio="none">
          {data.map((arr, j) => {
            let c = j ? 'var(--orange)' : 'var(--series)'
            return (
              <g key={j}>
                <defs>
                  <linearGradient id={'g' + j} x2="0" y2="1">
                    <stop stopColor={c} stopOpacity=".20" />
                    <stop offset="1" stopColor={c} stopOpacity=".012" />
                  </linearGradient>
                </defs>
                <path d={line(arr) + ' L550 172H0Z'} fill={'url(#g' + j + ')'} />
                <path
                  d={line(arr)}
                  stroke={c}
                  strokeWidth="3"
                  fill="none"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            )
          })}
        </svg>
        {data.map((arr, j) =>
          arr.map(
            (v, i) =>
              (n === 7 || tip === i) && (
                <i
                  key={j + '-' + i}
                  style={{
                    left: x(i) / 5.5 + '%',
                    top: y(v) / 1.76 + '%',
                    borderColor: j ? 'var(--orange)' : 'var(--series)',
                  }}
                />
              ),
          ),
        )}
        {days.map((d, i) => (
          <span className="xlabel" key={d} style={{ left: x(i) / 5.5 + '%' }}>
            {d.slice(5).replace('-', '/')}
          </span>
        ))}
        {days[tip] && (
          <div
            className="tip"
            style={{ left: x(tip) / 5.5 + '%', transform: 'translateX(-' + x(tip) / 5.5 + '%)' }}
          >
            {mm(days[tip])}
            <br />
            收入 {hide ? '***' : cash(Math.round(data[0][tip] * 100))}
            <br />
            支出 {hide ? '***' : cash(Math.round(data[1][tip] * 100))}
          </div>
        )}
      </div>
    </section>
  )
}
function categories(list, kind, b) {
  const totals = new Map()
  for (const t of list) if (t.type === kind) totals.set(t.cat, (totals.get(t.cat) || 0) + t.amount)
  return b.catalog
    .filter((c) => c.type === kind && totals.has(c.id))
    .map((c) => ({ ...c, amount: totals.get(c.id) }))
    .sort((a, b) => b.amount - a.amount)
}
function Ring({ list, show, more, month, b }) {
  let [kind, set] = state('支出')
  let rows = categories(list, kind, b),
    total = sum(rows),
    start = 0
  if (rows.length > 5)
    rows = [...rows.slice(0, 4), { name: '其余', amount: sum(rows.slice(4)), color: '#a8b5ce' }]
  return (
    <section className="ring">
      <div className="head">
        <h2>
          <button
            className="ringSwap"
            aria-label="切换收入和支出分类"
            onClick={() => set(kind === '支出' ? '收入' : '支出')}
          >
            {kind}分类
            <ArrowRightLeft size={16} />
          </button>
        </h2>
        <button className="quiet" onClick={() => more(kind)}>
          查看全部 <ChevronRight size={16} />
        </button>
      </div>
      <div className={'donutZone' + (show(total).length > 9 ? ' largeSum' : '')}>
        {total ? (
          <>
            <button
              className="donut"
              onClick={() => set(kind === '支出' ? '收入' : '支出')}
              aria-label="切换收支分类"
            >
              <svg viewBox="0 0 120 120">
                {rows.map((r) => {
                  let o = start,
                    a = (r.amount / total) * 100
                  start += a
                  return (
                    <circle
                      key={r.name}
                      cx="60"
                      cy="60"
                      r="50"
                      pathLength="100"
                      fill="none"
                      stroke={r.color}
                      strokeWidth="17"
                      strokeDasharray={Math.max(0.03, a - (rows.length === 1 ? 0 : 0.8)) + ' 100'}
                      strokeDashoffset={-o}
                      transform="rotate(-90 60 60)"
                    />
                  )
                })}
              </svg>
              <div>
                {month === current() ? '本月' : +month.slice(5) + '月'}
                {kind}
                <strong>{show(total)}</strong>
              </div>
            </button>
            <div className="rank">
              {rows.map((r) => (
                <button key={r.name} onClick={() => more(kind)}>
                  <i style={{ background: r.color }} />
                  {r.name}
                  <b>{show(r.amount)}</b>
                  <span>{Math.round((100 * r.amount) / total)}%</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <Empty text={'当月暂无' + kind} />
        )}
      </div>
    </section>
  )
}
const modes = ['跟随系统', '浅色', '深色']
const accents = ['经典蓝', '翡翠绿', '极简黑白', '暖杏色']
const signs = ['默认', '红收绿支', '绿收红支']
function useChoice(name, values) {
  const [choice, set] = state(() => {
    try {
      const value = localStorage.getItem('youyu.' + name)
      if (values.includes(value)) return value
    } catch {}
    return values[0]
  })
  useLayoutEffect(() => {
    document.documentElement.dataset[name] = choice
    try {
      localStorage.setItem('youyu.' + name, choice)
    } catch {}
  }, [name, choice])
  return [choice, set]
}
const preferenceKey = 'youyu.appearance'
function useAppearance() {
  const [accent, setAccent] = useChoice('accent', accents)
  const [sign, setSign] = useChoice('sign', signs)
  const [mode, choose] = state(() => {
    try {
      const saved = localStorage.getItem(preferenceKey)
      if (modes.includes(saved)) return saved
    } catch {}
    return modes[0]
  })
  useLayoutEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark =
        mode === '深色' || (mode === '跟随系统' && (android ? window.YouyuAndroid.night() : media?.matches))
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? '#0d1422' : '#285cf7')
    }
    apply()
    if (android) {
      window.addEventListener('nightchange', apply)
      return () => window.removeEventListener('nightchange', apply)
    }
    if (!media || mode !== '跟随系统') return
    if (media.addEventListener) {
      media.addEventListener('change', apply)
      return () => media.removeEventListener('change', apply)
    }
    media.addListener?.(apply)
    return () => media.removeListener?.(apply)
  }, [mode])
  function update(next) {
    choose(next)
    try {
      localStorage.setItem(preferenceKey, next)
    } catch {}
  }
  return (
    <section className="appearance">
      <h2>外观</h2>
      <Seg options={modes} value={mode} on={update} />
      <div className="themeChoices">
        {accents.map((n, i) => (
          <button type="button" key={n} aria-pressed={n === accent} onClick={() => setAccent(n)}>
            <i style={{ background: ['#285cf7', '#00755e', '#323640', '#a84c19'][i] }} />
            {n}
          </button>
        ))}
      </div>
      <small>收支金额配色</small>
      <Seg options={signs} value={sign} on={setSign} />
    </section>
  )
}
function App() {
  const appearance = useAppearance()
  const [book, B] = state(null),
    [rev, R] = state(0),
    [history, H] = state([]),
    [page, P] = state(() => (new URLSearchParams(location.search).get('action') === 'details' ? 1 : 0)),
    [month, M] = state(current),
    [today, T] = state(day),
    [hide, V] = state(false),
    [modal, D] = state(null),
    [msg, N] = state(''),
    [error, Err] = state(''),
    [busy, S] = state(false),
    [filter, F] = state({}),
    [offline, O] = state(false)
  const lock = useRef(false),
    timer = useRef(),
    upload = useRef(),
    requestNumber = useRef(0)
  const [guard, G] = state(null),
    [trail, Trail] = state([])
  const [hiddenDetails, reveal] = state(false)
  const latestDay = useRef(today)
  const [resumeShortcut, shortcut] = state(() => new URLSearchParams(location.search).get('action'))
  useEffect(() => {
    if (!book || !resumeShortcut) return
    if (resumeShortcut === 'record') open('t')
    if (['record', 'details'].includes(resumeShortcut))
      try {
        window.history.replaceState(null, '', '/')
      } catch {}
    shortcut(null)
  }, [book, resumeShortcut])
  const [undoId, U] = state('')
  const [maxRows, Max] = state(100)
  const ledger = React.useMemo(
    () =>
      book && {
        accountNames: new Map(book.a.map((a) => [a.id, a.name])),
        forecast: schedule(book, today),
        sorted: book.t.slice().sort((a, b) => b.date.localeCompare(a.date)),
        status: budget(book, today),
        capStatus: book.caps.map((cap) => budget(book, today, cap)),
      },
    [book, today],
  )
  const show = (n) => (hide ? '••••' : cash(n))
  function toast(m, undo = '') {
    U(undo)
    clearTimeout(timer.current)
    N(m)
    timer.current = setTimeout(
      () => {
        N('')
        U('')
      },
      undo ? 6500 : 3000,
    )
  }
  async function sync(force = false) {
    if (lock.current) return
    const request = ++requestNumber.current
    try {
      let r = await api()
      if (lock.current || request !== requestNumber.current) return
      if (force || (!modal && r.rev > rev)) {
        B(r.book)
        R(r.rev)
        Err('')
      }
      if (!modal && r.rev >= rev) H(r.history)
      O(false)
    } catch (e) {
      if (request === requestNumber.current) {
        O(true)
        if (!book) Err(e.message || '无法加载本机账本')
      }
    }
  }
  useEffect(() => {
    sync(true)
  }, [])
  useLayoutEffect(() => {
    let fn = () => {
      if (document.hidden) return
      const now = day(),
        prior = latestDay.current
      if (prior !== now) {
        M((m) => (m === prior.slice(0, 7) ? now.slice(0, 7) : m))
        T(now)
        latestDay.current = now
      }
      sync()
    }
    document.addEventListener('visibilitychange', fn)
    window.addEventListener('focus', fn)
    window.addEventListener('online', fn)
    window.addEventListener('pageshow', fn)
    let t = setInterval(fn, 60000)
    return () => {
      document.removeEventListener('visibilitychange', fn)
      window.removeEventListener('focus', fn)
      window.removeEventListener('online', fn)
      window.removeEventListener('pageshow', fn)
      clearInterval(t)
    }
  }, [modal, rev, book])

  function open(k, params = {}) {
    if (lock.current) return
    requestNumber.current++
    Err('')
    G(null)
    reveal(false)
    D(k ? { k, ...params } : null)
  }
  function go(i, filter = {}, remember = false) {
    if (lock.current) return
    Trail(remember ? [...trail, { page, filter: currentFilter, scroll: window.scrollY }] : [])
    Max(100)
    P(i)
    F(filter)
    open()
    window.scrollTo(0, 0)
  }
  const currentFilter = filter
  function back() {
    if (guard) {
      G(null)
      Err('')
      return true
    }
    if (modal?.resume) {
      D(modal.resume)
      Err('')
      return true
    }
    if (modal) {
      open()
      return true
    }
    if (!page) return false
    if (!trail.length) go(0)
    else {
      const prior = trail[trail.length - 1]
      Trail(trail.slice(0, -1))
      P(prior.page)
      F(prior.filter)
      open()
      requestAnimationFrame(() => window.scrollTo(0, prior.scroll))
    }
    return true
  }
  async function save(data, options = {}) {
    if (lock.current) return
    try {
      const { op = 'save', row, approved = false, again = false } = options
      validate(data)
      Err('')
      let notice = ''
      if (op === 'save') {
        if (!approved) {
          const shortage = shortfalls(book, data)
          const duplicate =
            row?.type === '转账' &&
            book.t.some(
              (t) =>
                t.id !== row.id &&
                t.type === '转账' &&
                t.amount === row.amount &&
                t.date === row.date &&
                t.account === row.account &&
                t.to === row.to,
            )
          if (shortage.length || duplicate) {
            if (!modal) D({ k: 'bin' })
            G({ data, row, shortage, duplicate, again })
            return
          }
        }
        const marked = markBudget(book, data, today)
        data = marked.book
        const tip = marked.notices.sort((a, b) => b.level - a.level)[0]
        if (tip)
          notice =
            (tip.id === 'total'
              ? b.cycle.kind === '自然月'
                ? '月预算'
                : '本期预算'
              : nameOf(b, '支出', tip.id) + '预算') +
            '已达 ' +
            tip.level +
            '%'
      }
      lock.current = true
      requestNumber.current++
      S(true)
      const r = await api({ op, rev, ...(op === 'backup' ? {} : { book: data }) })
      R(r.rev)
      B(r.book)
      D(
        modal?.resume ||
          (again && row
            ? {
                k: 't',
                repeat: id(),
                x: { type: row.type, account: row.account, date: row.date, to: row.to },
              }
            : null),
      )
      G(null)
      reveal(false)
      if (op === 'restore') {
        F({})
        M(current())
        Trail([])
      }
      toast(
        op === 'backup'
          ? '本机备份已创建'
          : op === 'restore'
            ? '账本已恢复'
            : modal?.k === 'delete'
              ? '已移至回收站'
              : notice
                ? '已保存 · ' + notice
                : '已存到本机',
        modal?.k === 'delete' ? data.bin[0].record.id : '',
      )
      O(false)
      H(r.history)
    } catch (e) {
      Err(e.message || '保存失败，请检查可用空间')
    } finally {
      lock.current = false
      S(false)
    }
  }
  useLayoutEffect(() => {
    window.youyuShortcut = (action) => {
      if (!book || modal || lock.current) return
      if (action === 'record') open('t')
      if (action === 'details') go(1)
    }
    window.youyuBack = back
    const exported = (e) => toast(e.detail)
    window.addEventListener('exported', exported)
    return () => {
      delete window.youyuBack
      delete window.youyuShortcut
      window.removeEventListener('exported', exported)
    }
  }, [page, modal, book, trail, guard, filter])
  async function recover() {
    try {
      await download(await originalBook(), '有余记账-' + day() + '-v0.json')
    } catch (e) {
      if (e.name !== 'AbortError') Err('导出失败。请保留应用和原文件，检查可用空间。')
    }
  }
  if (!book)
    return (
      <div className="loading">
        <img width="52" src="/logo.svg" />
        {error || '正在加载本机账本…'}
        {error && (
          <button className="primary" onClick={() => sync(true)}>
            重新加载
          </button>
        )}
        {error && (
          <button className="soft" onClick={recover}>
            导出原账本
          </button>
        )}
      </div>
    )
  const b = book,
    s = ledger.forecast,
    list = ledger.sorted,
    monthList = list.filter((t) => t.date.startsWith(month)),
    income = sum(monthList.filter((t) => t.type === '收入')),
    expense = sum(monthList.filter((t) => t.type === '支出')),
    status = ledger.status,
    spent = status.spent
  const end = month === current() ? today : shift(monthly(month + '-01', 1), -1)
  const acc = (i) => ledger.accountNames.get(i)
  let alerts = []
  if (s.left < 0)
    alerts.push({
      title: '发薪前预计资金不足',
      text: '预计缺口 ' + show(-s.left),
      click: () => open('forecast'),
    })
  for (const [i, cap] of b.caps.entries()) {
    const met = ledger.capStatus[i]
    if (met.range.active && met.reached)
      alerts.push({
        title: nameOf(b, '支出', cap.cat) + '预算已达 ' + met.reached + '%',
        text: '已用 ' + show(met.spent) + ' / ' + show(cap.limit),
        click: () => go(6),
      })
  }
  if (status.range.active && status.reached)
    alerts.push({
      title: '本期预算已达 ' + status.reached + '%',
      text:
        '已用 ' +
        show(spent) +
        ' · ' +
        (status.remaining < 0 ? '超支 ' : '剩余 ') +
        show(Math.abs(status.remaining)),
      click: () => go(6),
    })
  for (let item of s.due.filter((q) => diff(q.date, today) <= 7))
    alerts.push({
      title: item.x.name,
      text:
        (item.date < today ? '已逾期 · ' : item.date === today ? '今天 · ' : '') + mm(item.date) + ' 到期',
      amount: item.amount,
      click: () => pay(item),
      item,
    })
  for (let g of b.g.filter((g) => g.end <= today && g.saved < g.amount))
    alerts.push({
      title: g.name,
      text: '目标到期，还差 ' + show(g.amount - g.saved),
      click: () => go(5),
    })
  function pay(item) {
    const bill = item.x
    let account = bill.payer || preferred(b, bill.credit ? '转账' : '支出')
    if (bill.credit === account) account = b.a.find((a) => a.id !== bill.credit)?.id || account
    open('t', {
      item,
      term: item.term,
      x: {
        date: today,
        account,
        amount: item.amount,
        type: '支出',
        note: bill.name,
        cat: item.debt ? '还款' : bill.cat,
        ...(item.debt ? { debt: bill.id } : { fixed: bill.id, period: item.date }),
      },
    })
  }
  function start() {
    if (!rev) open('start')
  }
  function newT() {
    open('t')
  }
  function nav(i) {
    const Icon = icons[i]
    return (
      <button key={i} className={page === i ? 'active' : ''} onClick={() => go(i)}>
        <Icon size={21} />
        {pages[i]}
      </button>
    )
  }
  function add(k, label) {
    return (
      <button className="soft" onClick={() => open(k)}>
        <Plus size={18} />
        {label}
      </button>
    )
  }
  function undo(id) {
    if (lock.current) return
    try {
      const data = recoverItem(book, id, today)
      validate(data)
      const item = book.bin.find((i) => i.record.id === id)
      save(data, { row: item?.key === 't' ? item.record : undefined })
    } catch (e) {
      if (modal) Err(e.message)
      else toast(e.message)
    }
  }
  function copyRow(t) {
    const { account, amount, type, cat, to, note } = t
    open('t', { x: { account, amount, type, cat, to, note, date: today } })
  }
  function rows(data, emptyText = '暂无流水，点击「记一笔」添加') {
    return data.length ? (
      data.map((t) => (
        <TxButton
          key={t.id}
          actions={() => open('txTools', { x: t })}
          copy={!t.reason && !t.debt && !t.fixed ? () => copyRow(t) : null}
          onClick={() => open(t.reason ? 'audit' : 't', { x: t })}
        >
          <Category b={b} type={t.type} name={t.cat} />
          <div className="grow">
            <b>
              {t.type === '转账' ? acc(t.account) + ' → ' + acc(t.to) : t.note || nameOf(b, t.type, t.cat)}
            </b>
            <small>
              {t.reason || nameOf(b, t.type, t.cat)}
              {t.fixed ? ' · 已核销' : t.debt ? ' · 已还款' : ''}
              <span className="phone-date">
                {' '}
                · {t.type !== '转账' ? acc(t.account) + ' · ' : ''}
                {t.date.startsWith(today.slice(0, 4)) ? mm(t.date) : t.date}
              </span>
            </small>
          </div>
          <span className="desktop">{acc(t.account)}</span>
          <span className="desktop">
            {t.date === today ? '今天' : t.date === shift(today, -1) ? '昨天' : mm(t.date)}
          </span>
          <strong
            data-flow={t.type}
            className={t.type === '收入' ? 'green' : t.type === '转账' ? 'blue' : ''}
          >
            {signed(t)}
            {show(t.amount)}
          </strong>
        </TxButton>
      ))
    ) : (
      <Empty text={emptyText} />
    )
  }
  function reminders(n) {
    return alerts.length ? (
      alerts.slice(0, n).map((a, i) => (
        <button key={i} className="row alertRow" onClick={a.click}>
          <SymbolBox
            icon={
              a.item
                ? a.item.debt
                  ? CreditCard
                  : a.item.x.cat === '话费'
                    ? Smartphone
                    : CalendarClock
                : TriangleAlert
            }
            color={a.item?.debt ? '#8e69f8' : a.item ? '#3265f8' : '#f59138'}
          />
          <div className="grow">
            <b>{a.title}</b>
            <small>{a.text}</small>
          </div>
          {a.amount && <b>{show(a.amount)}</b>}
          <ChevronRight size={16} />
        </button>
      ))
    ) : (
      <Empty text="未来 7 天暂无提醒" />
    )
  }
  const shared = { b, s, Category, today, show, open, go, save, busy, fail: Err }
  function dueList(items) {
    return items.map((q) => (
      <button key={q.x.id + (q.term || q.date)} className="row dueRow" onClick={() => pay(q)}>
        <Category b={b} name={q.x.cat || '还款'} />
        <div className="grow">
          <b>{q.x.name}</b>
          <small className={q.date < today ? 'red' : ''}>
            {q.date < today ? '已逾期 · ' : ''}
            <time>{q.date}</time>
            {q.n ? ' · 第 ' + q.n + ' 期' : ''}
          </small>
        </div>
        <strong>{show(q.amount)}</strong>
        <ChevronRight size={16} />
      </button>
    ))
  }
  function overview() {
    const visible = optionsFor(b, '支出')
    const keys = b.home.quick.filter((k) => k === '转账' || visible.some((c) => c.id === k))
    const cards = {
      快捷记账: (
        <section className="quick" style={{ '--columns': [1, 2, 3, 4, 5, 3, 4, 4, 3][keys.length] }}>
          {keys.map((key) => (
            <button
              key={key}
              onClick={() => open('t', key === '转账' ? { type: '转账' } : { x: { cat: key } })}
            >
              <Category b={b} name={key} />
              <span>{nameOf(b, '支出', key)}</span>
            </button>
          ))}
          <button className="openTemplates" onClick={() => open('templates')}>
            <span className="symbol">
              <Bookmark size={19} />
            </span>
            <span>模板</span>
          </button>
        </section>
      ),
      发薪前预测: <Forecast {...shared} />,
      本期预算: <BudgetCard {...shared} compact />,
      近期账单: s.pending.length > 0 && (
        <section className="soon">
          <div className="head">
            <h2>近期账单</h2>
            <button className="link" onClick={() => go(6)}>
              全部待付
              <ChevronRight size={16} />
            </button>
          </div>
          {dueList(s.pending.slice(0, 3))}
        </section>
      ),
      近期明细: (
        <section className="recent">
          <div className="head">
            <h2>近期明细</h2>
            <button className="quiet" onClick={() => go(1)}>
              全部明细 <ChevronRight size={16} />
            </button>
          </div>
          {rows(monthList.slice(0, 5))}
        </section>
      ),
      收支趋势: <Chart end={end} list={list} hide={hide} />,
      分类统计: (
        <Ring b={b} month={month} list={monthList} show={show} more={(type) => open('stats', { type })} />
      ),
    }
    return (
      <div className="overview customHome">
        <section className="hero">
          <div className="asset">
            当前总资产 (元){' '}
            <button aria-label={hide ? '显示金额' : '隐藏金额'} onClick={() => V(!hide)}>
              {hide ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          <button
            className={'total' + (!hide && fmt(s.total).length >= 12 ? ' longTotal' : '')}
            onClick={() => go(2, {}, true)}
          >
            {hide ? '••••••' : fmt(s.total)}
          </button>
          <div
            className={
              'metrics' +
              ([income, expense, income - expense].some((n) => show(n).length >= 12) ? ' longAmounts' : '')
            }
          >
            {[
              [ArrowDownLeft, '收入', income],
              [ArrowUpRight, '支出', expense],
              [Scale, '结余', income - expense],
            ].map(([I, name, n], i) => (
              <button key={i} onClick={() => go(1, { type: i === 2 ? '' : name })}>
                <span>
                  <i>
                    <I size={14} />
                  </i>
                  {month === current() ? '本月' : +month.slice(5) + '月'}
                  {name}
                </span>
                <b>{show(n)}</b>
              </button>
            ))}
          </div>
        </section>
        {rev === 0 && (
          <section className="first">
            <h2>开始记账</h2>
            <p>直接点下方「＋」记第一笔，或先填各账户余额。</p>
            <div className="actions">
              <button className="primary" onClick={start}>
                设置初始余额
              </button>
              <button className="soft" onClick={() => upload.current.click()}>
                导入账本
              </button>
            </div>
          </section>
        )}
        {b.home.order
          .filter((item) => !b.home.hidden.includes(item))
          .map((item) => (
            <React.Fragment key={item}>{cards[item]}</React.Fragment>
          ))}
        <button className="link homeEdit" onClick={() => open('layout')}>
          <PanelsTopLeft size={16} />
          自定义首页
        </button>
      </div>
    )
  }
  function budgetView() {
    return (
      <>
        <div className="cards">
          <BudgetCard {...shared} />
          <Forecast {...shared} />
        </div>
        <CategoryBudgets {...shared} />
        <section>
          <div className="head">
            <h2>发薪前待付</h2>
            <button className="link" onClick={() => open('forecast')}>
              查看计算方式
            </button>
          </div>
          <div className="split shortcuts">
            <button className="soft" onClick={() => go(3, {}, true)}>
              <CalendarClock size={17} />
              固定支出
            </button>
            <button className="soft" onClick={() => go(4, {}, true)}>
              <CreditCard size={17} />
              债务还款
            </button>
          </div>
          {s.pending.length ? dueList(s.pending) : <Empty text="发薪前暂无待付款项" />}
        </section>
      </>
    )
  }
  function details() {
    const group = filter.group && members(b, filter.group)
    const selected = b.catalog.filter((c) => !filter.type || filter.type === c.type)
    let fl = (k, v) => {
        Max(100)
        F({ ...filter, [k]: v })
      },
      data = (filter.all || filter.period ? list : monthList).filter(
        (t) =>
          (!filter.period || (t.date >= filter.period.start && t.date <= filter.period.end)) &&
          (!group || group.has(t.cat)) &&
          (!filter.account || [t.account, t.to].includes(filter.account)) &&
          (!filter.type || t.type === filter.type) &&
          (!filter.cat || filter.cat === t.cat || filter.cat === t.type + '|' + t.cat) &&
          (!filter.q ||
            (
              t.date +
              t.note +
              nameOf(b, t.type, t.cat) +
              acc(t.account) +
              fmt(t.amount).replaceAll(',', '')
            ).includes(filter.q)),
      )
    return (
      <section>
        {filter.period && (
          <div className="budgetNote">
            {filter.group ? nameOf(b, '支出', filter.group) + ' · ' : ''}
            {filter.period.start} 至 {filter.period.end} · 支出
          </div>
        )}
        <div className="filters">
          <input
            type="search"
            value={filter.q || ''}
            placeholder="搜索备注、金额或日期"
            onChange={(e) => fl('q', e.target.value)}
          />
          <select
            aria-label="时间范围"
            value={filter.period ? 'period' : filter.all || ''}
            onChange={(e) => F({ ...filter, period: null, group: null, all: e.target.value })}
          >
            {filter.period && <option value="period">预算周期</option>}
            <option value="">{cnMonth(month)}</option>
            <option value="1">全部日期</option>
          </select>
          <select
            aria-label="收支类型"
            value={filter.type || ''}
            onChange={(e) => F({ ...filter, type: e.target.value, cat: '', group: null })}
          >
            <option value="">全部类型</option>
            {[...types, '调整'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select aria-label="分类" value={filter.cat || ''} onChange={(e) => fl('cat', e.target.value)}>
            <option value="">全部分类</option>
            {selected
              .filter((c) => !group || group.has(c.id))
              .map((c) => (
                <option
                  key={c.type + c.id}
                  value={!filter.type && c.id === '其他' ? c.type + '|' + c.id : c.id}
                >
                  {c.name}
                  {!filter.type && c.id === '其他' ? ' · ' + c.type : ''}
                </option>
              ))}
            {(!filter.type || filter.type === '转账') && <option>转账</option>}
            {(!filter.type || filter.type === '调整') && (
              <>
                <option>余额调整</option>
                <option>估值变动</option>
              </>
            )}
          </select>
          <select
            aria-label="筛选账户"
            value={filter.account || ''}
            onChange={(e) => fl('account', e.target.value)}
          >
            <option value="">全部账户</option>
            {b.a.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <button className="link" onClick={() => F({})}>
            重置
          </button>
        </div>
        <div className="summary">
          <span>共 {data.length} 笔</span>
          <span>收入 {show(sum(data.filter((t) => t.type === '收入')))}</span>
          <span>支出 {show(sum(data.filter((t) => t.type === '支出')))}</span>
        </div>
        {data.length > 0 && <small className="gestureHint">左滑管理流水，长按可复制普通收支或转账</small>}
        {rows(data.slice(0, maxRows))}
        {data.length > maxRows && (
          <button className="soft loadRows" onClick={() => Max((n) => n + 100)}>
            加载更多 · 还有 {data.length - maxRows} 笔
          </button>
        )}
      </section>
    )
  }

  const names = { a: '账户', g: '存钱目标', f: '固定支出', d: '债务' }
  function plans() {
    let k = ['', '', '', 'f', 'd', 'g'][page],
      title = names[k]
    const [summary, amount, note] = {
      d: ['剩余待还', sum(b.d, (d) => d.amount - paid(b, d)), '总额含利息。灵活还款不预留未来金额。'],
      g: ['已预留', s.saved, '存入目标后，可用预算会减少，账户总余额保持不变。'],
      f: ['每月合计', sum(b.f), '确认支付后才会记入实际支出。'],
    }[k]
    return (
      <>
        <section>
          <div className="head">
            <h2>{title}管理</h2>
            {add(k, '新增' + title)}
          </div>
          <div className="planPair">
            <span>{summary}</span>
            <b>{show(amount)}</b>
          </div>
          <small className="planNote">{note}</small>
        </section>
        <div className="cards">
          {b[k].map((x) => {
            let due = s.due.find((q) => q.x.id === x.id),
              p = k === 'g' ? x.saved : k === 'd' ? paid(b, x) : 0
            return (
              <section key={x.id}>
                <div className="head">
                  <h2>
                    <SymbolBox icon={icons[page]} />
                    {x.name}
                  </h2>
                  <button aria-label="编辑" onClick={() => open(k, { x })}>
                    <Pencil size={18} />
                  </button>
                </div>
                <small>{k === 'd' ? '剩余待还' : k === 'g' ? '还需存入' : '每月支出'}</small>
                <strong className={show(x.amount - p).length > 10 ? 'big wideValue' : 'big'}>
                  {show(x.amount - p)}
                </strong>
                {(k === 'g' || k === 'd') && (
                  <PlanProgress debt={k === 'd'} value={p} total={x.amount} show={show} />
                )}

                {k === 'g' && (
                  <>
                    <div className="planPair">
                      <span>目标日期</span>
                      <time>{x.end}</time>
                    </div>
                    {p === x.amount || today >= x.end ? (
                      <small className={p === x.amount ? 'green' : 'red'}>
                        {p === x.amount ? '已达成' : '已到期'}
                      </small>
                    ) : (
                      <div className="planPair">
                        <span>每天需存</span>
                        <b>{show(Math.ceil((x.amount - p) / diff(x.end, today)))}</b>
                      </div>
                    )}
                    <button className="soft" onClick={() => open('deposit', { x })}>
                      存入或取出
                    </button>
                  </>
                )}
                {due && (
                  <div className={due.date < today ? 'planPair red' : 'planPair'}>
                    <span>{due.date < today ? '已逾期' : '下次应付'}</span>
                    <time>{due.date}</time>
                  </div>
                )}
                {k === 'f' && due && (
                  <button className="soft" onClick={() => pay(due)}>
                    确认支付
                  </button>
                )}
                {k === 'd' && (
                  <>
                    {due && (
                      <div className="planPair">
                        <span>应付金额</span>
                        <b>{show(due.amount)}</b>
                      </div>
                    )}
                    <div className="planPair">
                      <span>还款方式</span>
                      <span>{x.mode || '固定月供'}</span>
                    </div>
                    {x.credit && (
                      <div className="planPair">
                        <span>关联账户</span>
                        <span>{acc(x.credit)}</span>
                      </div>
                    )}
                    {p < x.amount ? (
                      <button
                        className="soft"
                        onClick={() => pay(due || { debt: true, term: 'flex', x, amount: x.amount - p })}
                      >
                        记录还款
                      </button>
                    ) : (
                      <p className="green">已全部还清</p>
                    )}
                    <button className="link schedule" onClick={() => open('instalments', { x })}>
                      还款计划
                    </button>
                  </>
                )}
              </section>
            )
          })}
        </div>
        {!b[k].length && (
          <section>
            <Empty text={'还没有' + title + '，点击上方按钮新增'} />
          </section>
        )}
        {(k === 'd' || k === 'f') && (
          <section>
            <h2>支付记录</h2>
            {rows(
              list.filter((t) => (k === 'd' ? t.debt : t.fixed)),
              k === 'd' ? '记录还款后，可在这里查看还款流水' : '确认支付后，可在这里查看支付流水',
            )}
          </section>
        )}
      </>
    )
  }
  async function exportBook() {
    try {
      await download(b, '有余记账-' + today + '-v' + rev + '.json')
    } catch (e) {
      if (e.name !== 'AbortError') toast('导出失败，请检查文件权限和存储空间')
    }
  }
  async function restore(src) {
    try {
      if (src.size > 3600000) throw Error()
      const data = upgrade(typeof src === 'string' ? await api(null, src) : JSON.parse(await src.text()))
      open('restore', { data })
    } catch (e) {
      toast(
        e.message && !['SyntaxError', 'TypeError'].includes(e.name)
          ? e.message
          : '未能读取备份，请选择完整的有余记账 JSON 文件。',
      )
    }
  }
  function shortcuts() {
    return [
      ['templates', Bookmark, '记账模板'],
      ['catalog', Tags, '分类管理'],
      ['layout', PanelsTopLeft, '自定义首页'],
      ['bin', History, '回收站'],
    ].map(([key, I, title]) => (
      <button key={key} onClick={() => open(key)}>
        <I size={20} />
        {title}
      </button>
    ))
  }
  function settings() {
    return (
      <>
        {appearance}
        <section className="menulist">{shortcuts()}</section>
        <section>
          <button className="row" onClick={() => open('prefs')}>
            <SlidersHorizontal size={18} />
            <div className="grow">
              <b>记账偏好</b>
              <small>默认账户、选项顺序与严格模式</small>
            </div>
            <ChevronRight size={17} />
          </button>
        </section>
        <section>
          <div className="head">
            <h2>本机账本</h2>
            <button className="soft" onClick={() => open('settings')}>
              <SlidersHorizontal size={17} />
              预算设置
            </button>
          </div>
          <p>人民币 · 北京时间 · 每月 {b.pay} 日发薪</p>
          <p>共 {b.t.length} 笔流水，仅保存在这台设备。卸载或清除数据前请导出备份。</p>
        </section>
        <section>
          <h2>导出与换机</h2>
          <p>保存完整账本到「文件」，可在另一台手机或网页版恢复。JSON 文件含明文财务信息，请妥善保管。</p>
          <div className="actions">
            <button className="soft" onClick={exportBook}>
              <Download size={18} />
              导出备份
            </button>
            <button className="soft" onClick={() => upload.current.click()}>
              <Upload size={18} />
              从文件恢复
            </button>
          </div>
        </section>
        <Install />
        <section>
          <div className="head">
            <h2>本机历史版本</h2>
            <button disabled={busy} className="soft" onClick={() => save(b, { op: 'backup' })}>
              <Clock3 size={18} />
              立即备份
            </button>
          </div>
          <p>
            本机保留最近 7 份修改前版本、10 份手动备份、3 份恢复前备份及 1
            份旧版升级前备份。恢复会覆盖当前账本。
          </p>
          {history.map((x) => (
            <button className="row" key={x.id} onClick={() => restore(x.id)}>
              <SymbolBox icon={Clock3} />
              <div className="grow">
                <b>{x.label}</b>
                <small>{new Date(x.created).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}</small>
              </div>
              <span className="link">恢复</span>
            </button>
          ))}
        </section>
      </>
    )
  }
  function stats(kind) {
    let data = categories(monthList, kind, b)
    return (
      <>
        <Seg value={kind} on={(type) => open('stats', { type })} options={['支出', '收入']} />
        <p>
          {cnMonth(month)} · 总{kind} {show(sum(data))}
        </p>
        {data.length ? (
          data.map((x) => (
            <button className="row" key={x.name} onClick={() => go(1, { type: kind, cat: x.id })}>
              <Category b={b} type={kind} name={x.id} />
              <div className="grow">
                {x.name}
                <Progress v={(100 * x.amount) / sum(data)} color={x.color} />
              </div>
              {show(x.amount)}
              <ChevronRight size={16} />
            </button>
          ))
        ) : (
          <Empty />
        )}
      </>
    )
  }
  const k = modal?.k,
    x = modal?.x
  function remove() {
    const key = k === 'audit' || k === 'txTools' ? 't' : k
    try {
      const data = recycle(b, key, x, today)
      validate(data)
      open('delete', { data })
    } catch (e) {
      Err(e.message)
    }
  }
  function simple() {
    const old = !!x?.id
    function submit(e) {
      e.preventDefault()
      const f = new FormData(e.currentTarget)
      const amount = cents(f.get('amount'))
      if (k === 'deposit') {
        const add = f.get('action') === '存入',
          saved = x.saved + (add ? amount : -amount)
        if (saved < 0 || saved > x.amount) return Err('请检查金额，存款应介于零和目标金额之间')
        if (add && amount > s.available) return Err('扣除到期账单后可用余额不足')
        return save({ ...b, g: b.g.map((g) => (g.id === x.id ? { ...g, saved } : g)) })
      }
      const row = { id: x?.id || id(), name: f.get('name').trim(), amount }
      if (k === 'f') Object.assign(row, { cat: f.get('cat'), start: f.get('start'), payer: f.get('payer') })
      if (k === 'g') {
        row.saved = cents(f.get('saved'))
        row.end = f.get('end')
        if (row.saved - (x?.saved || 0) > Math.max(0, s.available)) return Err('已存金额超出可用余额')
      }
      save({ ...b, [k]: old ? b[k].map((y) => (y.id === x.id ? row : y)) : [row, ...b[k]] })
    }
    return (
      <form onSubmit={submit}>
        {k === 'deposit' ? (
          <>
            <Picker title="操作" name="action" options={['存入', '取出']} />
            <Money />
            <small>调整已预留存款，不生成收支流水。</small>
          </>
        ) : (
          <>
            <Field title="名称" name="name" defaultValue={x?.name} />
            {k === 'f' && (
              <Picker
                title="分类"
                name="cat"
                options={optionsFor(b, '支出', x?.cat)}
                defaultValue={x?.cat || '房租'}
              />
            )}
            <Money title={k === 'f' ? '每月金额' : '目标金额'} initial={x?.amount} />
            {k === 'f' ? (
              <>
                <Field
                  title="首次应付日期"
                  type="date"
                  name="start"
                  defaultValue={x?.start || today}
                  readOnly={old && b.t.some((t) => t.fixed === x.id)}
                />
                <Picker
                  title="常用付款账户"
                  name="payer"
                  defaultValue={x?.payer || ''}
                  options={[{ id: '', name: '跟随记账偏好' }, ...b.a]}
                />
                <small>按首次日期每月重复，短月取月末。每期单独核销。</small>
              </>
            ) : (
              <>
                <Money title="已存金额" name="saved" initial={x?.saved || 0} zero />
                <Field title="目标日期" name="end" type="date" defaultValue={x?.end || monthly(today, 3)} />
              </>
            )}
          </>
        )}
        <Actions busy={busy} remove={old && k !== 'deposit' && remove} />
      </form>
    )
  }
  function warning() {
    const { data, shortage, duplicate, row, again } = guard
    const first = shortage[0],
      blocked = first && b.prefs.strict
    function fund(transfer) {
      const id = first.a.id
      const { id: txId, ...draft } = row
      if (x?.id) draft.id = txId
      open('t', {
        resume: { ...modal, x: draft, term: draft.parts?.[0]?.id },
        x: {
          date: row.date,
          amount: -first.after,
          ...(transfer
            ? { type: '转账', account: b.a.find((a) => a.id !== id).id, to: id }
            : { type: '收入', cat: '其他', account: id }),
        },
      })
    }
    return (
      <div className="guard">
        {duplicate && <p>同一天已有相同账户和金额的转账。请核实是否为另一笔独立交易。</p>}
        {shortage.map(({ a, date, before, after }) => (
          <div key={a.id} className="summaryBox">
            <b>
              {a.name} · {date}
            </b>
            <div className="line">
              <span>操作前余额</span>
              <b>{show(before)}</b>
            </div>
            <div className="line">
              <span>本次减少</span>
              <b>{show(before - after)}</b>
            </div>
            <div className="line">
              <span>资金缺口</span>
              <b className="red">{show(-after)}</b>
            </div>
          </div>
        ))}
        {blocked && <small className="red">严格模式已开启，请先补足余额或更改账户。</small>}
        <button
          className="primary"
          onClick={() => {
            if (duplicate && !first) open()
            else {
              G(null)
              Err('')
            }
          }}
        >
          {duplicate ? '取消' : first && row ? '更换付款账户' : '返回修改'}
        </button>
        {first && row && k !== 'bin' && !modal.resume && row.account === first.a.id && (
          <div className="actions">
            <button className="soft" onClick={() => fund(false)}>
              补记收入
            </button>
            {b.a.length > 1 && (
              <button className="soft" onClick={() => fund(true)}>
                补记转入
              </button>
            )}
          </div>
        )}
        {!blocked && (
          <button
            className="link"
            disabled={busy}
            onClick={() => save(data, { approved: true, row, again })}
          >
            {duplicate ? '确认另记一笔' : '仍然记录本次变动'}
          </button>
        )}
      </div>
    )
  }
  const titles = {
    template: x?.id ? '编辑模板' : '新增模板',
    templates: '记账模板',
    layout: '自定义首页',
    catalog: '分类管理',
    editCat: x ? '编辑分类' : '新增分类',
    cap: '分类预算',
    bin: '回收站',
    txTools: '流水操作',
    prefs: '记账偏好',
    audit: '余额变动记录',
    account: '账户详情',
    reconcile: '核对余额',
    instalments: '还款计划',
    menu: '更多功能',
    settings: '预算设置',
    deposit: '调整目标存款',
    start: '设置初始余额',
    restore: '恢复备份',
    delete: '删除确认',
    forecast: '发薪前预测',
    stats: '分类统计',
    alerts: '提醒中心',
    month: '选择月份',
    t: x?.id ? '编辑流水' : x?.debt ? '记录还款' : x?.fixed ? '支付固定账单' : '记一笔',
  }
  function content() {
    const props = { ...shared, ...modal, remove }
    if (
      hide &&
      !hiddenDetails &&
      ['t', 'a', 'f', 'd', 'settings', 'g', 'reconcile', 'template', 'cap'].includes(k)
    )
      return (
        <>
          <p>隐私模式已开启。编辑时需要显示这张表单中的金额，其他页面仍会隐藏。</p>
          <button className="primary" onClick={() => reveal(true)}>
            显示表单并继续
          </button>
        </>
      )
    if (k === 'txTools')
      return (
        <div className="menulist">
          <button onClick={() => open(x.reason ? 'audit' : 't', { x })}>查看与编辑</button>
          {!x.reason && !x.debt && !x.fixed && <button onClick={() => copyRow(x)}>复制一笔</button>}
          <button className="red" onClick={remove}>
            删除流水
          </button>
        </div>
      )
    if (k === 'layout') return <LayoutEditor {...props} />
    if (k === 'catalog') return <CatalogEditor {...props} />
    if (k === 'editCat') return <EditCategory {...props} />
    if (k === 'templates') return <Templates {...props} />
    if (k === 'template') return <TemplateEditor {...props} />
    if (k === 'cap') return <BudgetSettings {...props} />
    if (k === 'bin') return <Bin {...props} undo={undo} />
    if (k === 'a') return <AccountEdit {...props} />
    if (k === 'account') return <AccountView {...props} />
    if (k === 'prefs') return <Preferences {...props} />
    if (k === 'reconcile') return <Reconcile {...props} />
    if (k === 'settings') return <BudgetSettings {...props} />
    if (k === 'd') return <DebtEditor {...props} />
    if (k === 'instalments') return <DebtPlan {...props} pay={pay} />
    if (k === 't') return <Entry {...props} Category={Category} />
    if (k === 'audit') {
      const { before, after, reason, ...prior } = x
      return (
        <>
          <p>
            {acc(x.account)} · {x.date} · {reason}
          </p>
          <div className="line">
            <span>调整前</span>
            <b>{show(before)}</b>
          </div>
          <div className="line">
            <span>调整后</span>
            <b>{show(after)}</b>
          </div>
          <div className="line">
            <span>差额</span>
            <b>{show(after - before)}</b>
          </div>
          <p>
            {x.note} · {x.type === '调整' ? '不计入收支' : x.type}
          </p>
          <button
            className="primary"
            onClick={() =>
              open('t', { x: { ...prior, type: after > before ? '收入' : '支出', cat: '其他' } })
            }
          >
            替换为实际流水
          </button>
          <button className="link red" onClick={remove}>
            撤销这笔变动
          </button>
        </>
      )
    }
    if (k === 'menu')
      return (
        <div className="menulist">
          {[2, 3, 4, 7].map((i) => nav(i))}
          {shortcuts()}
          <button onClick={() => open('prefs')}>
            <SlidersHorizontal size={20} />
            记账偏好
          </button>
          <button onClick={() => open('stats', { type: '支出' })}>
            <ChartNoAxesCombined size={20} />
            分类统计
          </button>
        </div>
      )
    if (k === 'stats') return stats(modal.type)
    if (k === 'alerts') return reminders()
    if (k === 'month')
      return (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const m = e.target.elements.m.value
            if (m < '1900-01' || m > current()) return Err('请在 1900 年 1 月和本月之间选择')
            M(m)
            F({ ...filter, all: '' })
            open()
          }}
        >
          <input
            aria-label="账单月份"
            name="m"
            type="month"
            pattern="[0-9]{4}-(0[1-9]|1[0-2])"
            placeholder="年-月，如 2026-06"
            defaultValue={month}
            min="1900-01"
            max={current()}
            required
          />
          <div className="actions">
            <button
              type="button"
              className="soft"
              onClick={() => {
                M(current())
                F({ ...filter, all: '' })
                open()
              }}
            >
              回到本月
            </button>
            <button className="primary">确定</button>
          </div>
        </form>
      )
    if (k === 'forecast')
      return (
        <>
          <p>
            此处只计算可用账户，关联信用欠款按到期计划预留。下个发薪日 {s.next}
            ，预计保留金额不含当天工资。计算范围从今天到发薪前一天。
          </p>
          {[
            ['计入预算的资金', s.liquid],
            ['扣除存钱目标已存金额', -s.saved],
            ['扣除尚未支付的固定支出及还款', -s.fixed],
            ['扣除预计日常开销', -s.living],
            ['预计可保留', s.left],
            ['发薪前日均可用', Math.max(s.per, 0)],
            ['今日建议可花', dailyAllowance(b, today, s)],
          ].map(([n, v]) => (
            <div key={n} className="line">
              <span>{n}</span>
              <b>{show(v)}</b>
            </div>
          ))}
          <p>
            日常开销按{b.daily ? '自定金额' : '近 30 天日均支出（不含关联账单及还款）'} {show(s.avg)}{' '}
            估算，今天已花的部分不重复预留。今日建议可花按日初额度扣去今日已花金额，取预算和现金两者中较低的上限。
          </p>
          <button className="primary" onClick={() => open('settings')}>
            调整预算
          </button>
        </>
      )
    if (['start', 'restore', 'delete'].includes(k))
      return (
        <>
          {k === 'restore' ? (
            <RestorePreview {...shared} data={modal.data} />
          ) : (
            <p>
              {
                {
                  start: '请填写各账户的当前余额，留空按 0 元计算。之后可在账户资产中修改。',
                  delete:
                    '移至回收站后可在 30 天内恢复。删除计划会保留已支付的流水，删除流水会重新计算余额和关联计划。',
                }[k]
              }
            </p>
          )}
          {k === 'start' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                let data = blank()
                data.pay = Number(e.target.elements.pay.value)
                data.a.forEach((a) => (a.amount = Math.round(Number(e.target.elements[a.id].value) * 100)))
                M(current())
                F({})
                save(data)
              }}
            >
              {blank().a.map((a) => (
                <label key={a.id}>
                  {a.name} (元)
                  <input name={a.id} type="number" inputMode="decimal" step=".01" placeholder="0.00" />
                </label>
              ))}
              <label>
                每月发薪日
                <input
                  required
                  name="pay"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="31"
                  defaultValue="10"
                />
              </label>
              <div className="actions">
                <KeyboardDismiss />
                <button className="primary" disabled={busy}>
                  开始记账
                </button>
              </div>
            </form>
          ) : (
            <div className="actions">
              <button className="soft" onClick={() => open()}>
                取消
              </button>
              <button
                disabled={busy}
                className="primary"
                onClick={() => save(modal.data, { op: k === 'restore' ? 'restore' : 'save' })}
              >
                {k === 'restore' ? '确认恢复' : '确认删除'}
              </button>
            </div>
          )}
        </>
      )
    return simple()
  }
  return (
    <>
      <aside>
        <div className="logo">
          <img src="/logo.svg" />
          有余记账
        </div>
        <nav>
          {[0, 1, 2].map(nav)}
          <hr />
          {[3, 4, 5, 6].map(nav)}
        </nav>
        <div className="bottom">{nav(7)}</div>
      </aside>
      <input
        type="file"
        hidden
        ref={upload}
        accept=".json,application/json,text/plain"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) restore(f)
        }}
      />
      <main>
        <header>
          {trail.length > 0 && (
            <button className="back" aria-label="返回" onClick={back}>
              <ArrowLeft size={20} />
            </button>
          )}
          <h1>{page === 0 ? '有余记账' : pages[page]}</h1>
          <span className="device-mark">本机</span>
          <div className="tools">
            {page <= 1 && !filter.period && (
              <button className="month" onClick={() => open('month')}>
                <CalendarDays size={18} />
                {cnMonth(month)}
                <ChevronDown size={16} />
              </button>
            )}
            <button className="bell" aria-label="提醒中心" onClick={() => open('alerts')}>
              <Bell size={21} />
              {alerts.length > 0 && <i />}
            </button>
            <button className="mobile more" aria-label="更多" onClick={() => open('menu')}>
              <Menu size={22} />
              <span className="sr">更多</span>
            </button>
            <button className="primary desktop" onClick={newT}>
              <Plus size={21} />
              记一笔
            </button>
          </div>
        </header>
        {offline && <p className="red">无法读取本机存储，请检查剩余空间并重新打开。</p>}
        {!modal && error && <p className="red">{error}</p>}
        {page === 0 && <Install compact />}
        {page === 0 ? (
          overview()
        ) : page === 1 ? (
          details()
        ) : page === 2 ? (
          <Accounts {...shared} />
        ) : page <= 5 ? (
          plans()
        ) : page === 6 ? (
          budgetView()
        ) : (
          settings()
        )}
      </main>
      <footer>
        {[0, 1, -1, 6, 5].map((i, index) => {
          const Icon = icons[i]
          return i < 0 ? (
            <button key={i} className="fab" aria-label="记一笔" onClick={newT}>
              <Plus size={28} />
            </button>
          ) : (
            <button
              key={i}
              className={page === i ? 'active' : ''}
              aria-current={page === i ? 'page' : undefined}
              onClick={() => go(i)}
            >
              <Icon size={21} />
              {['首页', '明细', '', '预算', '目标'][index]}
            </button>
          )
        })}
      </footer>
      {modal && (
        <Dialog
          title={
            guard
              ? guard.duplicate
                ? '检测到相同转账'
                : '账户余额不足'
              : titles[k] || (x ? '编辑' : '新增') + names[k]
          }
          key={k + (modal.resume ? 'fund' : '') + (modal.repeat || '')}
          close={() => back()}
        >
          <div
            hidden={!!guard}
            className="dialogContent"
            onChange={() => {
              if (error) Err('')
            }}
          >
            {modal.repeat && msg && (
              <div role="status" className="repeatNotice">
                {msg} · 已保留日期和账户
              </div>
            )}
            {content()}
          </div>
          {guard && warning()}
          {error && (
            <div role="alert" className="red">
              {error}
            </div>
          )}
        </Dialog>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
          {undoId && !modal && (
            <button type="button" onClick={() => undo(undoId)}>
              撤销
            </button>
          )}
        </div>
      )}
    </>
  )
}
createRoot(document.querySelector('#root')).render(<App />)
