import React from 'react'
import { Trash2 } from 'lucide-react'
import { assets } from './accounts.js'
export const cents = (value) => Math.round(Number(value) * 100)
export function Field({ title, ...props }) {
  return (
    <label>
      {title}
      <input required maxLength={80} {...props} />
    </label>
  )
}
export function Money({ title = '金额', name = 'amount', initial, allowNegative, zero, ...props }) {
  return (
    <Field
      title={title + ' (元)'}
      name={name}
      type="number"
      defaultValue={initial == null ? undefined : initial / 100}
      min={allowNegative ? undefined : zero ? 0 : 0.01}
      max={999999999.99}
      step=".01"
      inputMode="decimal"
      placeholder="0.00"
      enterKeyHint="done"
      {...props}
    />
  )
}
export function Picker({ title, options, ...props }) {
  return (
    <label>
      {title}
      <select {...props}>
        {options.map((y) => (
          <option key={y.id ?? y} value={y.id ?? y}>
            {y.name ?? y}
          </option>
        ))}
      </select>
    </label>
  )
}
export function choices(b, show) {
  return assets({ ...b, prefs: { sort: '自定义' } }).map((a) => ({
    id: a.id,
    name: a.name + '　' + show(a.value),
  }))
}
export function Toggle({ title, ...props }) {
  return (
    <label className="toggle">
      <input type="checkbox" {...props} />
      <span>{title}</span>
    </label>
  )
}
export function Actions({ busy, remove, disabled = false, title = '保存', again = false }) {
  return (
    <div className="actions">
      <button
        type="button"
        className="keyboardDismiss"
        onPointerDown={(e) => e.preventDefault()}
        onClick={(e) => e.currentTarget.closest('dialog').querySelector('input:focus,select:focus')?.blur()}
      >
        收起
      </button>
      {remove && (
        <button type="button" className="red" onClick={remove} aria-label="删除">
          <Trash2 size={17} />
          删除
        </button>
      )}

      <button className="primary" type="submit" disabled={busy || disabled}>
        {busy ? '保存中…' : title}
      </button>
      {again && (
        <button className="soft repeat" type="submit" name="again" value="1" disabled={busy || disabled}>
          再记一笔
        </button>
      )}
    </div>
  )
}
export function ChipGroup({ options, value, onChange }) {
  return (
    <div className="seg">
      {options.map((x) => (
        <button
          type="button"
          key={x}
          aria-pressed={value === x}
          className={value === x ? 'on' : ''}
          onClick={() => onChange(x)}
        >
          {x}
        </button>
      ))}
    </div>
  )
}
