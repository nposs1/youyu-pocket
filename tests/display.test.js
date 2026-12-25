import test from 'node:test'
import assert from 'node:assert/strict'
import { dateTicks, progressPercent } from '../display.js'

test('还款和存款进度只在最后一步向下取整，整百分比不丢 1%', () => {
  for (let i = 0; i <= 100; i++) {
    assert.equal(progressPercent(i, 100), i)
    assert.equal(progressPercent(i * 999999999, 99999999900), i)
  }
  assert.equal(progressPercent(0, 2826), 0)
  assert.equal(progressPercent(1400, 2826), 49)
  assert.equal(progressPercent(2825, 2826), 99)
  assert.equal(progressPercent(2826, 2826), 100)
  assert.equal(progressPercent(0, 0), 0)
})

test('趋势图首尾日期保留，日期标签按实际可用宽度排列', () => {
  for (const n of [7, 30]) {
    for (const width of [135, 182, 206, 275, 320, 860]) {
      for (const text of [29, 38, 48]) {
        const ticks = dateTicks(n, width, text)
        assert.equal(ticks[0], 0)
        assert.equal(ticks.at(-1), n - 1)
        for (let i = 1; i < ticks.length; i++)
          assert.ok(((ticks[i] - ticks[i - 1]) * width) / (n - 1) >= text + 5)
      }
    }
  }
  assert.equal(dateTicks(7, 420, 42).length, 7)
  assert.equal(dateTicks(30, 420, 42).length, 6)
})
