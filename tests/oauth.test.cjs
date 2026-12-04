const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

function loadClass(relativePath, className) {
  const file = path.join(__dirname, '..', relativePath)
  const source = fs.readFileSync(file, 'utf8').replace('export class ' + className, 'class ' + className)
  const sandbox = { module: { exports: {} } }
  vm.runInNewContext(source + '\nmodule.exports = { ' + className + ' }', sandbox, { filename: file })
  return sandbox.module.exports[className]
}

const DeviceCodeAuth = loadClass('src/services/oauth/device-code.js', 'DeviceCodeAuth')
const TokenManager = loadClass('src/services/oauth/token-manager.js', 'TokenManager')
const EncryptedTokenStore = loadClass('src/services/oauth/token-store.js', 'EncryptedTokenStore')
const config = {
  clientId: 'test-client-id',
  oauthBaseUrl: 'https://login.example.test/oauth2/v2.0',
  scopes: ['openid', 'offline_access', 'https://graph.microsoft.com/Mail.Read', 'https://graph.microsoft.com/Mail.Send']
}

async function testDeviceAuthorizationAndRefreshRequests() {
  const calls = []
  const request = async options => {
    calls.push(options)
    if (options.url.endsWith('/devicecode')) return { data: { device_code: 'device-test', user_code: 'ABCD-EFGH', verification_uri: 'https://login.example.test' } }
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
  assert.match(calls[0].body.scope, /Mail.Send/)
}

async function testDeviceCodeErrors() {
  const auth = new DeviceCodeAuth(async () => {
    const error = new Error('HTTP response')
    error.data = { error: 'authorization_pending', error_description: 'not logged' }
    throw error
  }, config)
  await assert.rejects(auth.poll('device-test'), error => error.code === 'authorization_pending')
}

async function testEncryptedTokenStore() {
  let stored = null
  const provider = {
    async exists() { return stored !== null },
    async load(password) {
      if (stored === null) return null
      if (password !== '12345678') throw new Error('wrong password')
      return JSON.parse(JSON.stringify(stored))
    },
    async store(password, value) {
      if (password !== '12345678') throw new Error('wrong password')
      stored = JSON.parse(JSON.stringify(value))
    },
    async remove() { stored = null }
  }
  const store = new EncryptedTokenStore(provider)
  assert.equal(await store.exists(), false)
  await assert.rejects(store.unlock('123'), error => error.code === 'TOKEN_STORE_INVALID_PASSWORD')
  assert.equal(await store.unlock('12345678'), null)
  await store.save({ refreshToken: 'refresh-test', scope: 'Mail.Read Mail.Send' })
  assert.equal((await store.load()).refreshToken, 'refresh-test')
  assert.equal(stored.version, 1)
  store.lock()
  await assert.rejects(store.load(), error => error.code === 'TOKEN_STORE_LOCKED')
  await store.unlock('12345678')
  assert.equal((await store.load()).scope, 'Mail.Read Mail.Send')
  await store.clear()
  assert.equal(await store.exists(), false)
}

async function testTokenPersistenceAndRefresh() {
  let saved = null, now = 1000000, refreshCount = 0
  const store = {
    async load() { return saved },
    async save(tokens) { saved = JSON.parse(JSON.stringify(tokens)) },
    async clear() { saved = null }
  }
  const auth = {
    async refresh() {
      refreshCount++
      await new Promise(resolve => setTimeout(resolve, 5))
      return { access_token: 'access-next', refresh_token: 'refresh-next', expires_in: 3600 }
    }
  }
  const manager = new TokenManager(auth, store, () => now)
  assert.equal((await manager.restore()).isSignedIn, false)
  await manager.acceptTokenResponse({ access_token: 'access-initial', refresh_token: 'refresh-initial', expires_in: 1 })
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
  let saved = { refreshToken: 'refresh-old', scope: 'Mail.Read' }
  const manager = new TokenManager({
    async refresh() { const error = new Error('invalid_grant'); error.code = 'invalid_grant'; throw error }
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

async function main() {
  await testDeviceAuthorizationAndRefreshRequests()
  await testDeviceCodeErrors()
  await testEncryptedTokenStore()
  await testTokenPersistenceAndRefresh()
  await testRevokedRefreshTokenSignsOut()
  console.log('OAuth service tests passed')
}
main().catch(error => { console.error(error); process.exitCode = 1 })
