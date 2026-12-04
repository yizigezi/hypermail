const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const source = fs.readFileSync(path.join(__dirname, '../src/pages/index/index.vue'), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)
assert.ok(script, 'Home page must expose its Vue script')

const executable = script[1]
  .replace(/^import .*$/gm, '')
  .replace('export default {', 'module.exports = {')
const calls = { hasVault: 0, restore: 0 }
const sandbox = {
  module: { exports: {} },
  logger: { warn() {} },
  tokenManager: {
    async hasVault() {
      calls.hasVault++
      if (calls.hasVault === 1) throw new Error('native module is not packaged')
      return false
    },
    async restore() {
      calls.restore++
      throw new Error('restore must not run while the vault is locked')
    }
  }
}
vm.runInNewContext(executable, sandbox, { filename: 'index.vue' })

const component = sandbox.module.exports
const state = Object.assign(component.data(), component.methods, { _destroyed: false })

async function main() {
  await state.prepareVault()
  assert.equal(state.vaultStep, 'error')
  assert.match(state.vaultStatus, /libjsapi_hypercredential\.so/)
  assert.equal(state.vaultBusy, false)

  await state.retryVaultDetection()
  assert.equal(state.vaultStep, 'setup')
  assert.equal(state.vaultExists, false)

  state.vaultUnlocked = false
  await state.onShow()
  assert.equal(calls.restore, 0, 'page resume must not restore credentials without an unlocked vault')
  assert.match(source, /重新检测凭证模块/)
  console.log('Vault gate recovery tests passed')
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
