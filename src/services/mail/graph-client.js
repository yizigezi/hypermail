/** Microsoft Graph client skeleton. Token persistence and refresh are intentionally not implemented yet. */
export class GraphClient {
  constructor(request, baseUrl, tokenProvider) {
    this.request = request
    this.baseUrl = baseUrl
    this.tokenProvider = tokenProvider
  }

  async get(path) { return this._request('GET', path) }
  async post(path, body) { return this._request('POST', path, body) }

  async _request(method, path, body) {
    const token = await this.tokenProvider.getAccessToken()
    return this.request({
      method,
      url: this.baseUrl + (path.charAt(0) === '/' ? path : '/' + path),
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
  }
}
