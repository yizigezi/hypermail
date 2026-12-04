const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const workflow = fs.readFileSync(path.join(root, '.github/workflows/build.yml'), 'utf8')
const tokenStore = fs.readFileSync(path.join(root, 'src/services/oauth/token-store.js'), 'utf8')
const filesystemAdapter = fs.readFileSync(path.join(root, 'src/utils/FileSystem/FileSystem.js'), 'utf8')
const nativeBuild = workflow.indexOf('bash native/build-credential-plugin-armv7.sh')
const appBuild = workflow.indexOf('run: npm run build:prod')
assert.notEqual(nativeBuild, -1, 'CI must build the encrypted credential JSAPI')
assert.ok(appBuild > nativeBuild, 'CI must build the native JSAPI before packaging the app')
assert.match(filesystemAdapter, /import\('fs'\)/, 'HyperFile fs adapter must use its dynamic native module')
assert.match(tokenStore, /credentialProvider/, 'OAuth token persistence must use the encrypted provider')
assert.doesNotMatch(tokenStore, /import\(['"]fs['"]\)|writeFile\(/, 'OAuth tokens must not use plaintext filesystem persistence')

const filesystemPlugin = fs.readFileSync(path.join(root, 'libs/libjsapi_fs.so'))
assert.equal(filesystemPlugin.toString('ascii', 0, 4), '\x7fELF')
assert.equal(filesystemPlugin[4], 1, 'HyperFile fs plugin must use ELF32')
assert.equal(filesystemPlugin[5], 1, 'HyperFile fs plugin must be little-endian')
assert.equal(filesystemPlugin.readUInt16LE(18), 40, 'HyperFile fs plugin must target ARM')
assert.ok((filesystemPlugin.readUInt32LE(36) & 0x400) !== 0, 'HyperFile fs plugin must use the ARM hard-float ABI')

if (process.argv.length > 2) {
  const credentialPluginPath = path.join(root, 'libs/libjsapi_hypercredential.so')
  const credentialPlugin = fs.readFileSync(credentialPluginPath)
  assert.equal(credentialPlugin.toString('ascii', 0, 4), '\x7fELF')
  assert.equal(credentialPlugin[4], 1, 'Credential JSAPI must use ELF32')
  assert.equal(credentialPlugin[5], 1, 'Credential JSAPI must be little-endian')
  assert.equal(credentialPlugin.readUInt16LE(18), 40, 'Credential JSAPI must target ARM')
  assert.ok((credentialPlugin.readUInt32LE(36) & 0x400) !== 0, 'Credential JSAPI must use ARM hard-float ABI')

  for (const archive of process.argv.slice(2)) {
    const entries = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' })
      .split(/\r?\n/)
      .filter(Boolean)
    for (const name of ['libjsapi_fs.so', 'libjsapi_hypercredential.so']) {
      assert.ok(
        entries.some(entry => entry === 'libs/' + name || entry.endsWith('/libs/' + name)),
        archive + ' must package libs/' + name
      )
    }
  }
}

console.log('Runtime plugin packaging checks passed')
