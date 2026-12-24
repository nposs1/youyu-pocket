// Optional documentation captures. Load only the packaged page with fictitious records.
const { chromium } = require('playwright')

const { strict: assert } = require('node:assert')
const { mkdirSync } = require('node:fs')

async function capture() {
  const { blank, validate } = await import('../model.js')
  const book = blank()
  book.a[0].amount = 326000
  book.a[1].amount = 96000
  book.a[2].amount = 45280
  book.a[3].amount = 20000
  book.limit = 500000
  book.caps = [
    { cat: '餐饮', limit: 48000, levels: [30, 50, 80] },
    { cat: '交通', limit: 20000, levels: [50, 80] },
    { cat: '购物', limit: 90000, levels: [50, 80] },
  ]
  book.daily = 8500
  book.pay = 25
  book.f = [{ id: 'rent', name: '房租', cat: '房租', start: '2026-06-21', amount: 200000 }]
  book.d = [{ id: 'debt', name: '设备分期', start: '2026-06-22', amount: 360000, inst: 30000 }]
  book.g = [
    { id: 'trip', name: '去大理看海', amount: 600000, saved: 360000, end: '2026-10-01' },
    { id: 'reserve', name: '应急储备金', amount: 1000000, saved: 225000, end: '2027-02-01' },
  ]
  book.t = [
    [18, '午餐', '餐饮', 3250],
    [18, '地铁通勤', '交通', 600],
    [17, '周末采购', '购物', 14280],
    [16, '话费充值', '话费', 10000],
    [15, '同事聚餐', '餐饮', 8800],
    [13, '电影票', '娱乐', 6800],
    [12, '家居用品', '居家', 86800],
    [11, '日常采购', '购物', 33060],
    [6, '工资到账', '工资', 1280000],
  ].map(([day, note, cat, amount], i) => ({
    id: 'row-' + i,
    note,
    cat,
    amount,
    type: cat === '工资' ? '收入' : '支出',
    account: cat === '工资' ? 'a' : 'b',
    date: '2026-06-' + String(day).padStart(2, '0'),
  }))
  validate(book, '2026-06-18')
  const html = require('node:fs').readFileSync('build/assets/index.html')
  mkdirSync(process.env.SHOTS || 'docs/images/v1.2', { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      colorScheme: 'light',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.clock.setFixedTime(new Date('2026-06-18T11:10:00+08:00'))
    const url = 'https://appassets.androidplatform.net/'
    await page.route('**/*', (route) =>
      route.request().url() === url
        ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
        : route.abort(),
    )
    await page.addInitScript(() => {
      window.YouyuAndroid = { night: () => matchMedia('(prefers-color-scheme: dark)').matches }
    })
    page.setDefaultTimeout(7000)
    await page.goto(url)
    await page.locator('input[type=file]').setInputFiles({
      name: 'sample.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(book)),
    })
    await page.getByRole('button', { name: '确认恢复' }).click()
    await page.locator('.recent .tx').first().waitFor()
    await page.reload()
    await page.locator('.recent .tx').first().waitFor()
    async function shot(name) {
      await page.evaluate(() => document.fonts.ready)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await page.screenshot({
        path: (process.env.SHOTS || 'docs/images/v1.2') + '/' + name + '.png',
        animations: 'disabled',
        caret: 'hide',
      })
    }
    await shot('home')
    await page.locator('footer').getByText('预算').click()
    await shot('budget')
    await page.locator('.capList').scrollIntoViewIfNeeded()
    await shot('caps')
    await page.locator('footer').getByText('目标').click()
    await page.locator('.cards').waitFor()
    await shot('goals')
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.evaluate(() => window.dispatchEvent(new Event('nightchange')))
    await page.locator('footer .fab').click()
    await page.locator('input[name=amount]').fill('32.50')
    await page.locator('input[name=note]').fill('午餐')
    await page.locator('input[name=note]').blur()
    await page.locator('html[data-theme=dark] dialog').waitFor()
    await shot('entry')
    assert.deepEqual(errors, [])
    console.log('Verified five mobile views with a synthetic ledger.')
  } finally {
    await browser.close()
  }
}
capture().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
