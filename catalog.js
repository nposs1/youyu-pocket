import { cats, incomes } from './common.js'
export const kinds = ['支出', '收入']
export const widgets = [
  '快捷记账',
  '发薪前预测',
  '近期账单',
  '本期预算',
  '近期明细',
  '收支趋势',
  '分类统计',
]
export const baseQuick = ['餐饮', '交通', '购物', '转账']
export const swatches = [
  '#3264ee',
  '#07866e',
  '#d97706',
  '#9153ce',
  '#d34364',
  '#147497',
  '#546889',
  '#be4a25',
]
export const glyphs = [
  '餐饮',
  '出行',
  '购物',
  '居家',
  '娱乐',
  '手机',
  '钱包',
  '还款',
  '健康',
  '学习',
  '储蓄',
  '其他',
  '工资',
  '礼物',
  '工作',
  '投资',
  '旅行',
  '利息',
  '咖啡',
  '宠物',
]
export function initialCategories() {
  return kinds.flatMap((type, i) =>
    (i ? incomes : cats).map((name, j) => ({
      id: name,
      type,
      name,
      icon: glyphs[i ? 12 + j : j],
      color: swatches[(j + i) % swatches.length],
    })),
  )
}
export const features = () => ({
  catalog: initialCategories(),
  templates: [],
  bin: [],
  caps: [],
  cycle: { kind: '自然月' },
  home: { order: [...widgets], hidden: [], quick: [...baseQuick] },
})
export const category = (b, type, key) => b.catalog.find((c) => c.type === type && c.id === key)
export const nameOf = (b, type, key) => category(b, type, key)?.name || key
export function options(b, type, selected = '', showAll = false) {
  const list = b.catalog.filter((c) => c.type === type)
  const rows = list.filter((c) => !c.parent).flatMap((c) => [c, ...list.filter((s) => s.parent === c.id)])
  return rows.filter(
    (c) => showAll || c.id === selected || (!c.hidden && !list.find((p) => p.id === c.parent)?.hidden),
  )
}
export const members = (b, key) =>
  new Set([key, ...b.catalog.filter((c) => c.type === '支出' && c.parent === key).map((c) => c.id)])
export function mergeCategory(b, type, from, to) {
  const source = category(b, type, from),
    target = category(b, type, to)
  if (!source || !target || to === from || target.parent === from || source.id === '还款' || target.hidden)
    throw Error('请选择其他可用分类')
  const children = b.catalog.filter((c) => c.type === type && c.parent === from)
  if (children.length && target.parent) throw Error('含子分类的项目只能合并至其他一级分类')
  if (type === '支出' && b.caps.some((r) => r.cat === from))
    throw Error('请先移除源分类的独立预算，以免合并时丢失设置')
  const replace = (t) => (t.cat === from && t.type === type ? { ...t, cat: to } : t)
  const fixed = (f) => (f.cat === from && type === '支出' ? { ...f, cat: to } : f)
  const system = (type === '支出' ? cats : incomes).includes(from)
  const catalog = b.catalog.flatMap((c) =>
    c.type !== type
      ? [c]
      : c.id === from
        ? system
          ? [{ ...c, hidden: true }]
          : []
        : [{ ...c, ...(c.parent === from ? { parent: to } : {}) }],
  )
  const quick = [...new Set(b.home.quick.map((k) => (k === from && type === '支出' ? to : k)))]
  return {
    ...b,
    catalog,
    home: { ...b.home, quick },
    t: b.t.map(replace),
    f: b.f.map(fixed),
    templates: b.templates.map(replace),
    bin: b.bin.map((item) => ({
      ...item,
      record: item.key === 't' ? replace(item.record) : item.key === 'f' ? fixed(item.record) : item.record,
      links: item.links.map(replace),
    })),
  }
}
export function checkFeatures(b, { check, positive, str, key, date, acc }) {
  const levels = (l) =>
    Array.isArray(l) && l.every((n, i) => Number.isInteger(n) && n > 0 && n <= 100 && (!i || l[i - 1] < n))
  const unique = (l) => Array.isArray(l) && new Set(l).size === l.length
  check(Array.isArray(b.catalog) && b.catalog.length <= 500, '分类数据无效或超过 500 项')
  for (const type of kinds) {
    const rows = b.catalog.filter((c) => c.type === type)
    check(unique(rows.map((c) => c.id)) && unique(rows.map((c) => c.name)), '同类型分类名称不能重复')
    const base = type === '支出' ? cats : incomes
    check(
      base.every((id) => rows.some((r) => r.id === id && !r.parent)) && options(b, type).length,
      '请保留至少一个可用分类',
    )
  }
  for (const c of b.catalog) {
    check(
      kinds.includes(c.type) &&
        ((c.type === '支出' ? cats : incomes).includes(c.id) || key(c.id)) &&
        str(c.name) &&
        c.name.trim() &&
        c.name.length <= 16 &&
        c.id !== 'total' &&
        glyphs.includes(c.icon) &&
        swatches.includes(c.color) &&
        (!('hidden' in c) || typeof c.hidden === 'boolean'),
      '分类名称、图标或颜色无效',
    )
    if (c.parent)
      check(
        b.catalog.some((p) => p.type === c.type && !p.parent && p.id === c.parent),
        '只支持两级分类',
      )
  }
  const h = b.home
  check(
    h &&
      unique(h.order) &&
      h.order.length === widgets.length &&
      widgets.every((k) => h.order.includes(k)) &&
      unique(h.hidden) &&
      h.hidden.every((k) => widgets.includes(k)) &&
      unique(h.quick) &&
      h.quick.length <= 8 &&
      h.quick.every((k) => k === '转账' || category(b, '支出', k)),
    '首页配置无效',
  )
  check(
    Array.isArray(b.templates) && b.templates.length <= 100 && unique(b.templates.map((t) => t.id)),
    '最多保存 100 个模板',
  )
  for (const t of b.templates)
    check(
      key(t.id) &&
        str(t.name) &&
        t.name.trim() &&
        str(t.note) &&
        positive(t.amount) &&
        acc(t.account) &&
        category(b, t.type, t.cat),
      '请检查模板内容或先更换关联账户',
    )
  const cycle = b.cycle
  check(['自然月', '发薪周期', '每周', '每日', '自定义'].includes(cycle?.kind), '预算周期无效')
  if (cycle.kind === '自定义')
    check(date(cycle.start) && date(cycle.end) && cycle.start <= cycle.end, '请核对预算起止日期')
  check(
    Array.isArray(b.caps) &&
      unique(b.caps.map((x) => x.cat)) &&
      b.caps.every((x) => category(b, '支出', x.cat) && positive(x.limit) && levels(x.levels)),
    '分类预算必须大于零且不可重复',
  )
  if (b.marks)
    check(
      Array.isArray(b.marks) &&
        b.marks.length <= 501 &&
        b.marks.every(
          (m) => str(m.id) && str(m.period) && Number.isInteger(m.level) && m.level >= 0 && m.level <= 100,
        ),
      '提醒状态无效',
    )
  check(Array.isArray(b.bin) && unique(b.bin.map((x) => x.record.id)), '回收站数据无效')
  const live = new Set(['a', 'f', 'd', 'g', 't'].flatMap((key) => b[key].map((x) => x.id)))
  for (const x of b.bin)
    check(
      !live.has(x.record.id) &&
        Number.isInteger(x.index) &&
        x.index >= 0 &&
        ['t', 'a', 'g', 'd', 'f'].includes(x.key) &&
        key(x.record.id) &&
        date(x.deleted) &&
        Number.isSafeInteger(x.record.amount) &&
        str(x.key === 't' ? x.record.note : x.record.name) &&
        Array.isArray(x.links) &&
        x.links.every((t) => key(t.id)),
      '回收站记录无效',
    )
}
