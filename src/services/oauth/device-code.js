/** OAuth Device Authorization Grant helpers; transport is injected for testability. */
export class DeviceCodeAuth {
  constructor(request, config) { this.request = request; this.config = config }

  async begin() {
    const body = {
      client_id: this.config.clientId,
      scope: this.config.scopes.join(' ')
    }
    return this.request({
      method: 'POST',
      url: this.config.oauthBaseUrl + '/devicecode',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: this._formEncode(body)
    })
  }

  async poll(deviceCode, intervalSeconds) {
    const body = {
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      client_id: this.config.clientId,
      device_code: deviceCode
    }
    return this.request({
      method: 'POST',
      url: this.config.oauthBaseUrl + '/token',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: this._formEncode(body),
      intervalSeconds: intervalSeconds || 5
    })
  }

  _formEncode(values) {
    return Object.keys(values).map(key => encodeURIComponent(key) + '=' + encodeURIComponent(values[key])).join('&')
  }
}
