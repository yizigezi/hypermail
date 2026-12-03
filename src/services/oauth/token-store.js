const TOKEN_KEY = 'hypermail.oauth.tokens'

function storageError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

function callbackCall(module, method, params) {
  return new Promise((resolve, reject) => {
    try {
      method.call(module, Object.assign({}, params, {
        success: resolve,
        fail: () => reject(new Error('Storage operation failed'))
      }))
    } catch (error) {
      reject(error)
    }
  })
}

function promiseStorage(module) {
  return {
    get(key) {
      return module.getStorage(key)
    },
    set(key, value) {
      return module.setStorage(key, value)
    },
    del(key) {
      if (typeof module.deleteStorage === 'function') return module.deleteStorage(key)
      if (typeof module.removeStorage === 'function') return module.removeStorage(key)
      return module.setStorage(key, '')
    }
  }
}

function callbackStorage(module) {
  return {
    get(key) {
      return callbackCall(module, module.get, { key })
    },
    set(key, value) {
      return callbackCall(module, module.set, { key, value })
    },
    del(key) {
      if (typeof module.delete === 'function') {
        return callbackCall(module, module.delete, { key })
      }
      if (typeof module.deleteStorage === 'function') {
        return callbackCall(module, module.deleteStorage, { key })
      }
      if (typeof module.removeStorage === 'function') {
        return callbackCall(module, module.removeStorage, { key })
      }
      return callbackCall(module, module.set, { key, value: '' })
    }
  }
}

function normalizeStoredValue(value) {
  if (value == null || value === '') return null
  if (typeof value === 'string') return value
  if (typeof value === 'object') {
    if (typeof value.data === 'string') return value.data
    if (typeof value.value === 'string') return value.value
  }
  throw storageError('TOKEN_STORE_CORRUPT', 'Stored OAuth token data is unreadable')
}

/** Persistent OAuth token storage through Falcon's storage JSAPI. */
export class PersistentTokenStore {
  constructor(storageModule, key) {
    this.storageModule = storageModule || null
    this.key = key || TOKEN_KEY
    this.storage = null
  }

  async load() {
    const storage = await this._getStorage()
    let raw
    try {
      raw = normalizeStoredValue(await storage.get(this.key))
    } catch (error) {
      if (error && error.code === 'TOKEN_STORE_CORRUPT') throw error
      throw storageError('TOKEN_STORE_READ_FAILED', 'Unable to read stored OAuth token data')
    }
    if (raw === null) return null
    try {
      return JSON.parse(raw)
    } catch (error) {
      throw storageError('TOKEN_STORE_CORRUPT', 'Stored OAuth token data is unreadable')
    }
  }

  async save(tokens) {
    const storage = await this._getStorage()
    try {
      await storage.set(this.key, JSON.stringify(tokens))
    } catch (error) {
      throw storageError('TOKEN_STORE_WRITE_FAILED', 'Unable to save OAuth token data')
    }
  }

  async clear() {
    const storage = await this._getStorage()
    try {
      await storage.del(this.key)
    } catch (error) {
      throw storageError('TOKEN_STORE_CLEAR_FAILED', 'Unable to clear stored OAuth token data')
    }
  }

  async _getStorage() {
    if (this.storage) return this.storage
    let module = this.storageModule
    if (!module) {
      try {
        module = await import('storage')
      } catch (error) {
        throw storageError('TOKEN_STORE_UNAVAILABLE', 'Falcon persistent storage is unavailable')
      }
    }
    const storage = module && (module.default || module)
    if (storage && typeof storage.getStorage === 'function'
      && typeof storage.setStorage === 'function') {
      this.storage = promiseStorage(storage)
    } else if (storage && typeof storage.get === 'function'
      && typeof storage.set === 'function') {
      this.storage = callbackStorage(storage)
    } else {
      throw storageError('TOKEN_STORE_UNAVAILABLE', 'Falcon storage module does not expose a supported API')
    }
    return this.storage
  }
}
