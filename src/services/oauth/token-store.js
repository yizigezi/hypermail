const TOKEN_DIR = '/userdisk/HyperMail_Data'
const TOKEN_FILE = TOKEN_DIR + '/oauth-tokens.json'

function storageError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

/** Persistent token file using the same Promise-style `fs` module as HyperFile. */
export class FileTokenStore {
  constructor(fileSystem, filePath) {
    this.fileSystem = fileSystem || null
    this.filePath = filePath || TOKEN_FILE
  }

  async load() {
    const fs = await this._getFileSystem()
    let exists
    try {
      exists = await fs.exists(this.filePath)
    } catch (error) {
      throw storageError('TOKEN_STORE_READ_FAILED', 'Unable to inspect stored OAuth token data')
    }
    if (!exists) return null
    let raw
    try {
      raw = await fs.readFile(this.filePath)
    } catch (error) {
      throw storageError('TOKEN_STORE_READ_FAILED', 'Unable to read stored OAuth token data')
    }
    try {
      return JSON.parse(String(raw))
    } catch (error) {
      throw storageError('TOKEN_STORE_CORRUPT', 'Stored OAuth token data is unreadable')
    }
  }

  async save(tokens) {
    const fs = await this._getFileSystem()
    const directory = this.filePath.slice(0, this.filePath.lastIndexOf('/'))
    try {
      await fs.mkdir(directory)
      await fs.writeFile(this.filePath, JSON.stringify(tokens))
    } catch (error) {
      throw storageError('TOKEN_STORE_WRITE_FAILED', 'Unable to save OAuth token data')
    }
  }

  async clear() {
    const fs = await this._getFileSystem()
    try {
      if (await fs.exists(this.filePath)) await fs.unlink(this.filePath)
    } catch (error) {
      throw storageError('TOKEN_STORE_CLEAR_FAILED', 'Unable to clear stored OAuth token data')
    }
  }

  async _getFileSystem() {
    let fs = this.fileSystem
    if (!fs) {
      try {
        const module = await import('fs')
        fs = module && (module.default || module)
      } catch (error) {
        const unavailable = new Error('Falcon persistent file storage is unavailable')
        unavailable.code = 'TOKEN_STORE_UNAVAILABLE'
        throw unavailable
      }
    }
    if (!fs || typeof fs.exists !== 'function' || typeof fs.mkdir !== 'function'
      || typeof fs.readFile !== 'function' || typeof fs.writeFile !== 'function'
      || typeof fs.unlink !== 'function') {
      const unavailable = new Error('Falcon fs module does not expose the required storage methods')
      unavailable.code = 'TOKEN_STORE_UNAVAILABLE'
      throw unavailable
    }
    this.fileSystem = fs
    return fs
  }
}
