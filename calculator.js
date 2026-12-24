// Small decimal grammar, intentionally limited to addition and subtraction.
// Each operand and each intermediate value is an integer number of fen.
export function calculate(expr) {
  if (
    typeof expr !== 'string' ||
    expr.length > 150 ||
    !/^\d{1,9}(?:\.\d{1,2})?(?:[+-]\d{1,9}(?:\.\d{1,2})?)*$/.test(expr)
  )
    throw Error('请补全算式，每项最多两位小数')
  let total = 0
  for (const part of expr.match(/[+-]?\d+(?:\.\d+)?/g)) {
    const [whole, fraction = ''] = part.replace(/^[+-]/, '').split('.')
    total += (part.startsWith('-') ? -1 : 1) * (Number(whole) * 100 + Number(fraction.padEnd(2, '0')))
  }
  if (total > 99999999999 || total <= 0) throw Error('结果应大于 0 且小于十亿元')
  return total
}
