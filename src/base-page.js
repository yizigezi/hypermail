/** Falcon page lifecycle bridge, based on HyperFile's BasePage. */
export class BasePage extends $falcon.Page {
  constructor() {
    super()
    this._timers = new Set()
    this.options = {}
  }

  setTimeout(fn, ms) {
    const token = setTimeout(() => { this._timers.delete(token); fn() }, ms)
    this._timers.add(token)
    return token
  }

  setInterval(fn, ms) {
    const token = setInterval(fn, ms)
    this._timers.add(token)
    return token
  }

  clearTimer(token) {
    clearTimeout(token); clearInterval(token); this._timers.delete(token)
  }

  _clearAllTimers() {
    for (const token of this._timers) { clearTimeout(token); clearInterval(token) }
    this._timers.clear()
  }

  _callRootHook(name, arg) {
    const root = this.$root
    if (root && typeof root[name] === 'function') {
      try { root[name](arg) } catch (err) { console.log('[HyperMail] hook ' + name + ':', err) }
    }
  }

  onLoad(options) {
    if (typeof super.onLoad === 'function') super.onLoad(options)
    this.options = options || {}
    this._callRootHook('onLoad', this.options)
  }
  onNewOptions(options) {
    if (typeof super.onNewOptions === 'function') super.onNewOptions(options)
    this.options = options || {}
    this._callRootHook('onNewOptions', this.options)
  }
  onShow(options) { if (typeof super.onShow === 'function') super.onShow(options); this._callRootHook('onShow', options) }
  onHide() { if (typeof super.onHide === 'function') super.onHide(); this._callRootHook('onHide') }
  onDestroy() { this._callRootHook('onDestroy'); this._clearAllTimers(); if (typeof super.onDestroy === 'function') super.onDestroy() }
  onUnload() { this._callRootHook('onUnload'); this._clearAllTimers(); if (typeof super.onUnload === 'function') super.onUnload() }
}
