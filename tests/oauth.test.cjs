const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

function loadClass(relativePath, className) {
  const file = path.join(__dirname, '..', relativePath)
  const source = fs.readFileSync(file, 'utf8')
    .replace('export class ' + className, 'class ' + className)
  const sandbox = { module: { exports: {} } }
  vm.runInNewContext(source + '\nmodule.exports = { ' + className + ' }', sandbox, { filename: file })
  return sandbox.module.exports[className]
}

const DeviceCodeAuth = loadClass('src/services/oauth/device-code.js', 'DeviceCodeAuth')
const TokenManager = loadClass('src/services/oauth/token-manager.js', 'TokenManager')
const FileTokenStore = loadClass('src/services/oauth/token-store.js', 'FileTokenStore')

const config = {
  clientId: 'test-client-id',
  oauthBaseUrl: 'https://login.example.test/oauth2/v2.0',
  scopes: ['openid', 'offline_access', 'mail.read']
}

async function testDeviceAuthorizationAndRefreshRequests() {
  const calls = []
  const request = async options => {
    calls.push(options)
    if (options.url.endsWith('/devicecode')) {
      return { data: { device_code: 'device-test', user_code: 'ABCD-EFGH', verification_uri: 'https://login.example.test' } }
    }
    return { data: { access_token: 'access-test', refresh_token: 'refresh-test', expires_in: 3600 } }
  }
  const auth = new DeviceCodeAuth(request, config)
  const device = await auth.begin()
  await auth.poll(device.device_code)
  await auth.refresh('refresh-test')

  assert.equal(calls[0].url, config.oauthBaseUrl + '/devicecode')
  assert.equal(calls[0].headers['Content-Type'], 'application/x-www-form-urlencoded')
  assert.equal(calls[0].body.client_id, config.clientId)
  assert.equal(calls[1].body.grant_type, 'urn:ietf:params:oauth:grant-type:device_code')
  assert.equal(calls[2].body.grant_type, 'refresh_token')
  assert.equal(calls[2].body.refresh_token, 'refresh-test')
}

async function testDeviceCodeErrors() {
  const auth = new DeviceCodeAuth(async () => {
    const error = new Error('HTTP response')
    error.data = { error: 'authorization_pending', error_description: 'not logged' }
    throw error
  }, config)
  await assert.rejects(auth.poll('device-test'), error => error.code === 'authorization_pending')
}

async function testTokenPersistenceAndRefresh() {
  let saved = null
  let now = 1000000
  let refreshCount = 0
  const store = {
    async load() { return saved },
    async save(tokens) { saved = JSON.parse(JSON.stringify(tokens)) },
    async clear() { saved = null }
  }
  const auth = {
    async refresh() {
      refreshCount++
      await new Promise(resolve => setTimeout(resolve, 5))
      return {
        access_token: 'access-next',
        refresh_token: 'refresh-next',
        expires_in: 3600
      }
    }
  }
  const manager = new TokenManager(auth, store, () => now)
  assert.equal((await manager.restore()).isSignedIn, false)
  await manager.acceptTokenResponse({
    access_token: 'access-initial',
    refresh_token: 'refresh-initial',
    expires_in: 1
  })
  assert.equal(saved.refreshToken, 'refresh-initial')
  assert.equal(Object.prototype.hasOwnProperty.call(saved, 'accessToken'), false)
  assert.equal((await manager.restore()).isSignedIn, true)

  now += 500
  const accessTokens = await Promise.all([manager.getAccessToken(), manager.getAccessToken()])
  assert.deepEqual(accessTokens, ['access-next', 'access-next'])
  assert.equal(refreshCount, 1)
  assert.equal(saved.refreshToken, 'refresh-next')

  await manager.signOut()
  assert.equal(saved, null)
  assert.equal(manager.getStatus().isSignedIn, false)
}

async function testRevokedRefreshTokenSignsOut() {
  let saved = {
    accessToken: 'access-old',
    refreshToken: 'refresh-old',
    expiresAt: 0
  }
  const manager = new TokenManager({
    async refresh() {
      const error = new Error('invalid_grant')
      error.code = 'invalid_grant'
      throw error
    }
  }, {
    async load() { return saved },
    async save(tokens) { saved = tokens },
    async clear() { saved = null }
  }, () => 1000)
  await manager.restore()
  await assert.rejects(manager.getAccessToken(), error => error.code === 'NOT_SIGNED_IN')
  assert.equal(saved, null)
  assert.equal(manager.getStatus().isSignedIn, false)
}

async function testFileTokenStore() {
  const files = {}
  const fsModule = {
    async exists(file) { return Object.prototype.hasOwnProperty.call(files, file) },
    async mkdir() {},
    async readFile(file) { return files[file] },
    async writeFile(file, value) { files[file] = value },
    async unlink(file) { delete files[file] }
  }
  const store = new FileTokenStore(fsModule, '/data/oauth-tokens.json')
  assert.equal(await store.load(), null)
  const tokens = { refreshToken: 'refresh-test', scope: 'mail.read' }
  await store.save(tokens)
  assert.deepEqual(JSON.parse(JSON.stringify(await store.load())), tokens)
  await store.clear()
  assert.equal(await store.load(), null)

  const failingStore = new FileTokenStore({
    async exists() { return true },
    async mkdir() {},
    async readFile() { throw new Error('permission denied') },
    async writeFile() {},
    async unlink() {}
  }, '/data/oauth-tokens.json')
  await assert.rejects(failingStore.load(), error => error.code === 'TOKEN_STORE_READ_FAILED')
}

async function main() {
  await testDeviceAuthorizationAndRefreshRequests()
  await testDeviceCodeErrors()
  await testTokenPersistenceAndRefresh()
  await testRevokedRefreshTokenSignsOut()
  await testFileTokenStore()
  console.log('OAuth service tests passed')
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
