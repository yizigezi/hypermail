const TAG = '[HyperMail]'
export const logger = {
  log(...args) { console.log(TAG, ...args) },
  warn(...args) { console.log(TAG, '[warn]', ...args) },
  error(...args) { console.log(TAG, '[error]', ...args) }
}
export default logger
