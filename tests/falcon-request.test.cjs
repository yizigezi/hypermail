const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const sourcePath = path.join(__dirname, '..', 'src', 'services', 'http', 'falcon-request.js')
const source = fs.readFileSync(sourcePath, 'utf8')
  .replace("import { logger } from '../../utils/logger.js'", '')
  .replace('export class FalconRequest', 'class FalconRequest')
  .replace('export function request(options)', 'function request(options)')
  .replace('export default { request }', '')
const sandbox = { module: { exports: {} }, setTimeout, clearTimeout, logger: { log() {}, warn() {}, error() {} } }
vm.runInNewContext(source + '\nmodule.exports = { FalconRequest, request }', sandbox, { filename: sourcePath })
const { FalconRequest } = sandbox.module.exports

async function testJsonRequestAndResponse() {
  let actualRequest
  const adapter = new FalconRequest({
    request(options) {
      actualRequest = options
      return Promise.resolve({
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: '{"ok":true}'
      })
    }
  })

  const response = await adapter.request({
    method: 'post',
    url: 'https://example.test/token',
    headers: { Accept: 'application/json' },
    body: { client_id: 'sample' },
    timeout: 2500
  })
  assert.deepEqual(JSON.parse(JSON.stringify(actualRequest)), {
    method: 'POST',
    url: 'https://example.test/token',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    timeout: 2500,
    data: '{"client_id":"sample"}'
  })
  assert.equal(response.statusCode, 200)
  assert.deepEqual(JSON.parse(JSON.stringify(response.data)), { ok: true })
  assert.equal(response.rawData, '{"ok":true}')
}

async function testFormRequest() {
  let actualRequest
  const adapter = new FalconRequest({
    request(options) {
      actualRequest = options
      return Promise.resolve({ status: 204, headers: {}, body: '' })
    }
  })
  await adapter.request({
    method: 'POST',
    url: 'https://example.test/devicecode',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: { scope: 'mail read', empty: null }
  })
  assert.equal(actualRequest.data, 'scope=mail%20read&empty=')
  assert.equal(actualRequest.headers['Content-Type'], 'application/x-www-form-urlencoded')
}

async function testGetRequest() {
  let actualRequest
  const adapter = new FalconRequest({
    request(options) {
      actualRequest = options
      return Promise.resolve({ status: 200, headers: {}, body: 'ok' })
    }
  })
  await adapter.request({
    url: 'https://example.test/messages',
    headers: { 'X-Client': 'HyperMail' }
  })
  assert.equal(actualRequest.method, 'GET')
  assert.equal(actualRequest.timeout, 10000)
  assert.equal(actualRequest.headers['X-Client'], 'HyperMail')
  assert.equal(Object.prototype.hasOwnProperty.call(actualRequest, 'data'), false)
}

async function testHttpErrorCarriesResponse() {
  const adapter = new FalconRequest({
    request() {
      return Promise.resolve({
        status: 401,
        headers: { 'Content-Type': 'application/json' },
        body: '{"error":"invalid_client"}'
      })
    }
  })
  await assert.rejects(adapter.request({ url: 'https://example.test/token' }), error => {
    assert.equal(error.code, 'EHTTP')
    assert.equal(error.statusCode, 401)
    assert.equal(error.rawData, '{"error":"invalid_client"}')
    assert.equal(error.data.error, 'invalid_client')
    return true
  })
}

async function testNetworkAndTimeoutErrors() {
  const networkAdapter = new FalconRequest({
    request() { return Promise.reject(new Error('request failed with sensitive details')) }
  })
  await assert.rejects(networkAdapter.request({ url: 'https://example.test/' }), error => {
    assert.equal(error.code, 'ENETWORK')
    assert.equal(error.message, 'Falcon HTTP network request failed')
    return true
  })

  const timeoutAdapter = new FalconRequest({ request() { return new Promise(() => {}) } })
  await assert.rejects(timeoutAdapter.request({ url: 'https://example.test/', timeout: 10 }), error => {
    assert.equal(error.code, 'ETIMEDOUT')
    return true
  })
}

async function testRejectsUnsupportedSchemes() {
  const adapter = new FalconRequest({ request() { throw new Error('must not run') } })
  await assert.rejects(adapter.request({ url: 'file:///tmp/message' }), /HTTP or HTTPS/)
}

async function main() {
  await testJsonRequestAndResponse()
  await testFormRequest()
  await testGetRequest()
  await testHttpErrorCarriesResponse()
  await testNetworkAndTimeoutErrors()
  await testRejectsUnsupportedSchemes()
  console.log('Falcon request adapter tests passed')
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
