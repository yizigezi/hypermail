function tokenStoreError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

/** Encrypts OAuth refresh credentials with the native password-protected vault. */
export class EncryptedTokenStore {
  constructor(provider) {
    this.provider = provider || null
    this.providerPromise = null
    this.password = ''
  }

  async exists() {
    return (await this._getProvider()).exists()
  }

  async unlock(password) {
    this.password = ''
    if (typeof password !== 'string' || password.length < 8 || password.length > 32) {
      throw tokenStoreError('TOKEN_STORE_INVALID_PASSWORD', 'Vault password must be 8 to 32 characters')
    }

    const provider = await this._getProvider()
    let stored = null
    if (await provider.exists()) {
      stored = await provider.load(password)
    } else {
      await provider.store(password, { version: 1, refreshToken: '', scope: '' })
      stored = { version: 1, refreshToken: '', scope: '' }
    }
    if (stored !== null && (!stored || typeof stored !== 'object' || stored.version !== 1)) {
      throw tokenStoreError('TOKEN_STORE_CORRUPT', 'Stored OAuth token data is unreadable')
    }
    this.password = password
    return stored
  }

  async load() {
    if (!this.password) {
      throw tokenStoreError('TOKEN_STORE_LOCKED', 'OAuth credential vault is locked')
    }
    const stored = await (await this._getProvider()).load(this.password)
    if (stored !== null && (!stored || typeof stored !== 'object' || stored.version !== 1)) {
      throw tokenStoreError('TOKEN_STORE_CORRUPT', 'Stored OAuth token data is unreadable')
    }
    return stored
  }

  async save(tokens) {
    if (!this.password) {
      throw tokenStoreError('TOKEN_STORE_LOCKED', 'OAuth credential vault is locked')
    }
    await (await this._getProvider()).store(this.password, {
      version: 1,
      refreshToken: tokens.refreshToken,
      scope: tokens.scope || ''
    })
  }

  async clear() {
    if (!this.password) {
      throw tokenStoreError('TOKEN_STORE_LOCKED', 'OAuth credential vault is locked')
    }
    await (await this._getProvider()).store(this.password, {
      version: 1,
      refreshToken: '',
      scope: ''
    })
  }

  lock() {
    this.password = ''
  }

  async _getProvider() {
    if (this.provider) return this.provider
    if (!this.providerPromise) {
      this.providerPromise = import('./credential-provider.js').then(module =>
        module.credentialProvider || module.default)
    }
    try {
      this.provider = await this.providerPromise
    } catch (error) {
      throw tokenStoreError('TOKEN_STORE_UNAVAILABLE', 'Encrypted credential storage is unavailable')
    }
    if (!this.provider) {
      throw tokenStoreError('TOKEN_STORE_UNAVAILABLE', 'Encrypted credential storage is unavailable')
    }
    return this.provider
  }
}
