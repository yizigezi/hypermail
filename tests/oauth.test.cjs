const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

function loadClass(relativePath, className) {
  const file = path.join(__dirname, '..', relativePath)
  const source = fs.readFileSync(file, 'utf8')
    .replace(/^export const credentialProvider = new CredentialProvider\(\)\s*$/m, '')
    .replace('export class ' + className, 'class ' + className)
  const sandbox = { module: { exports: {} } }
  vm.runInNewContext(source + '\nmodule.exports = { ' + className + ' }', sandbox, { filename: file })
  return sandbox.module.exports[className]
}

const DeviceCodeAuth = loadClass('src/services/oauth/device-code.js', 'DeviceCodeAuth')
const TokenManager = loadClass('src/services/oauth/token-manager.js', 'TokenManager')
const EncryptedTokenStore = loadClass('src/services/oauth/token-store.js', 'EncryptedTokenStore')
const CredentialProvider = loadClass('src/services/oauth/credential-provider.js', 'CredentialProvider')

const config = {
  clientId: 'test-client-id',
  oauthBaseUrl: 'https://login.example.test/oauth2/v2.0',
  scopes: ['openid', 'offline_access', 'mail.read']
}

function normalize(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value))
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

function createVaultProvider() {
  let saved = null
  let password = null
  return {
    async exists() { return saved !== null },
    async load(candidate) {
      if (!saved) return null
      if (candidate !== password) {
        const error = new Error('Vault password incorrect')
        error.code = 'CREDENTIAL_OPERATION_FAILED'
        throw error
      }
      return JSON.parse(JSON.stringify(saved))
    },
    async store(candidate, value) {
      password = candidate
      saved = JSON.parse(JSON.stringify(value))
    },
    async remove() {
      saved = null
      password = null
    }
  }
}

async function testEncryptedTokenStoreLifecycle() {
  const provider = createVaultProvider()
  const store = new EncryptedTokenStore(provider)
  assert.equal(await store.exists(), false)
  assert.deepEqual(normalize(await store.unlock('12345678')), {
    version: 1,
    refreshToken: '',
    scope: ''
  })
  assert.equal(await store.exists(), true)

  const tokens = { refreshToken: 'refresh-test', scope: 'mail.read' }
  await store.save(tokens)
  assert.deepEqual(normalize(await store.load()), {
    version: 1,
    refreshToken: 'refresh-test',
    scope: 'mail.read'
  })

  await store.clear()
  assert.equal(await store.exists(), true)
  assert.deepEqual(normalize(await store.load()), {
    version: 1,
    refreshToken: '',
    scope: ''
  })
  store.lock()
  await assert.rejects(store.load(), error => error.code === 'TOKEN_STORE_LOCKED')
  await assert.rejects(store.unlock('wrong-pin'), error => error.code === 'CREDENTIAL_OPERATION_FAILED')
  await assert.rejects(store.load(), error => error.code === 'TOKEN_STORE_LOCKED')
}

async function testCredentialProviderBridge() {
  let nextId = 1
  const jobs = new Map()
  const api = {
    submit(operation, password, data) {
      const id = nextId++
      let result
      if (operation === 'exists') result = { ok: true, data: '1' }
      else if (operation === 'load') result = { ok: true, data: '{"version":1,"refreshToken":"secret"}' }
      else if (operation === 'store') result = { ok: true }
      else if (operation === 'delete') result = { ok: false, error: 'operation failed' }
      jobs.set(id, result)
      return id
    },
    poll(id) {
      const result = jobs.get(id)
      jobs.delete(id)
      return result
    }
  }
  const provider = new CredentialProvider(api)
  assert.equal(await provider.exists(), true)
  assert.deepEqual(normalize(await provider.load('12345678')), {
    version: 1,
    refreshToken: 'secret'
  })
  await provider.store('12345678', { refreshToken: 'secret' })
  await assert.rejects(provider.remove(), error => error.code === 'CREDENTIAL_OPERATION_FAILED')

  const unavailable = new CredentialProvider({})
  await assert.rejects(unavailable.exists(), error => error.code === 'CREDENTIAL_UNAVAILABLE')
}

async function testTokenManagerPreservesEmptyVault() {
  const store = new EncryptedTokenStore(createVaultProvider())
  const manager = new TokenManager({}, store, () => 1000)
  assert.equal((await manager.restore('12345678')).isSignedIn, false)
  assert.equal((await manager.restore()).isSignedIn, false)
  assert.equal(await manager.hasVault(), true)
  await manager.signOut()
  assert.equal(await manager.hasVault(), true)
  assert.equal((await manager.restore()).isSignedIn, false)
}

async function testStorageModuleUnavailableFailsClosed() {
  const provider = new CredentialProvider({})
  await assert.rejects(provider.exists(), error =>
    error.code === 'CREDENTIAL_UNAVAILABLE' && !error.message.includes('plaintext'))
}

async function main() {
  await testDeviceAuthorizationAndRefreshRequests()
  await testDeviceCodeErrors()
  await testTokenPersistenceAndRefresh()
  await testRevokedRefreshTokenSignsOut()
  await testEncryptedTokenStoreLifecycle()
  await testCredentialProviderBridge()
  await testTokenManagerPreservesEmptyVault()
  await testStorageModuleUnavailableFailsClosed()
  console.log('OAuth service tests passed')
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
