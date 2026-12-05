const DEFAULT_TIMEOUT_MS = 10000
const SUPPORTED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']

function diagnosticLog(level, message, details) {
  try {
    if (typeof globalThis !== 'undefined' && typeof globalThis.__hypermailLog === 'function') {
      globalThis.__hypermailLog(level, '[HTTP]', message, details || '')
    }
  } catch (error) {}
}

function safeUrl(url) {
  return String(url || '').split('?')[0].split('#')[0]
}

function hasHeader(headers, name) {
  const expected = name.toLowerCase()
  return Object.keys(headers).some(key => key.toLowerCase() === expected)
}

function encodeForm(values) {
  return Object.keys(values).map(key => {
    const value = values[key] == null ? '' : String(values[key])
    return encodeURIComponent(key) + '=' + encodeURIComponent(value)
  }).join('&')
}

function prepareBody(body, headers) {
  if (body === undefined || body === null) return undefined
  if (typeof body === 'string') return body
  if (typeof body !== 'object') throw new TypeError('Falcon request body must be a string or object')

  const contentType = Object.keys(headers).reduce((value, key) => {
    return key.toLowerCase() === 'content-type' ? headers[key] : value
  }, '')
  if (String(contentType).toLowerCase().indexOf('application/x-www-form-urlencoded') === 0) {
    return encodeForm(body)
  }
  if (!hasHeader(headers, 'content-type')) headers['Content-Type'] = 'application/json'
  return JSON.stringify(body)
}

function makeError(message, code) {
  const error = new Error(message)
  error.code = code
  return error
}

function responseData(rawData, headers) {
  if (typeof rawData !== 'string') return rawData
  const contentType = Object.keys(headers).reduce((value, key) => {
    return key.toLowerCase() === 'content-type' ? headers[key] : value
  }, '')
  if (!/(?:application\/json|[+]json)(?:\s*;|$)/i.test(String(contentType))) return rawData
  try { return JSON.parse(rawData) } catch (err) { return rawData }
}

function normalizeResponse(response) {
  if (!response || typeof response !== 'object') {
    throw makeError('Falcon HTTP returned an invalid response', 'EPROTO')
  }
  const statusCode = Number(response.status)
  if (!Number.isInteger(statusCode) || statusCode < 100) {
    throw makeError('Falcon HTTP returned an invalid status code', 'EPROTO')
  }
  const headers = response.headers && typeof response.headers === 'object' ? response.headers : {}
  const rawData = response.body == null ? '' : response.body
  const result = {
    statusCode,
    headers,
    data: responseData(rawData, headers),
    rawData
  }
  if (statusCode < 200 || statusCode >= 300) {
    const error = makeError('Falcon HTTP response status ' + statusCode, 'EHTTP')
    error.statusCode = statusCode
    error.headers = headers
    error.data = result.data
    error.rawData = rawData
    throw error
  }
  return result
}

function normalizeNetworkError(error) {
  const message = error && typeof error.message === 'string' ? error.message : ''
  if (/timed?\s*out|timeout/i.test(message)) {
    return makeError('Falcon HTTP request timed out', 'ETIMEDOUT')
  }
  return makeError('Falcon HTTP network request failed', 'ENETWORK')
}

function normalizeOptions(options) {
  if (!options || typeof options !== 'object') throw new TypeError('Falcon request options are required')
  if (typeof options.url !== 'string' || !/^https?:\/\/\S+$/i.test(options.url)) {
    throw new TypeError('Falcon request URL must use HTTP or HTTPS')
  }
  const method = String(options.method || 'GET').toUpperCase()
  if (SUPPORTED_METHODS.indexOf(method) < 0) throw new TypeError('Unsupported Falcon HTTP method')
  const timeout = options.timeout === undefined ? DEFAULT_TIMEOUT_MS : Number(options.timeout)
  if (!Number.isFinite(timeout) || timeout <= 0) throw new TypeError('Falcon request timeout must be a positive number')

  const headers = {}
  if (options.headers !== undefined && (!options.headers || typeof options.headers !== 'object')) {
    throw new TypeError('Falcon request headers must be an object')
  }
  Object.keys(options.headers || {}).forEach(key => { headers[key] = String(options.headers[key]) })
  const body = prepareBody(options.body, headers)
  const request = {
    method,
    url: options.url,
    headers,
    timeout: Math.floor(timeout)
  }
  if (body !== undefined) request.data = body
  return request
}

export class FalconRequest {
  constructor(httpModule) {
    this.httpModule = httpModule
  }

  async request(options) {
    const request = normalizeOptions(options)
    diagnosticLog('info', 'request started', request.method + ' ' + safeUrl(request.url))
    let httpModule = this.httpModule
    if (!httpModule) {
      try {
        httpModule = (await import('http')).default
      } catch (err) {
        throw makeError('Falcon native HTTP module "http" is unavailable', 'ENOTSUP')
      }
    }
    if (!httpModule || typeof httpModule.request !== 'function') {
      throw makeError('Falcon native HTTP module "http" has no request method', 'ENOTSUP')
    }

    let timer
    try {
      const response = await new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(makeError('Falcon HTTP request timed out', 'ETIMEDOUT')), request.timeout)
        Promise.resolve(httpModule.request(request)).then(resolve, reject)
      })
      const normalized = normalizeResponse(response)
      diagnosticLog('info', 'response received', request.method + ' ' + safeUrl(request.url) + ' status=' + normalized.statusCode)
      return normalized
    } catch (err) {
      if (err && (err.code === 'ETIMEDOUT' || err.code === 'EHTTP' || err.code === 'EPROTO')) {
        diagnosticLog('warn', 'request failed', request.method + ' ' + safeUrl(request.url) + ' code=' + err.code + (err.statusCode ? ' status=' + err.statusCode : ''))
        throw err
      }
      const normalizedError = normalizeNetworkError(err)
      diagnosticLog('error', 'network request failed', request.method + ' ' + safeUrl(request.url) + ' code=' + normalizedError.code)
      throw normalizedError
    } finally {
      if (timer !== undefined) clearTimeout(timer)
    }
  }
}

const defaultRequest = new FalconRequest()

export function request(options) {
  return defaultRequest.request(options)
}

export default { request }
