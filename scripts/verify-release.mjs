import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const version = JSON.parse(readFileSync('package.json')).version
const dir = process.argv.find((x) => x.startsWith('--dir='))?.slice(6) || 'packages/v' + version
const path = (name) => join(dir, name)
const file = (name) => readFileSync(path(name))
const unzip = (zip, entry) => execFileSync('unzip', ['-p', zip, entry])
const entries = (zip) => execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n').sort()
const artifacts = ['Youyu.apk', 'Youyu.scriptable', 'Youyu.js', 'Youyu-web.zip']
const expected = artifacts.map(
  (name) => createHash('sha256').update(file(name)).digest('hex') + '  ' + name,
)
assert.equal(file('SHA256SUMS').toString().trim(), expected.join('\n'), 'Check package hashes')
for (const name of ['Youyu.scriptable', 'Youyu.js']) {
  assert.ok(file(name).equals(readFileSync('release/' + name)), name + ' differs from this build')
}
assert.equal(JSON.parse(file('Youyu.scriptable')).script, file('Youyu.js').toString())
const web = path('Youyu-web.zip')
assert.deepEqual(entries(web), readdirSync('dist').sort())
for (const item of entries(web)) {
  assert.ok(unzip(web, item).equals(readFileSync('dist/' + item)), item)
}
const apk = path('Youyu.apk')
const list = entries(apk).filter((name) => !name.startsWith('META-INF/'))
assert.ok(unzip(apk, 'assets/index.html').equals(readFileSync('build/assets/index.html')))
console.log('Verified SHA-256, Scriptable, static web files and embedded Android page.')
if (process.argv.includes('--android')) {
  const tools = process.env.SDK_TOOLS
  assert.ok(tools && existsSync(tools), 'Set SDK_TOOLS first')
  const compiled = 'build/Youyu-unsigned.apk'
  assert.deepEqual(list, entries(compiled))
  for (const item of list) {
    assert.ok(unzip(apk, item).equals(unzip(compiled, item)), item + ' differs')
  }
  const signature = execFileSync(
    'java',
    ['-jar', join(tools, 'lib/apksigner.jar'), 'verify', '--print-certs', apk],
    { encoding: 'utf8' },
  )
  assert.match(
    signature,
    /certificate SHA-256 digest: 6c5d8f6363160ad89d04bc4ad44758925f056a34e0628593d2b35b1f2835efc5/,
  )
  const badging = execFileSync(join(tools, 'aapt2'), ['dump', 'badging', apk], { encoding: 'utf8' })
  assert.ok(
    badging.includes("name='app.youyu.pocket'") && badging.includes("versionName='" + version + "'"),
    'Unexpected package or version',
  )
  const permissions = execFileSync(join(tools, 'aapt2'), ['dump', 'permissions', apk], { encoding: 'utf8' })
  assert.doesNotMatch(permissions, /uses-permission/)
  execFileSync(join(tools, 'zipalign'), ['-c', '4', apk])
  console.log(
    'Verified all Android payload entries, APK signature, certificate, declared permissions and alignment.',
  )
}
