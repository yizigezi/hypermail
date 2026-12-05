function credentialError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

/** JavaScript adapter for the native hyperCredential QuickJS module. */
export class CredentialProvider {
  constructor(nativeModule) {
    this.nativeModule = nativeModule || null
    this.modulePromise = null
  }

  async store(password, value) {
    await this._run('store', password, JSON.stringify(value))
  }

  async load(password) {
    const raw = await this._run('load', password)
    if (typeof raw !== 'string') {
      throw credentialError('CREDENTIAL_DATA_CORRUPT', 'Encrypted credential data is unreadable')
    }
    try {
      return JSON.parse(raw)
    } catch (error) {
      throw credentialError('CREDENTIAL_DATA_CORRUPT', 'Encrypted credential data is unreadable')
    }
  }

  async remove() {
    await this._run('delete', '')
  }

  async exists() {
    const result = await this._run('exists', '')
    if (result === '1') return true
    if (result === '0') return false
    throw credentialError('CREDENTIAL_INVALID_RESPONSE', 'Native credential module returned an invalid status')
  }

  async _run(operation, password, data) {
    const api = await this._getNativeModule()
    let taskId
    try {
      taskId = api.submit(operation, password || '', data == null ? null : data)
    } catch (error) {
      throw credentialError('CREDENTIAL_SUBMIT_FAILED', 'Unable to start the encrypted credential operation')
    }
    if (typeof taskId !== 'number' || taskId <= 0) {
      throw credentialError('CREDENTIAL_SUBMIT_FAILED', 'Native credential module returned an invalid task')
    }

    return new Promise((resolve, reject) => {
      const started = Date.now()
      const poll = () => {
        let result
        try {
          result = api.poll(taskId)
        } catch (error) {
          reject(credentialError('CREDENTIAL_POLL_FAILED', 'Unable to read encrypted credential operation status'))
          return
        }
        if (result === null) {
          if (Date.now() - started > 60000) {
            reject(credentialError('CREDENTIAL_TIMEOUT', 'Encrypted credential operation timed out'))
            return
          }
          setTimeout(poll, 25)
          return
        }
        if (!result || result.ok !== true) {
          const message = result && typeof result.error === 'string' && result.error
            ? result.error
            : 'Encrypted credential operation failed'
          reject(credentialError('CREDENTIAL_OPERATION_FAILED', message))
          return
        }
        resolve(result.data == null ? null : result.data)
      }
      poll()
    })
  }

  async _getNativeModule() {
    if (!this.modulePromise) {
      this.modulePromise = this.nativeModule
        ? Promise.resolve(this.nativeModule)
        : import('hyperCredential').then(module => module.default || module)
    }
    let api
    try {
      api = await this.modulePromise
    } catch (error) {
      this.modulePromise = null
      throw credentialError('CREDENTIAL_UNAVAILABLE', 'Encrypted credential storage is unavailable')
    }
    if (!api || typeof api.submit !== 'function' || typeof api.poll !== 'function') {
      throw credentialError('CREDENTIAL_UNAVAILABLE', 'Native credential module does not expose a supported API')
    }
    return api
  }
}

export const credentialProvider = new CredentialProvider()
