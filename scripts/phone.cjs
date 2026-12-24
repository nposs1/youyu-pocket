const { readFileSync, readdirSync } = require('node:fs')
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
module.exports = { phone, errors, date }
