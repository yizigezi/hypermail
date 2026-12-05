import { fs } from './FileSystem/FileSystem.js'

const TAG = '[HyperMail]'
const LOG_DIR = '/userdisk/HyperMail_Data'
const LOG_FILE = LOG_DIR + '/app.log'
let writeQueue = Promise.resolve()
let directoryReady = false

function safeValue(value, key, depth) {
  if (/access.?token|refresh.?token|device.?code|client.?secret|authorization|password/i.test(String(key || ''))) {
    return '[REDACTED]'
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      code: value.code,
      statusCode: value.statusCode,
      causeMessage: value.causeMessage,
      causeCode: value.causeCode,
      data: safeValue(value.data, 'data', (depth || 0) + 1),
      rawData: safeValue(value.rawData, 'rawData', (depth || 0) + 1)
    }
  }
  if (value == null || typeof value === 'number' || typeof value === 'boolean') return value
  if (typeof value === 'string') return value.length > 12000 ? value.slice(0, 12000) + '...[truncated]' : value
  if ((depth || 0) > 5) return '[max depth]'
  if (Array.isArray(value)) return value.map(item => safeValue(item, '', (depth || 0) + 1))
  if (typeof value === 'object') {
    const result = {}
    Object.keys(value).forEach(name => { result[name] = safeValue(value[name], name, (depth || 0) + 1) })
    return result
  }
  return String(value)
}

function formatLine(level, args) {
  const timestamp = new Date().toISOString()
  const details = args.map(value => {
    const safe = safeValue(value, '', 0)
    if (typeof safe === 'string') return safe
    try { return JSON.stringify(safe) } catch (err) { return String(safe) }
  }).join(' ')
  return timestamp + ' ' + TAG + ' [' + level + '] ' + details + '\n'
}

function persist(line) {
  writeQueue = writeQueue.then(async () => {
    try {
      if (!directoryReady) {
        await fs.mkdir(LOG_DIR)
        directoryReady = true
      }
      let previous = ''
      try {
        if (await fs.exists(LOG_FILE)) {
          const content = await fs.readFile(LOG_FILE)
          previous = typeof content === 'string' ? content : (content && content.toString ? content.toString('utf8') : '')
        }
      } catch (readError) {
        // A missing or unreadable old log must not prevent recording the current error.
      }
      await fs.writeFile(LOG_FILE, previous + line)
    } catch (error) {
      console.log(TAG, '[logger-file-error]', error && error.message ? error.message : String(error))
    }
  }).catch(error => {
    console.log(TAG, '[logger-queue-error]', error && error.message ? error.message : String(error))
  })
}

function write(level, args) {
  const line = formatLine(level, args)
  console.log(TAG, '[' + level + ']', ...args)
  persist(line)
}

export const logger = {
  log(...args) { write('info', args) },
  warn(...args) { write('warn', args) },
  error(...args) { write('error', args) },
  flush() { return writeQueue },
  path: LOG_FILE
}
export default logger
