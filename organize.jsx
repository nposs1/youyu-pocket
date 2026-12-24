import React, { useRef, useState } from 'react'
import {
  GripVertical,
  ChevronUp,
  ChevronDown,
  Plus,
  Check,
  Pencil,
  EyeOff,
  RotateCcw,
  Rows3,
  LayoutGrid,
} from 'lucide-react'
import { id, cats, incomes } from './common.js'
import { baseQuick, widgets, swatches, glyphs, options, kinds, mergeCategory } from './catalog.js'
import { Actions, ChipGroup, Field, Picker, Toggle } from './controls.jsx'

function Order({ list, name, render, onChange }) {
  const timer = useRef(null),
    drag = useRef(null)
  const [active, A] = useState(null)
  function move(i, j) {
    if (j === i || j < 0 || j >= list.length) return
    const rows = list.slice()
    rows.splice(j, 0, ...rows.splice(i, 1))
    onChange(rows)
  }
  function reset() {
    clearTimeout(timer.current)
    drag.current = null
    A(null)
  }
  return (
    <div
      className="organizer"
      onLostPointerCapture={reset}
      onPointerUp={reset}
      onPointerCancel={reset}
      onPointerMove={(e) => {
        if (!drag.current) return
        const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-place]')
        if (over && e.currentTarget.contains(over)) {
          const from = list.findIndex((x) => (x.id || x) === drag.current)
          if (from >= 0) move(from, Number(over.dataset.place))
        }
      }}
    >
      {list.map((item, i) => (
        <div
          key={item.id || item}
          data-place={i}
          className={'orderRow ' + (active === (item.id || item) ? 'dragging' : '')}
        >
          <button
            type="button"
            className="grip"
            aria-label={'拖动' + name(item)}
            onPointerDown={(e) => {
              reset()
              e.currentTarget.closest('.organizer').setPointerCapture?.(e.pointerId)
              timer.current = setTimeout(() => {
                drag.current = item.id || item
                A(drag.current)
              }, 220)
            }}
          >
            <GripVertical size={18} />
          </button>
          {render(item)}
          <button
            type="button"
            aria-label={'上移' + name(item)}
            disabled={i === 0}
            onClick={() => move(i, i - 1)}
          >
            <ChevronUp size={18} />
          </button>
          <button
            type="button"
            aria-label={'下移' + name(item)}
            disabled={i === list.length - 1}
            onClick={() => move(i, i + 1)}
          >
            <ChevronDown size={18} />
          </button>
        </div>
      ))}
    </div>
  )
}
export function LayoutEditor({ b, save, busy, fail }) {
  const [home, H] = useState(b.home)
  const { order, hidden, quick } = home
  const edit = (x) => H({ ...home, ...x })
  const toggle = (l, k) => (l.includes(k) ? l.filter((y) => y !== k) : [...l, k])
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save({ ...b, home })
      }}
    >
      <div className="split">
        <button
          type="button"
          className="soft"
          onClick={() => edit({ hidden: ['近期账单', '收支趋势', '分类统计'] })}
        >
          <Rows3 size={16} />
          简洁模式
        </button>
        <button type="button" className="soft" onClick={() => edit({ hidden: [] })}>
          <LayoutGrid size={16} />
          完整模式
        </button>
      </div>
      <small>总资产固定在顶部。勾选要显示的模块，长按手柄拖动，或点箭头排序。</small>
      <Order
        list={order}
        name={(v) => v}
        render={(v) => (
          <Toggle
            checked={!hidden.includes(v)}
            title={v}
            onChange={() => edit({ hidden: toggle(hidden, v) })}
          />
        )}
        onChange={(order) => edit({ order })}
      />
      <b>快捷记账 · 已选 {quick.length}/8</b>
      <small>按勾选顺序排列。再次点选可移除。</small>
      <div className="tags">
        {[...options(b, '支出'), { id: '转账', name: '转账' }].map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={quick.includes(c.id)}
            onClick={() => {
              const q = toggle(quick, c.id)
              if (q.length > 8) return fail('最多选择 8 项快捷记账')
              fail('')
              edit({ quick: q })
            }}
          >
            {quick.includes(c.id) && quick.indexOf(c.id) + 1 + ' · '}
            {c.name}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="link"
        onClick={() =>
          H({
            order: widgets,
            hidden: [],
            quick: baseQuick.filter((k) => k === '转账' || options(b, '支出').some((c) => c.id === k)),
          })
        }
      >
        <RotateCcw size={16} />
        恢复默认布局
      </button>
      <Actions busy={busy} />
    </form>
  )
}
export function CatalogEditor({ b, open, save, busy, Category, type: initial }) {
  const [type, K] = useState(initial || '支出')
  const [list, L] = useState(b.catalog)
  const rows = list.filter((c) => c.type === type)
  const [parent, P] = useState('')
  const siblings = rows.filter((c) => (c.parent || '') === parent)
  const reorder = (order) => {
    let i = 0
    L(list.map((c) => (siblings.includes(c) ? order[i++] : c)))
  }
  const dirty = list !== b.catalog
  function edit(x) {
    open('editCat', { x, type, parent })
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save({ ...b, catalog: list })
      }}
    >
      <ChipGroup
        options={kinds}
        value={type}
        onChange={(type) => {
          K(type)
          P('')
        }}
      />
      <Picker
        title="管理层级"
        options={[
          { id: '', name: '一级分类' },
          ...rows.filter((x) => !x.parent).map((x) => ({ ...x, name: x.name + ' · 子分类' })),
        ]}
        value={parent}
        onChange={(e) => P(e.target.value)}
      />
      <button type="button" disabled={dirty} className="soft" onClick={() => edit()}>
        <Plus size={16} />
        {parent ? '新增子分类' : '新增分类'}
      </button>
      <small>
        {dirty ? '请保存当前排序，再编辑分类。' : '点分类可改名、换图标、隐藏或合并。长按手柄拖动排序。'}
      </small>
      <Order
        list={siblings}
        name={(c) => c.name}
        render={(c) => (
          <button disabled={dirty} type="button" className="grow editCat" onClick={() => edit(c)}>
            <Category b={b} type={type} name={c.id} />
            <span>{c.name}</span>
            {c.hidden ? <EyeOff size={15} /> : <Pencil size={14} />}
          </button>
        )}
        onChange={reorder}
      />
      <Actions title="保存排序" busy={busy} />
    </form>
  )
}
export function EditCategory({ b, x, type, parent, save, busy, fail, Category }) {
  const [icon, I] = useState(x?.icon || '其他'),
    [color, C] = useState(x?.color || swatches[0])
  const [target, T] = useState('')
  const base = (type === '支出' ? cats : incomes).includes(x?.id)
  function merge() {
    try {
      save(mergeCategory(b, type, x.id, target))
    } catch (err) {
      fail(err.message)
    }
  }
  function submit(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const row = {
      id: x?.id || id(),
      name: f.get('name').trim(),
      color,
      icon,
      type,
      parent: f.get('parent') || '',
      hidden: f.has('hidden'),
    }
    const catalog = x ? b.catalog.map((c) => (c === x ? row : c)) : [...b.catalog, row]
    const valid = options({ ...b, catalog }, '支出')
    const quick = b.home.quick.filter((i) => i === '转账' || valid.some((c) => c.id === i))
    save({ ...b, catalog, home: { ...b.home, quick } })
  }
  return (
    <form onSubmit={submit}>
      <Field
        title="分类名称"
        name="name"
        maxLength={16}
        defaultValue={x?.name}
        placeholder="例如 工作午餐"
      />
      {!base && (
        <Picker
          title="上级分类"
          name="parent"
          options={[
            { id: '', name: '作为一级分类' },
            ...options(b, type).filter((c) => !c.parent && x?.id !== c.id),
          ]}
          defaultValue={parent}
        />
      )}
      <b>分类图标</b>
      <div className="icons">
        {glyphs.map((iconName) => (
          <button
            type="button"
            aria-label={iconName}
            title={iconName}
            aria-pressed={icon === iconName}
            key={iconName}
            onClick={() => I(iconName)}
          >
            <Category glyph={iconName} color={color} />
          </button>
        ))}
      </div>
      <div className="colors">
        {swatches.map((sw, i) => (
          <button
            aria-label={'颜色' + (i + 1)}
            type="button"
            key={sw}
            aria-pressed={sw === color}
            onClick={() => C(sw)}
          >
            <span style={{ background: sw }}>{sw === color && <Check size={16} />}</span>
          </button>
        ))}
      </div>
      {x && <Toggle name="hidden" title="隐藏分类，保留历史流水" defaultChecked={x.hidden} />}
      {x && x.id !== '还款' && (
        <details>
          <summary>合并至其他分类</summary>
          <Picker
            title="合并目标"
            options={[
              { id: '', name: '选择分类' },
              ...options(b, type).filter((c) => c.id !== x.id && c.parent !== x.id),
            ]}
            value={target}
            onChange={(e) => T(e.target.value)}
          />
          <small>将更新历史流水、固定支出、模板及回收站。系统分类合并后隐藏。合并前可导出备份。</small>
          <button type="button" className="soft red" onClick={merge} disabled={!target || busy}>
            确认合并分类
          </button>
        </details>
      )}
      <Actions busy={busy} />
    </form>
  )
}
