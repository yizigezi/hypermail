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
const PersistentTokenStore = loadClass('src/services/oauth/token-store.js', 'PersistentTokenStore')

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

async function testPromiseStorageTokenStore() {
  const values = {}
  const calls = []
  const storageModule = {
    default: {
      async getStorage(key) {
        calls.push(['get', key])
        return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null
      },
      async setStorage(key, value) {
        calls.push(['set', key])
        values[key] = value
      },
      async deleteStorage(key) {
        calls.push(['delete', key])
        delete values[key]
      }
    }
  }
  const store = new PersistentTokenStore(storageModule, 'hypermail.tokens')
  assert.equal(await store.load(), null)
  const tokens = { refreshToken: 'refresh-test', scope: 'mail.read' }
  await store.save(tokens)
  assert.deepEqual(JSON.parse(JSON.stringify(await store.load())), tokens)
  assert.deepEqual(calls, [
    ['get', 'hypermail.tokens'],
    ['set', 'hypermail.tokens'],
    ['get', 'hypermail.tokens']
  ])
  await store.clear()
  assert.equal(await store.load(), null)
  assert.equal(calls[calls.length - 2][0], 'delete')
  assert.equal(calls[calls.length - 1][0], 'get')
}

async function testCallbackStorageTokenStore() {
  const values = {}
  const storageModule = {
    get({ key, success }) {
      success(Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null)
    },
    set({ key, value, success }) {
      values[key] = value
      success()
    },
    delete({ key, success }) {
      delete values[key]
      success()
    }
  }
  const store = new PersistentTokenStore(storageModule, 'hypermail.tokens')
  const tokens = { refreshToken: 'refresh-callback', scope: 'mail.read' }
  await store.save(tokens)
  assert.deepEqual(JSON.parse(JSON.stringify(await store.load())), tokens)
  await store.clear()
  assert.equal(await store.load(), null)
}

async function testTokenStorageFailures() {
  const readFailure = new PersistentTokenStore({
    async getStorage() { throw new Error('storage unavailable') },
    async setStorage() {}
  })
  await assert.rejects(readFailure.load(), error => error.code === 'TOKEN_STORE_READ_FAILED')

  const writeFailure = new PersistentTokenStore({
    async getStorage() { return null },
    async setStorage() { throw new Error('write failed') }
  })
  await assert.rejects(writeFailure.save({ refreshToken: 'not-logged' }),
    error => error.code === 'TOKEN_STORE_WRITE_FAILED' && !error.message.includes('not-logged'))

  const callbackFailure = new PersistentTokenStore({
    get({ fail }) { fail('not-logged', 'permission-denied') },
    set() {}
  })
  await assert.rejects(callbackFailure.load(), error => error.code === 'TOKEN_STORE_READ_FAILED')

  const unsupportedStorage = new PersistentTokenStore({})
  await assert.rejects(unsupportedStorage.load(), error => error.code === 'TOKEN_STORE_UNAVAILABLE')

  const corruptStorage = new PersistentTokenStore({
    async getStorage() { return '{invalid' },
    async setStorage() {}
  })
  await assert.rejects(corruptStorage.load(), error => error.code === 'TOKEN_STORE_CORRUPT')
}

async function main() {
  await testDeviceAuthorizationAndRefreshRequests()
  await testDeviceCodeErrors()
  await testTokenPersistenceAndRefresh()
  await testRevokedRefreshTokenSignsOut()
  await testPromiseStorageTokenStore()
  await testCallbackStorageTokenStore()
  await testTokenStorageFailures()
  console.log('OAuth service tests passed')
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
