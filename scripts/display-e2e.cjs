// Exercise compiled text and geometry, including the JSX whitespace lost in the old build.
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const book = {
  v: 2,
  pay: 10,
  limit: 100000,
  daily: 1000,
  levels: [80, 100],
  prefs: { sort: '余额降序', strict: false, defaults: { 支出: 'a', 收入: 'a', 转账: 'a' } },
  a: [
    { id: 'a', name: '银行卡', amount: 123456 },
    { id: 'b', name: '微信钱包', amount: 12000 },
  ],
  t: [
    {
      id: 'tx',
      type: '支出',
      account: 'a',
      cat: '餐饮',
      amount: 1000,
      note: '午餐',
      date: '2027-02-18',
    },
  ],
  d: [{ id: 'loan', name: '设备分期', start: '2027-02-25', amount: 2826, inst: 1400 }],
  g: [
    { id: 'trip', name: '旅行基金', saved: 1400, amount: 2826, end: '2027-03-01' },
    ...[29, 99, 100].map((saved) => ({
      id: 'g' + saved,
      name: '目标' + saved,
      saved,
      amount: 100,
      end: '2027-03-01',
    })),
  ],
  f: [{ id: 'rent', cat: '房租', amount: 88000, start: '2027-02-27', name: '房租' }],
}
const today = new Date('2027-02-18T11:00:00+08:00')
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
async function go(p, name) {
  if (['首页', '明细', '目标', '预算'].includes(name))
    return p.locator('footer').getByText(name, { exact: true }).click()
  await click(p, '更多')
  await p.locator('dialog').getByText(name, { exact: true }).click()
}
async function restore(p, data) {
  await p.locator('input[type=file]').setInputFiles({
    name: 'layout.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  await click(p, '确认恢复')
  await p.locator('dialog').waitFor({ state: 'detached' })
}
async function scriptable(browser, errors) {
  const { script } = JSON.parse(readFileSync('release/Youyu.scriptable', 'utf8'))
  const html = JSON.parse(script.split('const html=')[1].split('\nawait page.loadHTML')[0])
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    colorScheme: 'dark',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
  })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.clock.setFixedTime(today)
  await p.route('**/*', (route) =>
    route.request().resourceType() === 'document'
      ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
      : route.abort(),
  )
  await p.goto('https://scriptable.test/')
  await p.evaluate((source) => {
    const receive = (raw) => {
      const { id, action } = JSON.parse(raw)
      if (action !== 'read') throw Error('Display must not write to the ledger')
      window.youyuReceive(id, { rev: 1, serial: 1, history: [], book: source }, '')
      window.youyuTake(receive)
    }
    window.youyuTake(receive)
  }, book)
  await p.locator('.hero').waitFor()
  return p
}
async function geometry(p, name, font) {
  const issues = await p.evaluate(async (font) => {
    document.documentElement.style.fontSize = font + 'px'
    await document.fonts.ready
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const errors = []
    const root = document.querySelector('dialog[open]') || document.documentElement
    const visible = (e) => e.getBoundingClientRect().width > 0
    for (const e of [
      root,
      ...root.querySelectorAll(
        'main,footer,.dialog,section,.planPair,.timeline,.termEdit,.thresholds,.toast,.rank button,.rank span,.seg,.actions,.entryForm',
      ),
    ]) {
      if (visible(e) && e.scrollWidth > e.clientWidth + 1)
        errors.push('overflow ' + (e.className || e.tagName))
    }
    for (const e of root.querySelectorAll(
      '.planPair,.termDate,.plot,.metrics,.rank button,.head,.line,.seg,.actions',
    )) {
      const boxes = [...e.children]
        .filter((c) => visible(c) && c.innerText?.trim())
        .map((c) => c.getBoundingClientRect())
      boxes.forEach((a, i) => {
        for (const b of boxes.slice(0, i))
          if (
            Math.min(a.right, b.right) > Math.max(a.left, b.left) + 1 &&
            Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 1
          )
            errors.push('overlap ' + e.className)
      })
    }
    for (const e of root.querySelectorAll(
      'time,.planPair b,.big,.timeline small span,.rank span,.xlabel,.gridLine span,.thresholds small,.split b,.row strong,.donut strong,.budget .line b,.alertRow>b',
    )) {
      if (!visible(e)) continue
      const range = new Range()
      range.selectNodeContents(e)
      const rects = Array.from(range.getClientRects()).filter((r) => r.width)
      if (rects.some((r) => Math.abs(r.top - rects[0].top) > 1 || r.left < -1 || r.right > innerWidth + 1))
        errors.push('split or clipped ' + e.textContent)
    }
    if (/¥[\d,]+\.\d{3,}%/.test(root.innerText)) errors.push('merged amount and percentage')
    return errors
  }, font)
  assert.deepEqual(issues, [], name + ' ' + p.viewportSize().width + 'px ' + font + 'px font')
}
async function cards(p, screenshots) {
  await go(p, '债务还款')
  const first = p.locator('.cards section').first()
  assert.equal(await first.locator('.big').innerText(), '¥28.26')
  assert.equal(
    await first.getByRole('progressbar', { name: '还款进度' }).getAttribute('aria-valuenow'),
    '0',
  )
  assert.deepEqual(await first.locator('.planAmounts b').allTextContents(), ['¥0.00', '¥28.26'])
  assert.equal(await first.locator('time').innerText(), '2027-02-25')
  assert.match(await first.innerText(), /¥14\.00/)
  await geometry(p, '债务还款', 16)
  if (screenshots) {
    await p.locator('.toast').waitFor({ state: 'hidden' })
    await p.screenshot({ path: 'build/qa/debt-after.png', animations: 'disabled' })
  }
  await go(p, '目标')
  assert.deepEqual(await p.locator('.planProgress .blue,.planProgress .green').allTextContents(), [
    '49%',
    '29%',
    '99%',
    '100%',
  ])
  assert.deepEqual(await first.locator('.planAmounts b').allTextContents(), ['¥14.00', '¥28.26'])
  await geometry(p, '存钱目标', 16)
  if (screenshots) await p.screenshot({ path: 'build/qa/goal-after.png', animations: 'disabled' })
  await go(p, '首页')
  await click(p, '隐藏金额')
  for (const name of ['债务还款', '目标']) {
    await go(p, name)
    assert.doesNotMatch(await p.locator('.cards').innerText(), /¥/)
  }
  await go(p, '首页')
  await click(p, '显示金额')
}
const screens = [
  ['首页', '记一笔', '提醒中心'],
  ['明细'],
  ['账户资产', '新增账户', '记账偏好'],
  ['固定支出', '新增固定支出', '确认支付'],
  ['债务还款', '新增债务', '记录还款', '还款计划'],
  ['目标', '新增存钱目标'],
  ['预算', '编辑预算', '查看计算方式'],
  ['设置与备份'],
]
async function matrix(p) {
  const wide = structuredClone(book)
  Object.assign(wide.a[0], { name: '日常使用的长名称银行卡0123456789', amount: 99999999999 })
  Object.assign(wide.t[0], { amount: 23500988245, note: '用于排版压力测试的长备注'.repeat(5) })
  Object.assign(wide.d[0], {
    amount: 99999999999,
    inst: 38000000000,
    name: '电脑免息分期2026年10月订单00001234',
  })
  Object.assign(wide.g[0], { amount: 99999999999, saved: 12345678900 })
  await restore(p, wide)
  for (const [name, ...dialogs] of screens) {
    await go(p, name)
    for (const width of [360, 375, 390, 430, 1366, 320]) {
      await p.setViewportSize({ width, height: 800 })
      for (const font of [16, 20, 24]) await geometry(p, name, font)
    }
    for (const title of dialogs) {
      await click(p, title)
      await p.locator('dialog').waitFor()
      await geometry(p, title, 24)
      if (title === '还款计划')
        await p.screenshot({ path: 'build/qa/large-plan.png', animations: 'disabled' })
      await click(p, '关闭')
      await p.locator('dialog').waitFor({ state: 'detached' })
    }
    if (name === '首页') {
      await click(p, '近30天')
      await geometry(p, '30 天趋势', 24)
    }
  }
  await p.locator('input[type=file]').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{'),
  })
  const toast = p.getByRole('status').filter({ hasText: '未能读取' })
  await toast.waitFor()
  const box = await toast.boundingBox()
  assert.ok(box.x >= 0 && box.x + box.width <= 320)
}
module.exports = async (browser, phone) => {
  const errors = []
  for (const web of [false, true]) {
    const p = await phone(browser, web)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.clock.setFixedTime(today)
    await p.emulateMedia({ colorScheme: web ? 'light' : 'dark' })
    await p.setViewportSize({ width: 360, height: 800 })
    await p.reload()
    await p.locator('.hero').waitFor()
    assert.equal(await p.locator('html').getAttribute('data-theme'), web ? 'light' : 'dark')
    await restore(p, book)
    await cards(p, !web)
    await matrix(p)
    await p.close()
  }
  const p = await scriptable(browser, errors)
  await cards(p, false)
  await p.close()
  assert.deepEqual(errors, [])
  console.log(
    '✓ 8 pages × 6 widths × 3 font sizes on dark Android and light web, 12 dialogs, Scriptable bridge',
  )
}
