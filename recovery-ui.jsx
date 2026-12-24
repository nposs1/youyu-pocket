import React from 'react'
import { History, Undo2, TriangleAlert } from 'lucide-react'
import { activeBin, compareBooks } from './recovery.js'
import { nameOf } from './catalog.js'
import { diff } from './common.js'

export function RestorePreview({ b, data, show }) {
  const { from, to, older, missing } = compareBooks(b, data)
  return (
    <>
      <div className="compare">
        <small>核对项目</small>
        <b>当前账本</b>
        <b>备份文件</b>
        {Object.entries({
          last: '最新交易',
          count: '流水笔数',
          accounts: '账户数量',
          total: '总余额',
          debt: '剩余债务',
          saved: '已存目标',
        }).map(([k, label]) => {
          const text = (v) =>
            ['total', 'debt', 'saved'].includes(k) ? show(v) : k === 'last' ? v || '暂无' : v
          return (
            <React.Fragment key={k}>
              <small>{label}</small>
              <span>{text(from[k])}</span>
              <b className={to[k] === from[k] ? '' : 'blue'}>{text(to[k])}</b>
            </React.Fragment>
          )
        })}
      </div>
      {(older || missing > 0) && (
        <p role="alert" className="caution">
          <TriangleAlert size={16} /> {older ? '备份的最新交易日期更早。' : ''}当前有 {missing}{' '}
          笔流水编号不在备份中。恢复前建议先导出当前账本。
        </p>
      )}
      <small>确认后将整体替换账本及回收站，系统会保存恢复前的本机快照。请核对金额和日期。</small>
    </>
  )
}
export function Bin({ b, today, show, undo, busy }) {
  const rows = activeBin(b, today)
  const labels = { a: '账户', f: '固定账单', d: '债务', g: '目标', t: '流水' }
  return (
    <>
      <p>
        删除后可在 30
        天内恢复。付款记录有变动时，会先检查关联关系，避免重复扣款。过期项目在下次写入时从当前账本移除。
      </p>
      {rows.map(({ key, record: x, deleted }) => (
        <button type="button" className="row" disabled={busy} key={x.id} onClick={() => undo(x.id)}>
          <History size={19} />
          <div className="grow">
            <b>{x.name || x.note || nameOf(b, x.type, x.cat)}</b>
            <small>
              {labels[key]} · {show(x.amount)} · 剩 {30 - diff(today, deleted)} 天
            </small>
          </div>
          <span className="link">
            <Undo2 size={15} />
            恢复
          </span>
        </button>
      ))}
      {!rows.length && <p className="empty">回收站为空</p>}
    </>
  )
}
