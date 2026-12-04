const REFRESH_SKEW_MS = 60000

function payloadOf(response) {
  if (response && Object.prototype.hasOwnProperty.call(response, 'data')) return response.data
  return response
}

function authError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

function validStoredTokens(tokens) {
  return tokens && typeof tokens.refreshToken === 'string'
    && (tokens.version === undefined || tokens.version === 1)
}

/** Owns OAuth token lifecycle; persistence is injected through a token-store boundary. */
export class TokenManager {
  constructor(deviceCodeAuth, tokenStore, clock) {
    this.deviceCodeAuth = deviceCodeAuth
    this.tokenStore = tokenStore
    this.clock = clock || Date.now
    this.tokens = null
    this.refreshPromise = null
  }

  async restore(password) {
    const stored = typeof password === 'string'
      ? await this.tokenStore.unlock(password)
      : await this.tokenStore.load()
    if (!stored) {
      this.tokens = null
      return this.getStatus()
    }
    if (!validStoredTokens(stored)) {
      await this.tokenStore.clear()
      this.tokens = null
      return this.getStatus()
    }
    if (this.tokens && this.tokens.refreshToken === stored.refreshToken
      && this.tokens.accessToken && this.tokens.expiresAt > this.clock() + REFRESH_SKEW_MS) {
      return this.getStatus()
    }
    this.tokens = {
      accessToken: '',
      refreshToken: stored.refreshToken,
      expiresAt: 0,
      tokenType: stored.tokenType || 'Bearer',
      scope: stored.scope || ''
    }
    return this.getStatus()
  }

  async acceptTokenResponse(response) {
    const payload = payloadOf(response)
    if (!payload || typeof payload !== 'object') {
      throw authError('INVALID_TOKEN_RESPONSE', 'Microsoft returned an invalid token response')
    }
    const expiresIn = Number(payload.expires_in)
    const refreshToken = payload.refresh_token
      || (this.tokens && this.tokens.refreshToken)
    if (typeof payload.access_token !== 'string' || !payload.access_token
      || typeof refreshToken !== 'string' || !refreshToken || !Number.isFinite(expiresIn) || expiresIn <= 0) {
      throw authError('INVALID_TOKEN_RESPONSE', 'Microsoft token response is missing required fields')
    }
    const nextTokens = {
      accessToken: payload.access_token,
      refreshToken,
      expiresAt: this.clock() + expiresIn * 1000,
      tokenType: payload.token_type || 'Bearer',
      scope: payload.scope || ''
    }
    await this.tokenStore.save({
      refreshToken: nextTokens.refreshToken,
      scope: nextTokens.scope
    })
    this.tokens = nextTokens
    return this.getStatus()
  }

  async getAccessToken() {
    if (!this.tokens || !this.tokens.refreshToken) {
      throw authError('NOT_SIGNED_IN', 'Microsoft account is not signed in')
    }
    if (this.tokens.accessToken && this.tokens.expiresAt > this.clock() + REFRESH_SKEW_MS) {
      return this.tokens.accessToken
    }
    await this._refresh()
    if (!this.tokens || !this.tokens.accessToken) {
      throw authError('NOT_SIGNED_IN', 'Microsoft account is not signed in')
    }
    return this.tokens.accessToken
  }

  async refreshNow() {
    if (!this.tokens || !this.tokens.refreshToken) {
      throw authError('NOT_SIGNED_IN', 'Microsoft account is not signed in')
    }
    await this._refresh()
    return this.getStatus()
  }

  async signOut() {
    try {
      if (this.refreshPromise) {
        try { await this.refreshPromise } catch (error) {}
      }
      await this.tokenStore.clear()
    } finally {
      this.tokens = null
      this.refreshPromise = null
    }
    return this.getStatus()
  }

  async hasVault() {
    return this.tokenStore.exists()
  }

  lock() {
    this.tokens = null
    this.refreshPromise = null
    if (typeof this.tokenStore.lock === 'function') this.tokenStore.lock()
  }

  getStatus() {
    return {
      isSignedIn: !!(this.tokens && this.tokens.refreshToken),
      expiresAt: this.tokens ? Number(this.tokens.expiresAt) : 0
    }
  }

  async _refresh() {
    if (this.refreshPromise) return this.refreshPromise
    const current = this.tokens
    this.refreshPromise = this._performRefresh(current)
    try {
      await this.refreshPromise
    } finally {
      this.refreshPromise = null
    }
  }

  async _performRefresh(current) {
    try {
      const response = await this.deviceCodeAuth.refresh(current.refreshToken)
      await this.acceptTokenResponse(response)
    } catch (error) {
      if (error && error.code === 'invalid_grant') {
        try {
          await this.tokenStore.clear()
        } finally {
          this.tokens = null
        }
        throw authError('NOT_SIGNED_IN', 'Microsoft sign-in expired; sign in again')
      }
      throw error
    }
  }
}
