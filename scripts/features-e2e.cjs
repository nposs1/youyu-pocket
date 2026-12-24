// Regression journeys for v1.2, complementing the existing two-month ledger.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { mkdirSync } = require('node:fs')
const { phone, errors } = require('./phone.cjs')
async function verify(p) {
  const { blank, validate, shift } = await import('../model.js')
  const { features } = await import('../catalog.js')
  const b = blank()
  b.a[0].amount = 300000
  b.v = 2
  for (const key of Object.keys(features())) delete b[key]
  b.pay = 25
  b.limit = 300000
  b.d = [{ id: 'loan', name: '设备分期', start: '2025-01-25', amount: 360000, inst: 10000 }]
  b.t = [
    {
      type: '支出',
      cat: '还款',
      id: 'paid',
      debt: 'loan',
      account: 'a',
      date: '2026-05-20',
      amount: 160000,
      note: '设备分期',
      parts: Array.from({ length: 16 }, (_, i) => ({ id: 'p' + i, amount: 10000 })),
    },
  ]
  validate(b, '2026-06-18')
  const q = (s) => p.locator(s),
    field = (s) => q('dialog [name="' + s + '"]')
  const btn = (name) => p.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const tab = (name) => q('footer').getByText(name, { exact: true }).click()
  const menu = async (name) => {
    await click('更多')
    await q('dialog').getByText(name, { exact: true }).click()
  }
  const save = async (name = '保存') => {
    await click(name)
    await q('dialog').waitFor({ state: 'detached' })
  }
  const upload = (book) =>
    q('input[type=file]').setInputFiles({
      name: 'synthetic.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(book)),
    })
  const shot = async (name) => {
    await p.evaluate(() => document.fonts.ready)
    const overflow = await p.evaluate(() =>
      [...document.querySelectorAll('html,dialog,.dialog,.compare,.capList,.organizer')]
        .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.className || e.tagName),
    )
    assert.deepEqual(overflow, [], name)
    await p.screenshot({ path: 'build/qa/' + name + '.png', animations: 'disabled', caret: 'hide' })
  }
  const read = async () =>
    p.evaluate(
      () =>
        new Promise((resolve) => {
          const request = indexedDB.open('youyu-mobile-v1')
          request.onsuccess = () => {
            const db = request.result
            const get = db.transaction('book').objectStore('book').get('head')
            get.onsuccess = () => {
              resolve(get.result.book)
              db.close()
            }
          }
        }),
    )
  await upload(b)
  await save('确认恢复')
  assert.equal((await read()).v, 3)
  await menu('分类管理')
  await p.getByLabel('管理层级').selectOption('餐饮')
  await click('新增子分类')
  await field('name').fill('工作午餐')
  await click('咖啡')
  await click('颜色2')
  await save()
  const child = (await read()).catalog.find((c) => c.name === '工作午餐')
  assert.equal(child.parent, '餐饮')
  await menu('自定义首页')
  await click('简洁模式')
  await click('上移本期预算')
  await click('工作午餐')
  await shot('layout')
  await save()
  await p.reload()
  await q('.quick').waitFor()
  assert.equal(await q('.soon').count(), 0)
  assert.match(await q('.quick').textContent(), /工作午餐/)
  await q('.quick').getByText('工作午餐').click()
  await click('记账计算器')
  for (const k of '18+6.5+14=') await click(k)
  assert.match(await q('output').textContent(), /38.50/)
  await shot('calculator')
  await click('使用结果')
  assert.equal(await field('amount').inputValue(), '38.5')
  await field('note').fill('同事午餐')
  await field('date').fill('2026-06-16')
  await click('再记一笔')
  await p.waitForFunction(() => document.querySelector('dialog input[name=amount]')?.value === '')
  assert.equal(await field('note').inputValue(), '')
  assert.equal(await field('date').inputValue(), '2026-06-16')
  assert.equal(await field('account').inputValue(), 'a')
  await field('amount').fill('2.50')
  await save('确认记账')
  assert.equal((await read()).t[1].cat, child.id)
  assert.equal((await read()).t[1].amount, 3850)
  await click('模板')
  await click('新增模板')
  await field('name').fill('简餐')
  await field('amount').fill('19')
  await field('cat').selectOption(child.id)
  await save()
  await click('模板')
  await q('.templateLine .row').first().click()
  assert.equal(await field('amount').inputValue(), '19')
  assert.equal((await read()).t.length, 3)
  await save('确认记账')
  console.log(
    '✓ v2 import, dashboard layout, subcategories, calculator, continuous entry and template confirmation',
  )
  await tab('预算')
  await click('编辑预算')
  await p.getByLabel('预算周期').selectOption('发薪周期')
  await save()
  await click('新增分类预算')
  await field('capCat').selectOption('餐饮')
  await field('limit').fill('100')
  await q('.thresholds').getByText('50%', { exact: true }).click()
  await save()
  assert.match(await q('.capLine').textContent(), /60.00/)
  await q('.capLine .row').click()
  assert.equal(await q('.tx').count(), 3)
  assert.match(await q('.summary').textContent(), /60.00/)
  await click('返回')
  await q('.capList').waitFor()
  await q('.capList').scrollIntoViewIfNeeded()
  await q('.toast').waitFor({ state: 'hidden' })
  await shot('category-budget')
  await click('债务还款')
  await click('还款计划')
  assert.match(await q('.timeline .row').first().textContent(), /第 17 期/)
  await click('全部')
  await p.getByLabel('还款年份').selectOption('2027')
  assert.equal(await q('.timeline .row').count(), 12)
  await click('定位最近未付')
  await shot('debt-filter')
  await click('关闭')
  await tab('明细')
  const before = await read()
  await q('.tx').first().click()
  await click('删除')
  await save('确认删除')
  assert.equal((await read()).bin.length, 1)
  await click('撤销')
  await p.waitForFunction(() => !document.querySelector('.toast button'))
  assert.deepEqual((await read()).t, before.t)
  await q('.tx').first().click()
  await click('删除')
  await save('确认删除')
  await menu('回收站')
  await q('dialog .row').first().click()
  await q('dialog').waitFor({ state: 'detached' })
  assert.deepEqual((await read()).t, before.t)
  await upload(b)
  await q('.compare').waitFor()
  assert.match(await q('.caution').textContent(), /更早/)
  await shot('compare')
  await click('取消')
  assert.deepEqual((await read()).t, before.t)
  console.log(
    '✓ Salary cycle, category drill-down, 36 terms, soft delete, undo, bin restore and stale backup comparison',
  )
  await menu('设置与备份')
  for (const theme of ['极简黑白', '暖杏色', '经典蓝', '翡翠绿']) {
    await click(theme)
    assert.equal(await q('html').getAttribute('data-accent'), theme)
  }
  await click('红收绿支')
  await p.reload()
  await q('.hero').waitFor()
  assert.equal(await q('html').getAttribute('data-accent'), '翡翠绿')
  assert.equal(await q('html').getAttribute('data-sign'), '红收绿支')
  await shot('jade')
  await tab('明细')
  const copySource = q('.tx').first()
  const sourceBox = await copySource.boundingBox()
  await p.mouse.move(sourceBox.x + 80, sourceBox.y + 22)
  await p.mouse.down()
  await q('dialog .entryForm').waitFor()
  await p.mouse.up()
  assert.equal(await field('amount').inputValue(), '19')
  await click('关闭')

  await tab('明细')
  const target = q('.tx').first()
  const box = await target.boundingBox()
  await p.mouse.move(box.x + 190, box.y + 20)
  await p.mouse.down()
  await p.mouse.move(box.x + 105, box.y + 20, { steps: 6 })
  await p.mouse.up()
  await click('复制一笔')
  assert.equal(await field('amount').inputValue(), '19')
  await click('关闭')
  await menu('分类管理')
  await p.getByLabel('管理层级').selectOption('餐饮')
  await q('button.editCat').filter({ hasText: '工作午餐' }).click()
  await q('details summary').click()
  await p.getByLabel('合并目标').selectOption('餐饮')
  await save('确认合并分类')
  assert.equal((await read()).templates[0].cat, '餐饮')
  assert.ok((await read()).t.every((t) => t.cat !== child.id))
  console.log('✓ Appearance preferences, gesture actions and category merge')
  const big = blank()
  big.a[0].amount = 100000000
  big.t = Array.from({ length: 10000 }, (_, i) => ({
    id: 'tx' + i,
    type: '支出',
    cat: '餐饮',
    amount: 1000,
    account: 'a',
    note: '测试' + i,
    date: shift('2026-06-18', -Math.floor(i / 28)),
  }))
  await p.setViewportSize({ width: 320, height: 690 })
  await upload(big)
  await save('确认恢复')
  await tab('明细')
  await p.getByLabel('时间范围').selectOption('1')
  await p.waitForFunction(() => document.querySelector('.summary')?.textContent.includes('10000'))
  assert.equal(await q('.tx').count(), 100)
  await q('.loadRows').click()
  assert.equal(await q('.tx').count(), 200)
  await q('input[type=search]').fill('测试9999')
  assert.equal(await q('.tx').count(), 1)
  await q('.tx').click()
  await field('amount').fill('19.99')
  await save()
  const after = await read()
  assert.equal(after.t[9999].amount, 1999)
  assert.equal(after.t.length, 10000)
  await p.reload()
  await q('.hero').waitFor()
  assert.deepEqual(await read(), after)
  assert.deepEqual(errors, [])
  console.log(
    '✓ 10,000 records on a narrow display: full totals, incremental rendering, search, edit and restart',
  )
}
;(async () => {
  mkdirSync('build/qa', { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  try {
    const p = await phone(browser)
    try {
      await verify(p)
    } catch (e) {
      console.error((await p.locator('dialog').allTextContents()).join('').slice(-340), errors)
      await p.screenshot({ path: 'build/qa/features-failure.png' })
      throw e
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
