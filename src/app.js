import { BasePage } from './base-page.js'
import { logger } from './utils/logger.js'
import { logger } from './utils/logger.js'
import { tokenManager } from './services/oauth/microsoft-auth.js'

class App extends $falcon.App {
  onLaunch(options) {
    super.onLaunch(options)
    logger.log('Application launched')
    $falcon.useDefaultBasePageClass(BasePage)
  }

  onShow() { super.onShow() }
  onHide() { super.onHide() }
  onDestroy() {
    tokenManager.lock()
    super.onDestroy()
  }
}

export default App

// Keep the lightweight compatibility shims used by HyperFile / readex-nt.
try {
  if (typeof globalThis.window === 'undefined') {
    globalThis.window = {
      requestAnimationFrame: (fn) => setTimeout(fn, 16),
      cancelAnimationFrame: (token) => clearTimeout(token)
    }
  }
} catch (err) { console.log('[HyperMail] window shim:', err) }

try {
  if (typeof globalThis.process === 'undefined') {
    globalThis.process = { env: { NODE_ENV: 'production' } }
  }
} catch (err) { console.log('[HyperMail] process shim:', err) }
