function diagnosticLog(...args) {
  try {
    if (typeof globalThis !== 'undefined' && typeof globalThis.__hypermailLog === 'function') {
      globalThis.__hypermailLog('warn', '[OAuth]', ...args)
    }
  } catch (error) {}
}

function payloadOf(response) {
  if (response && Object.prototype.hasOwnProperty.call(response, 'data')) return response.data
  return response
}

function oauthError(error) {
  const body = error && error.data
  const code = body && typeof body.error === 'string' ? body.error : ''
  const wrapped = new Error(code || 'Microsoft OAuth request failed')
  wrapped.code = code || (error && error.code) || 'OAUTH_REQUEST_FAILED'
  return wrapped
}

/** Microsoft OAuth Device Authorization Grant; all network access is injected. */
export class DeviceCodeAuth {
  constructor(request, config) {
    this.request = request
    this.config = config
  }

  async begin() {
    this._assertConfigured()
    const body = await this._postForm('/devicecode', {
      client_id: this.config.clientId,
      scope: this.config.scopes.join(' ')
    })
    if (!body || !body.device_code || !body.user_code || !body.verification_uri) {
      throw new Error('Microsoft returned an invalid device authorization response')
    }
    return body
  }

  async poll(deviceCode) {
    this._assertConfigured()
    return this._postForm('/token', {
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      client_id: this.config.clientId,
      device_code: deviceCode
    })
  }

  async refresh(refreshToken) {
    this._assertConfigured()
    return this._postForm('/token', {
      grant_type: 'refresh_token',
      client_id: this.config.clientId,
      refresh_token: refreshToken,
      scope: this.config.scopes.join(' ')
    })
  }

  _assertConfigured() {
    if (!this.config.clientId || this.config.clientId === 'YOUR_ENTRA_APP_CLIENT_ID') {
      throw new Error('Configure MICROSOFT_CLIENT_ID in src/config/mail.js before signing in')
    }
  }

  async _postForm(path, body) {
    try {
      const response = await this.request({
        method: 'POST',
        url: this.config.oauthBaseUrl + path,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body
      })
      const payload = payloadOf(response)
      if (!payload || typeof payload !== 'object') {
        throw new Error('Microsoft returned an invalid OAuth response')
      }
      if (payload.error) {
        const error = new Error(payload.error)
        error.code = payload.error
        throw error
      }
      return payload
    } catch (error) {
      const body = error && error.data && typeof error.data === 'object' ? error.data : {}
      diagnosticLog(
        'request failed',
        path,
        'code=' + (body.error || (error && error.code) || 'OAUTH_REQUEST_FAILED'),
        'status=' + ((error && error.statusCode) || ''),
        body.error_description || ''
      )
      throw oauthError(error)
    }
  }
}
