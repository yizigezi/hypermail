import { fs } from './FileSystem/FileSystem.js'

const TAG = '[HyperMail]'
const LOG_DIR = '/userdisk/HyperMail_Data'
const LOG_PATH = LOG_DIR + '/app.log'
const MAX_LOG_CHARS = 128 * 1024
let writeQueue = Promise.resolve()

function safeValue(value) {
  if (value instanceof Error) {
    return { name: value.name, message: safeValue(value.message || ''), code: value.code || '', statusCode: value.statusCode || 0 }
  }
  if (typeof value === 'string') {
    return value
      .replace(/((?:access|refresh|id)_token|client_secret|device_code|user_code|password)\s*[:=]\s*["']?[^\s,"'}]+/ig, '$1=[REDACTED]')
      .replace(/\b[A-Z0-9]{4,}-[A-Z0-9-]{4,}\b/g, '[REDACTED_CODE]')
  }
  if (value && typeof value === 'object') {
    const result = {}
    Object.keys(value).forEach(key => {
      if (/token|secret|password|device.?code|user.?code/i.test(key)) result[key] = '[REDACTED]'
      else result[key] = safeValue(value[key])
    })
    return result
  }
  return value
}

function formatArgs(args) {
  return args.map(value => {
    const safe = safeValue(value)
    if (typeof safe === 'string') return safe
    try { return JSON.stringify(safe) } catch (error) { return String(safe) }
  }).join(' ')
}

async function appendLog(line) {
  await fs.mkdir(LOG_DIR)
  let previous = ''
  try {
    const content = await fs.readFile(LOG_PATH)
    previous = typeof content === 'string' ? content : String(content || '')
  } catch (error) {}
  const combined = previous + line + '\n'
  await fs.writeFile(LOG_PATH, combined.length > MAX_LOG_CHARS
    ? combined.slice(combined.length - MAX_LOG_CHARS)
    : combined)
}

function write(level, args) {
  const message = formatArgs(args)
  const line = new Date().toISOString() + ' ' + TAG + ' [' + level + '] ' + message
  console.log(line)
  writeQueue = writeQueue.then(() => appendLog(line)).catch(error => {
    console.log(TAG, '[logger-file-error]', error && error.message ? error.message : String(error))
  })
}

try { globalThis.__hypermailLog = (level, ...args) => write(level, args) } catch (error) {}

export const logger = {
  log(...args) { write('info', args) },
  warn(...args) { write('warn', args) },
  error(...args) { write('error', args) }
}
export default logger
