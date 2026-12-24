import { checkChanges } from './debt.js'
import { blank, validate, id, upgrade } from './model.js'

const limits = { 升级前备份: 1, 自动备份: 7, 手动备份: 10, 恢复前备份: 3 }
const fresh = () => ({ rev: 0, book: blank(), history: [], serial: 0 })
const conflict = '账本已更新，请关闭当前窗口，重新打开后核对再记。'
export function plan(old, input) {
  const previous = old || fresh()
  if (!Number.isSafeInteger(previous.rev) || !Array.isArray(previous.history))
    throw Error('无法读取原账本，已停止写入')
  const { rev, history } = previous
  const book = upgrade(previous.book)
  if (!input) return { result: { ...previous, book } }
  const { op } = input
  if (!['save', 'backup', 'restore'].includes(op)) throw Error('不支持的操作')
  if (op !== 'backup') validate(input.book)
  if (input.rev !== rev) {
    if (op === 'save' && rev === input.rev + 1 && JSON.stringify(input.book) === JSON.stringify(book))
      return { result: previous }
    throw Error(conflict)
  }
  if (op === 'save') {
    const prior = new Map(book.d.map((d) => [d.id, d]))
    for (const d of input.book.d) {
      const before = prior.get(d.id)
      if (before && JSON.stringify(before) !== JSON.stringify(d)) checkChanges(before, d, book.t)
    }
  }
  const label =
    previous.book.v < book.v
      ? '升级前备份'
      : op === 'save'
        ? '自动备份'
        : op === 'backup'
          ? '手动备份'
          : '恢复前备份'
  const snapshot = { id: id(), created: Date.now(), label }
  const keep = [snapshot, ...history],
    counts = {},
    drop = []
  const next = keep.filter((row) => {
    counts[row.label] = (counts[row.label] || 0) + 1
    if (counts[row.label] <= limits[row.label]) return true
    drop.push(row.id)
    return false
  })
  const head = {
    serial: (previous.serial || 0) + 1,
    rev: op === 'backup' ? rev : rev + 1,
    book: op === 'backup' ? book : input.book,
    history: next,
  }
  return { result: head, write: { expect: previous.serial || 0, head, snapshot: snapshot.id, drop } }
}
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('youyu-mobile-v1', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('book')
    req.onerror = () => reject(Error('本机存储暂不可用，请确认未开启隐私浏览并检查可用空间。'))
    req.onsuccess = () => resolve(req.result)
  })
}
async function local(input, backup, raw = false) {
  const db = await openDB()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('book', input ? 'readwrite' : 'readonly')
      const store = tx.objectStore('book')
      const read = store.get(backup || 'head')
      let result, failure
      read.onsuccess = () => {
        try {
          if (raw) {
            result = read.result?.book
            return
          }
          if (backup) {
            if (!read.result) throw Error('备份已失效')
            result = upgrade(read.result)
            return
          }
          const change = plan(read.result, input)
          result = change.result
          if (change.write) {
            store.put(read.result?.book || blank(), change.write.snapshot)
            store.put(change.write.head, 'head')
            for (const key of change.write.drop) store.delete(key)
          }
        } catch (e) {
          failure = e
          tx.abort()
        }
      }
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(failure || Error('未能保存，请检查手机存储空间。原账本已保留。'))
    })
  } finally {
    db.close()
  }
}
export const scripted = typeof window !== 'undefined' && !!window.youyuIOS
export const android = typeof window !== 'undefined' && !!window.YouyuAndroid
async function ios(input, backup) {
  const call = window.youyuIOS
  if (backup) return upgrade(await call('snapshot', backup))
  const current = await call('read')
  const { result, write } = plan(current, input)
  if (write) {
    if (!current) write.initial = blank()
    const outcome = await call('write', write)
    if (outcome !== 'saved') throw Error(conflict)
  }
  return result
}
export async function api(input = null, backup = '') {
  if (backup && !/^[a-z0-9-]{8,48}$/i.test(backup)) throw Error('无效的备份')
  return scripted ? ios(input, backup) : local(input, backup)
}

// Read-only recovery when a legacy or newer book cannot be opened.
// Never convert, validate, or overwrite its data in this path.
export async function originalBook() {
  const book = scripted ? (await window.youyuIOS('read'))?.book : await local(null, '', true)
  if (!book) throw Error('未找到原账本')
  return book
}
