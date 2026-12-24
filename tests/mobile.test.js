import assert from 'node:assert/strict'
import { test } from 'node:test'
import { JSDOM } from 'jsdom'
import { IDBFactory } from 'fake-indexeddb'
import { api, originalBook } from '../store.js'
import { blank, balance } from '../model.js'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
const read = (f) => readFileSync(f, 'utf8')
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
const reset = () => (globalThis.indexedDB = new IDBFactory())
test('首次启用没有示例，输入即存，版本冲突保护和幂等重试', async () => {
  reset()
  assert.deepEqual((await api()).book, blank())
  const book = blank()
  book.a[0].amount = 3828
  const first = { op: 'save', book, rev: 0 }
  await api(first)
  assert.equal((await api(first)).rev, 1)
  assert.equal((await api()).history.length, 1)
  await assert.rejects(api({ ...first, book: blank() }), /已更新/)
  const copy = structuredClone(book)
  copy.pay = 21
  const race = await Promise.allSettled([
    api({ op: 'save', rev: 1, book: copy }),
    api({ op: 'save', rev: 1, book: blank() }),
  ])
  assert.equal(race.filter((r) => r.status === 'fulfilled').length, 1)
})
test('备份版本按类型保留，恢复前自动保留当前数据', async () => {
  reset()
  for (let i = 0; i < 14; i++) {
    const book = blank()
    book.a[0].amount = i * 100
    await api({ op: 'save', book, rev: i })
    await api({ op: 'backup', rev: i + 1 })
  }
  let latest = await api()
  assert.equal(latest.history.length, 17)
  const old = await api(null, latest.history.at(-1).id)
  assert.notDeepEqual(old, latest.book)
  const restored = await api({ op: 'restore', rev: 14, book: old })
  assert.equal(restored.history[0].label, '恢复前备份')
  assert.deepEqual(await api(null, restored.history[0].id), latest.book)
  await assert.rejects(api({ op: 'restore', rev: 15, book: {} }))
  assert.deepEqual((await api()).book, old)
})
function host(t, html, kind = 'web', address = 'https://example.org/') {
  const w = new JSDOM(html, { url: address, runScripts: 'outside-only' }).window
  const doc = w.document
  t.after(() => w.close())
  w.fetch = () => {
    throw Error('不得请求网络')
  }
  w.matchMedia = (query) => ({ matches: query.includes('dark') })
  w.TextEncoder = TextEncoder
  w.indexedDB = globalThis.indexedDB
  w.scrollTo = () => {}
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  if (kind === 'android')
    w.YouyuAndroid = { night: () => true, exportBackup: (data) => (w.exported = JSON.parse(data)) }
  w.eval(kind === 'web' ? read('dist/app.js') : doc.querySelector('script').textContent)
  const by = (sel) => doc.querySelector(sel)
  async function until(predicate) {
    for (let n = 0; n < 80; n++) {
      const value = predicate()
      if (value) return value
      await wait(12)
    }
    throw Error(String(predicate) + ' ' + doc.body.textContent.slice(0, 450))
  }
  async function click(sel) {
    ;(await until(() => by(sel))).click()
    await wait(26)
  }
  async function name(text, scope = '') {
    const button = await until(() =>
      [...doc.querySelectorAll(scope + ' button')].find((x) => x.textContent === text),
    )
    button.click()
    await wait(35)
  }
  function fill(key, value) {
    const el = by('[name="' + key + '"]')
    el.value = value
    el.dispatchEvent(new w.Event('change', { bubbles: true }))
  }
  return { w, doc, by, until, click, name, fill }
}
test('安卓内置页面深色模式，快捷记账、重启持久化及文件导出', async (t) => {
  reset()
  const html = read('build/assets/index.html')
  assert.ok(!html.includes('window.youyuTake'))
  const a = host(t, html, 'android')
  await a.until(() => a.by('.first'))
  assert.equal(a.doc.documentElement.dataset.theme, 'dark')
  await a.name('设置初始余额')
  a.fill('a', '2800.88')
  await a.name('开始记账')
  await a.until(() => !a.by('dialog'))
  await a.name('交通', '.quick')
  assert.equal(a.by('dialog .chosen').textContent, '交通')
  assert.equal(a.doc.activeElement.name, 'amount')
  a.fill('amount', '2.30')
  a.fill('note', '地铁')
  await a.name('确认记账')
  await a.until(() => a.by('.tx'))
  const saved = (await api()).book
  assert.equal(saved.t.length, 1)
  assert.equal(saved.t[0].note, '地铁')
  assert.equal(balance(saved, 'a'), 279858)
  a.w.close()
  const reopened = host(t, html, 'android')
  await reopened.until(() => reopened.by('.tx'))
  assert.match(reopened.by('.tx').textContent, /地铁/)
  await reopened.name('更多', 'header')
  await reopened.name('设置与备份', 'dialog')
  await reopened.name('导出备份')
  assert.deepEqual(reopened.w.exported, saved)
  assert.ok(reopened.w.youyuBack())
  await reopened.until(() => reopened.by('.hero'))
  reopened.w.youyuShortcut('record')
  await reopened.until(() => reopened.by('dialog input[name=amount]'))
})
test('主屏幕版可快捷转账，重复提醒不新增流水，允许恢复旧版 JSON', async (t) => {
  reset()
  const a = host(t, read('dist/index.html'))
  async function transfer() {
    await a.name('转账', '.quick')
    a.fill('amount', '123.65')
    await a.name('确认记账')
  }
  await transfer()
  await a.name('仍然记录本次变动', '.guard')
  await a.until(() => !a.by('dialog'))
  await transfer()
  await a.until(() => a.by('.guard'))
  assert.match(a.by('dialog h2').textContent, /相同转账/)
  await a.name('取消', 'dialog')
  assert.equal((await api()).book.t.length, 1)
  const input = a.by('input[type=file]')
  const original = blank()
  original.pay = 22
  original.a[1].amount = 3030
  const { prefs, levels, ...legacy } = original
  legacy.v = 1
  Object.defineProperty(input, 'files', {
    value: [{ size: 440, text: async () => JSON.stringify(legacy) }],
  })
  input.dispatchEvent(new a.w.Event('change', { bubbles: true }))
  await a.until(() => a.by('dialog'))
  assert.equal((await api()).book.t.length, 1)
  await a.name('确认恢复')
  assert.deepEqual((await api()).book, original)
})
test('Android 快捷方式启动后可记一笔，未保存时返回只关弹窗', async (t) => {
  reset()
  const a = host(
    t,
    read('build/assets/index.html'),
    'android',
    'https://appassets.androidplatform.net/?action=record',
  )
  await a.until(() => a.by('dialog'))
  assert.equal(a.w.youyuBack(), true)
  await a.until(() => !a.by('dialog'))
  assert.equal(a.w.youyuBack(), false)
  assert.equal((await api()).book.t.length, 0)
})
test('Scriptable 本机文件桥接，关闭重开可读取账本，能导出和恢复', async (t) => {
  const files = new Map()
  const fm = {
    libraryDirectory: () => '/private',
    joinPath: (dir, file) => dir + '/' + file,
    fileExists: (path) => files.has(path),
    createDirectory: () => {},
    listContents: (root) => [...files.keys()].map((x) => x.slice(root.length + 1)),
    readString: (path) => files.get(path),
    writeString: (key, value) => files.set(key, value),
    remove: (key) => files.delete(key),
  }
  const { script } = JSON.parse(read('release/Youyu.scriptable'))
  let result, finish, exported
  class WebView {
    async loadHTML(html) {
      result = host(t, html, 'ios', 'about:blank')
    }
    async evaluateJavaScript(source, useCallback) {
      const w = result.w
      if (!useCallback) return w.eval(source)
      return new Promise((resolve) => {
        w.completion = resolve
        w.eval(source)
      })
    }
    present() {
      return new Promise((ok) => {
        finish = ok
      })
    }
  }
  const start = () =>
    vm.runInNewContext('(async()=>{' + script + '})()', {
      FileManager: { local: () => fm },
      WebView,
      DocumentPicker: {
        exportString: async (text) => {
          exported = JSON.parse(text)
        },
      },
      Script: { complete() {} },
    })
  const first = start()
  await result.name('餐饮', '.quick')
  result.fill('amount', '17.25')
  await result.name('确认记账')
  await result.name('仍然记录本次变动', '.guard')
  await result.until(() => result.by('.tx'))
  finish()
  await first
  result.w.close()
  const second = start()
  await result.until(() => result.by('.tx'))
  assert.match(result.by('.tx').textContent, /17.25/)
  await result.name('更多', 'header')
  await result.name('设置与备份', 'dialog')
  await result.name('导出备份')
  assert.equal(exported.t[0].amount, 1725)
  await result.click('main section:last-child button.row')
  await result.name('确认恢复', 'dialog')
  await result.name('导出备份')
  assert.equal(exported.t.length, 0)
  finish()
  await second
})
test('离线资源列表只含本站静态文件，安装后能离线启动，不缓存登录回调', async () => {
  const handlers = {},
    cache = new Map()
  const fake = { addEventListener: (name, cb) => (handlers[name] = cb), clients: { claim: async () => {} } }
  const bucket = { put: async (k, v) => cache.set(k, v), match: async (key) => cache.get(key) }
  const ctx = {
    self: fake,
    location: { origin: 'https://example.org' },
    URL,
    caches: { open: async () => bucket, keys: async () => [] },
    fetch: async (key) => new Response(readFileSync('dist' + (key === '/' ? '/index.html' : key))),
  }
  vm.runInNewContext(read('dist/sw.js'), ctx)
  let last
  handlers.install({ waitUntil: (p) => (last = p) })
  await last
  assert.equal(cache.size, 9)
  ctx.fetch = () => {
    throw Error('设备离线')
  }
  handlers.fetch({
    request: { method: 'GET', url: 'https://example.org/?action=record' },
    respondWith: (p) => (last = p),
  })
  assert.match(await (await last).text(), /youyu-pocket-app/)
  handlers.fetch({
    request: { method: 'GET', url: 'https://example.org/auth/callback' },
    respondWith: () => assert.fail(),
  })
})

test('旧数据库只读升级，首写保留原始快照，遇到未知版本仍可导出', async () => {
  reset()
  await api()
  const { prefs, levels, ...book } = blank()
  book.v = 1
  book.a[1].amount = -3150
  const key = async (key, value) =>
    new Promise((resolve, reject) => {
      const open = indexedDB.open('youyu-mobile-v1')
      open.onsuccess = () => {
        const db = open.result
        const tx = db.transaction('book', value ? 'readwrite' : 'readonly')
        const store = tx.objectStore('book')
        const call = value ? store.put(value, key) : store.get(key)
        tx.oncomplete = () => {
          db.close()
          resolve(call.result)
        }
        tx.onabort = () => reject(tx.error)
      }
    })
  const previous = { serial: 8, rev: 7, book, history: [] }
  await key('head', previous)
  const loaded = await api()
  assert.equal(loaded.book.v, 3)
  assert.deepEqual(await key('head'), previous)
  const first = await api({ op: 'save', rev: 7, book: loaded.book })
  assert.equal(first.history[0].label, '升级前备份')
  assert.deepEqual(await key(first.history[0].id), book)
  const future = { ...book, v: 300 }
  await key('head', { ...previous, book: future })
  await assert.rejects(api(), /版本/)
  await assert.rejects(api({ op: 'save', rev: 7, book: blank() }), /版本/)
  assert.deepEqual(await originalBook(), future)
})
test('深浅两套表单、提示、收支状态和按钮的常用文字配色达到 4.5∶1', () => {
  const css = read('dist/style.css')
  const luminance = (hex) =>
    hex
      .match(/\w\w/g)
      .map((s) => parseInt(s, 16) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
      .reduce((s, n, i) => s + n * [0.2126, 0.7152, 0.0722][i], 0)
  const rules = css.match(/:root(?:\[data-theme="dark"\])?\s*\{[^}]*--surface:[^}]+\}/g)
  assert.equal(rules.length, 2)
  for (const rule of rules) {
    const values = Object.fromEntries(
      [...rule.matchAll(/--([a-z-]+):\s*#([0-9a-f]{6})/g)].map((m) => [m[1], m[2]]),
    )
    values.white = 'ffffff'
    for (const [fg, bg] of [
      ['ink', 'surface'],
      ['ink', 'field'],
      ['label', 'surface'],
      ['mute', 'field'],
      ['mute', 'surface'],
      ['mute', 'inset'],
      ['blue', 'tint'],
      ['income', 'surface'],
      ['danger', 'surface'],
      ['danger', 'inset'],
      ['white', 'primary'],
    ]) {
      const [a, b] = [luminance(values[fg]), luminance(values[bg])].sort((x, y) => x - y)
      assert.ok((b + 0.05) / (a + 0.05) >= 4.5, fg + ' on ' + bg)
    }
  }
})

test('模拟主账本写入中断，回滚本次快照与版本，原账仍能读取和重试', async () => {
  reset()
  const { IDBObjectStore } = await import('fake-indexeddb')
  const initial = await api({ op: 'save', book: blank(), rev: 0 })
  const put = IDBObjectStore.prototype.put
  const next = { ...initial.book, limit: 777700 }
  try {
    IDBObjectStore.prototype.put = function (value, key) {
      if (key === 'head') throw new DOMException('空间不足', 'QuotaExceededError')
      return put.call(this, value, key)
    }
    await assert.rejects(api({ op: 'save', book: next, rev: initial.rev }), /空间不足/)
  } finally {
    IDBObjectStore.prototype.put = put
  }
  assert.deepEqual(await api(), initial)
  const retry = await api({ op: 'save', book: next, rev: initial.rev })
  assert.equal(retry.book.limit, 777700)
  assert.equal(retry.history.length, initial.history.length + 1)
})
