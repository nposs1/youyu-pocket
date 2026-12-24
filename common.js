export const cats = [
    '餐饮',
    '交通',
    '购物',
    '居家',
    '娱乐',
    '话费',
    '房租',
    '还款',
    '医疗',
    '学习',
    '手续费',
    '其他',
  ],
  incomes = ['工资', '奖金', '兼职', '理财', '红包', '利息', '其他']
const currencyFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
export const fmt = (n) => currencyFormat.format(n / 100)
export const cash = (n) => (n < 0 ? '−¥' + fmt(-n) : '¥' + fmt(n))
export const id = () =>
  crypto.randomUUID?.() ||
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) => v.toString(16).padStart(2, '0')).join('')
export const day = () => new Date(Date.now() + 28800000).toISOString().slice(0, 10)
export const shift = (date, n) => new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10)
export const diff = (a, b) => (Date.parse(a) - Date.parse(b)) / 86400000
export function monthly(date, n, d = +date.slice(8)) {
  let x = new Date(date.slice(0, 7) + '-01')
  x.setUTCMonth(x.getUTCMonth() + n + 1, 0)
  x.setUTCDate(Math.min(d, x.getUTCDate()))
  return x.toISOString().slice(0, 10)
}
export const sum = (l, k = (x) => x.amount) => l.reduce((s, x) => s + k(x), 0)
