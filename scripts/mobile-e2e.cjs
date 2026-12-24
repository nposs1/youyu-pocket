// Exercise the bundled Android page offline. No real account, network, or phone is required.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { mkdirSync, readFileSync, readdirSync } = require('node:fs')
const url = 'https://appassets.androidplatform.net/'
const html = readFileSync('build/assets/index.html')
const errors = []
const date = (d) => new Date(d + 'T11:00:00+08:00')
async function phone(browser, web = false) {
  const page = await browser.newPage({
    serviceWorkers: 'block',
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    colorScheme: 'dark',
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(10000)
  if (web) {
    const files = new Set(readdirSync('dist'))
    await page.route('**/*', (r) => {
      const name = r.request().url().slice(url.length) || 'index.html'
      return files.has(name) ? r.fulfill({ path: 'dist/' + name }) : r.abort()
    })
  } else {
    await page.route('**/*', (r) =>
      r.request().url() === url
        ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
        : r.abort(),
    )
    await page.addInitScript(() => {
      window.YouyuAndroid = {
        night: () => matchMedia('(prefers-color-scheme: dark)').matches,
        exportBackup: (s) => (window.exported = JSON.parse(s)),
      }
    })
  }
  await page.clock.setFixedTime(date('2026-06-18'))
  await page.goto(url)
  await page.locator('.hero').waitFor()
  return page
}
async function run(browser) {
  const { blank, schedule, validate, balance } = await import('../model.js')
  const { budget } = await import('../budget.js')
  const { prefs, levels, ...legacy } = blank()
  Object.assign(legacy, {
    v: 1,
    pay: 25,
    daily: 3000,
    limit: 100000,
    t: [
      {
        id: 'day1',
        type: '支出',
        amount: 29999,
        account: 'a',
        date: '2026-06-05',
        cat: '餐饮',
        note: '聚餐',
      },
    ],
    d: [{ id: 'phone', name: '设备分期', start: '2026-05-20', amount: 80000, inst: 50000 }],
    f: [{ id: 'rent', name: '合租房租', cat: '房租', start: '2026-06-21', amount: 60000 }],
    g: [{ id: 'trip', name: '旅行', amount: 100000, saved: 0, end: '2026-11-01' }],
  })
  legacy.a[0].amount = 800000
  legacy.a[3].amount = 30000
  let p = await phone(browser)
  const el = (q) => p.locator(q),
    button = (name) => p.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const closed = () => el('dialog').waitFor({ state: 'detached' })
  async function submit(name = '确认记账') {
    await click(name)
    await closed()
  }
  const input = (name) => el('dialog [name="' + name + '"]')
  const amount = (n) => input('amount').fill(String(n))
  const menu = async (name) => {
    await click('更多')
    await el('dialog').getByText(name, { exact: true }).click()
  }
  const tab = (name) => el('footer').getByText(name, { exact: true }).click()
  async function restore(b) {
    await el('input[type=file]').setInputFiles({
      name: 'test.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(b)),
    })
    await submit('确认恢复')
  }
  async function book() {
    return p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open('youyu-mobile-v1')
          req.onerror = () => reject(req.error)
          req.onsuccess = () => {
            const db = req.result,
              r = db.transaction('book').objectStore('book').get('head')
            r.onsuccess = () => {
              resolve(r.result.book)
              db.close()
            }
            r.onerror = () => reject(r.error)
          }
        }),
    )
  }
  async function at(d) {
    await p.clock.setFixedTime(date(d))
    await p.reload()
    await el('.hero').waitFor()
  }
  async function shot(name) {
    await p.evaluate(() => document.fonts.ready)
    const overflow = await p.evaluate(() =>
      [...document.querySelectorAll('html,dialog[open],.dialog,main,footer,.entryForm,.termEdit')]
        .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1)
        .map((e) => [e.className, e.scrollWidth, e.clientWidth]),
    )
    assert.deepEqual(overflow, [], name)
    await p.screenshot({ path: 'build/qa/' + name + '.png', animations: 'disabled', caret: 'hide' })
  }
  const account = (n) => el('.accountList .row').filter({ hasText: n })
  async function newTx(kind, n, note) {
    await el('footer .fab').click()
    if (kind !== '支出') await el('dialog .seg').getByText(kind, { exact: true }).click()
    await amount(n)
    await input('note').fill(note)
    await submit()
  }
  try {
    await restore(legacy)
    assert.equal((await book()).v, 2)
    assert.deepEqual(await inputWhenNew(), ['a', 'b', 'c', 'e'])
    async function inputWhenNew() {
      await el('footer .fab').click()
      const result = await input('account')
        .locator('option')
        .evaluateAll((nodes) => nodes.map((n) => n.value))
      await click('关闭')
      return result
    }
    await tab('预算')
    await click('编辑预算')
    for (const n of [30, 50])
      await el('.thresholds b')
        .getByText(n + '%', { exact: true })
        .click()
    await p.getByLabel('自定义比例').fill('75')
    await submit('保存')
    assert.deepEqual((await book()).levels, [30, 50, 75, 80, 100])
    await newTx('支出', '0.01', '临界值')
    assert.match(await el('.toast').textContent(), /30%/)
    await el('main .row').filter({ hasText: '第 2 期' }).click()
    assert.equal(await input('amount').inputValue(), '300')
    await shot('selected-term')
    await submit()
    assert.deepEqual((await book()).t[0].parts, [{ id: 'p1', amount: 30000 }])
    assert.match(await el('.toast').textContent(), /50%/)
    await tab('明细')
    await el('.tx').first().click()
    await click('删除')
    await submit('确认删除')
    assert.equal(schedule(await book(), '2026-06-18').fixed, 140000)
    await tab('首页')
    await el('.soon .row').filter({ hasText: '第 2 期' }).click()
    await amount('450')
    await click('先抵最早欠款')
    assert.equal(await input('amount').inputValue(), '450')
    await p.getByLabel('优先偿还').selectOption('p1')
    await amount('450')
    assert.match(await el('dialog').textContent(), /跨期分配/)
    await submit()
    assert.deepEqual((await book()).t[0].parts, [
      { id: 'p1', amount: 30000 },
      { id: 'p0', amount: 15000 },
    ])
    assert.match(await el('.toast').textContent(), /75%/)
    await menu('债务还款')
    await click('编辑')
    assert.equal(await p.getByLabel('第1期金额').isEditable(), false)
    await click('关闭')
    await click('新增债务')
    await input('name').fill('新相机')
    await amount(2000)
    await click('自定义分期')
    await input('inst').fill('800')
    await input('start').fill('2026-06-25')
    await click('按月生成并替换未付期次')
    for (const [i, n] of [500, 800, 700].entries())
      await p.getByLabel('第' + (i + 1) + '期金额').fill(String(n))
    await p.getByLabel('第2期日期').fill('2026-07-15')
    await p.getByLabel('第3期日期').fill('2026-08-20')
    await shot('custom')
    await submit('保存')
    assert.deepEqual(
      (await book()).d[0].terms.map((r) => r.amount),
      [50000, 80000, 70000],
    )
    await click('新增债务')
    await input('name').fill('临时借款')
    await amount(200)
    await click('灵活还款')
    await submit('保存')
    await el('.cards section').filter({ hasText: '临时借款' }).getByText('记录还款').click()
    await amount(30)
    await submit()
    assert.equal((await book()).t[0].parts[0].id, 'flex')
    console.log(
      '✓ Old backup, threshold boundaries, overdue and current instalments, undo, locked and flexible plans',
    )
    await menu('账户资产')
    await click('新增账户')
    await input('name').fill('零钱通')
    await amount(10)
    await submit('保存')
    assert.deepEqual(await el('.accountList .grow b').allTextContents(), [
      '银行卡',
      '现金',
      '零钱通',
      '微信钱包',
      '支付宝',
    ])
    await click('记账偏好')
    await click('上移零钱通')
    const grip = button('拖动银行卡')
    const box = await grip.boundingBox()
    const x = box.x + 10,
      y = box.y + 10
    await p.mouse.move(x, y)
    await p.mouse.down()
    await el('.dragging').waitFor()
    await p.mouse.move(x, y + 55)
    await p.mouse.move(x, y + 110)
    await p.mouse.up()
    assert.equal(await el('.orderRow .grow').nth(2).textContent(), '银行卡')
    await input('支出').selectOption({ label: '零钱通' })
    await input('strict').check()
    await submit('保存')
    await at('2026-06-19')
    await el('footer .fab').click()
    assert.match(await input('account').locator('option:checked').textContent(), /零钱通/)
    await amount(25)
    await input('note').fill('早餐')
    await click('确认记账')
    await el('.guard').waitFor()
    assert.match(await el('.guard').textContent(), /15.00/)
    assert.equal(await button('仍然记录本次变动').count(), 0)
    await shot('shortage')
    await click('补记转入')
    await input('account').selectOption('a')
    await click('确认记账')
    await p.waitForFunction(() => document.querySelector('dialog input[name=note]')?.value === '早餐')
    await submit()
    const b = await book()
    assert.equal(b.t[1].type, '转账')
    assert.equal(balance(b, b.t[0].account), 0)
    await menu('账户资产')
    await account('现金').click()
    await click('查看流水')
    assert.equal(await el('select[aria-label=筛选账户]').inputValue(), 'e')
    await p.evaluate(() => window.youyuBack())
    await account('现金').click()
    await click('核对余额')
    await amount('312.36')
    await submit('确认调整')
    assert.equal((await book()).t[0].amount, 1236)
    await tab('明细')
    await el('.tx').first().click()
    await click('撤销这笔变动')
    await submit('确认删除')
    assert.equal(balance(await book(), 'e'), 30000)
    await menu('记账偏好')
    await input('支出').selectOption('a')
    await submit('保存')
    console.log(
      '✓ Balance sorting, drag, account defaults, strict guard, top-up, Android back, reconciliation and undo',
    )

    await at('2026-06-21')
    await el('footer .fab').click()
    await amount(600)
    await click('房租')
    await click('关联 合租房租 · 2026-06-21')
    await submit()
    assert.equal(schedule(await book(), '2026-06-21').fixed, 35000)
    assert.match(await el('.toast').textContent(), /100%/)
    await at('2026-06-25')
    await newTx('收入', 8500, '六月工资')
    await tab('目标')
    await click('存入或取出')
    await amount('300')
    await submit('保存')
    await tab('预算')
    for (const name of ['设备分期', '新相机']) {
      await el('main .row').filter({ hasText: name }).first().click()
      await submit()
    }
    await menu('债务还款')
    const camera = el('.cards section').filter({ hasText: '新相机' })
    await camera.getByLabel('编辑').click()
    await p.getByLabel('第3期日期').fill('2026-08-21')
    await input('reason').fill('与出借方协商延后一天')
    await submit('保存')
    await camera.getByText('还款计划').click()
    assert.match(await el('dialog').textContent(), /与出借方协商延后一天/)
    await click('关闭')
    await at('2026-07-01')
    await newTx('支出', 295, '日常采购')
    await newTx('支出', 5, '公交')
    assert.match(await el('.toast').textContent(), /30%/)
    await at('2026-07-12')
    await tab('预算')
    await el('main .row').filter({ hasText: '新相机' }).first().click()
    await amount('300')
    await submit()
    const july = await book()
    assert.equal(schedule(july, '2026-07-12').fixed, 110000)
    assert.equal(budget(july, '2026-07-12').spent, 60000)
    assert.equal(july.g[0].saved, 30000)
    await shot('july')
    await at('2026-07-21')
    await tab('预算')
    for (const name of ['新相机', '合租房租']) {
      await el('main .row').filter({ hasText: name }).first().click()
      await submit()
    }
    await at('2026-07-25')
    await newTx('收入', 8500, '七月工资')
    await at('2026-07-31')
    await menu('设置与备份')
    await click('导出备份')
    await p.waitForFunction(() => !!window.exported)
    const saved = await p.evaluate(() => window.exported)
    assert.deepEqual(saved, validate(await book(), '2026-07-31'))
    await p.close()
    p = await phone(browser)
    await at('2026-07-31')
    await restore(saved)
    assert.deepEqual(await book(), saved)
    console.log(
      '✓ Two calendar months, payday, goal, bill matching, partial payments, export and fresh install',
      saved.t.length,
      'records',
      schedule(saved, '2026-07-31').total,
      'cents',
    )
    await click('隐藏金额')
    await el('footer .fab').click()
    await click('显示表单并继续')
    assert.doesNotMatch(await input('account').textContent(), /¥/)
    await click('关闭')
    await click('显示金额')
    for (const colorScheme of ['light', 'dark']) {
      await p.emulateMedia({ colorScheme })
      await p.evaluate(() => window.dispatchEvent(new Event('nightchange')))
      for (const width of [320, 375, 390, 430, 1366]) {
        const size = { width, height: width === 320 ? 650 : 812 }
        await p.setViewportSize(size)
        assert.equal(await el('html').getAttribute('data-theme'), colorScheme)
        const prefix = colorScheme + '-' + width
        await shot(prefix + '-home')
        await click('记一笔')
        await amount('32.50')
        await shot(prefix + '-entry')
        if (width < 1000) {
          await p.setViewportSize({ width, height: 360 })
          await p.waitForFunction(
            () =>
              parseInt(document.querySelector('dialog').style.getPropertyValue('--visible-height')) <= 344,
          )
          await input('note').focus()
          await p.evaluate(
            () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
          )
          const action = await el('.entryForm .primary').boundingBox()
          const field = await input('note').boundingBox()
          assert.ok(
            action.y + action.height <= 360 &&
              action.y >= 0 &&
              field.y > 0 &&
              field.y + field.height <= action.y + 1,
            JSON.stringify({ action, field }),
          )
          await shot(prefix + '-keyboard')
          await p.setViewportSize(size)
        }
        await click('关闭')
      }
    }
    await p.close()
    for (const colorScheme of ['light', 'dark']) {
      p = await phone(browser, true)
      await at('2026-07-31')
      await p.emulateMedia({ colorScheme })
      const large = structuredClone(saved)
      large.a[0].name = '招商银行工资储蓄卡（个人日常开销）'.repeat(3)
      large.a[0].amount = 99876543210
      await restore(large)
      await p.evaluate(() => {
        document.documentElement.style.fontSize = '20px'
      })
      await p.setViewportSize({ width: 320, height: 700 })
      await menu('账户资产')
      await shot('web-' + colorScheme + '-large')
      assert.ok((await el('.accountList .row').first().boundingBox()).height < 220)
      assert.equal(
        await el('.assetSummary .big').evaluate(
          (e) => e.offsetHeight < parseFloat(getComputedStyle(e).lineHeight) * 1.2,
        ),
        true,
      )
      await click('记账偏好')
      await shot('web-' + colorScheme + '-prefs')
      await click('关闭')
      await el('footer .fab').click()
      await shot('web-' + colorScheme + '-entry')
      await click('关闭')
      await p.setViewportSize({ width: 1366, height: 820 })
      await el('aside nav').getByText('财务总览').click()
      await shot('web-' + colorScheme + '-desktop')
      await p.close()
    }
    assert.deepEqual(errors, [])
    console.log('✓ 5 widths × 2 themes, keyboard-height viewport, privacy and offline use')
  } catch (e) {
    if (!p.isClosed()) {
      await p.screenshot({ path: 'build/qa/failure.png' })
      console.error((await p.locator('dialog').allTextContents()).join('').slice(-450), errors)
    }
    throw e
  }
}
;(async () => {
  mkdirSync('build/qa', { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  try {
    await run(browser)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
