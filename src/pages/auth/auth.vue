<template>
  <div class="mail-app-page">
    <div class="mail-topbar">
      <div class="mail-icon-button auth-back-button" @click="backToHome"><image class="mail-symbol" src="/assets/icons/arrow_back.png" /></div>
      <div class="mail-wordmark" :style="{flexDirection: 'row'}">
        <text class="mail-brand">Hyper</text>
        <text class="mail-brand-accent">Mail</text>
      </div>
      <text class="mail-header-caption">Microsoft 登录</text>
      <div class="mail-topbar-spacer"></div>
      <div v-if="isSignedIn" class="mail-account-chip">
        <div class="mail-status-dot"></div>
        <text class="mail-account-chip-label">Outlook 已连接</text>
      </div>
      <div v-if="vaultUnlocked" class="mail-icon-button" @click="openSettings">
        <image class="mail-symbol" src="/assets/icons/settings.png" />
      </div>
    </div>

    <div v-if="vaultUnlocked" class="mail-content">
      <div class="mail-account-card">
        <div class="mail-card-heading">
          <text class="mail-eyebrow">MICROSOFT ACCOUNT</text>
          <div v-if="isSignedIn" class="mail-connected-badge">
            <text class="mail-connected-label">已连接</text>
          </div>
        </div>
        <text class="mail-card-title">{{ isSignedIn ? '邮箱账户' : '连接 Outlook' }}</text>
        <text class="mail-card-description">连接 Outlook 或 Microsoft 365 邮箱</text>
        <text class="mail-security-note">刷新令牌使用设备端加密凭证库保存。</text>

        <div class="mail-actions" :style="{flexDirection: 'row'}">
          <div
            :class="authBusy || isSignedIn || !!deviceCode ? 'mail-primary-action mail-action-disabled' : 'mail-primary-action'"
            @click="connectOutlook"
          >
            <text :class="authBusy || isSignedIn || !!deviceCode ? 'mail-primary-label mail-primary-label-disabled' : 'mail-primary-label'">{{ authBusy ? '连接中…' : (isSignedIn ? '已连接' : (deviceCode ? '等待授权' : '连接账户')) }}</text>
          </div>
          <div v-if="deviceCode" class="mail-secondary-action" @click="cancelAuthorization">
            <text class="mail-secondary-label">取消</text>
          </div>
          <div v-if="isSignedIn" class="mail-secondary-action" @click="signOut">
            <text class="mail-secondary-label">退出</text>
          </div>
        </div>

        <div v-if="deviceCode" class="mail-device-code">
          <div class="mail-device-code-copy">
            <text class="mail-device-label">浏览器打开 {{ deviceCode.verificationUri }}</text>
            <text class="mail-device-hint">输入代码</text>
          </div>
          <text class="mail-device-value">{{ deviceCode.userCode }}</text>
        </div>
        <text class="mail-status">{{ status }}</text>
      </div>

      <div class="mailbox-card">
        <div class="mailbox-heading">
          <text class="mailbox-title">授权流程</text>
          <text class="mailbox-provider">DEVICE CODE</text>
        </div>
        <div class="mailbox-empty-state">
          <div class="mailbox-mark">
            <text class="mailbox-mark-label">1</text>
          </div>
          <text class="mailbox-empty-title">{{ isSignedIn ? '授权已完成' : (deviceCode ? '等待浏览器授权' : '准备 Microsoft 登录') }}</text>
          <text class="mailbox-empty-description">{{ isSignedIn ? '可以返回 HyperMail 首页' : '输入登录码并在浏览器完成验证' }}</text>
        </div>
      </div>
    </div>

    <div v-else class="vault-content">
      <div class="vault-info">
        <text class="vault-title">{{ vaultStep === 'confirm' ? '确认凭证密钥' : (vaultExists ? '解锁凭证库' : '设置凭证密钥') }}</text>
        <text class="vault-description">{{ vaultStep === 'error' ? '当前构建可能缺少设备端凭证模块。请重新检测；未启用明文存储。' : (vaultStep === 'confirm' ? '再次输入刚才设置的 8–32 位数字密钥。' : (vaultExists ? '输入凭证库密钥以恢复 Outlook 登录。' : '首次使用请设置 8–32 位数字密钥。每次启动都需要输入。')) }}</text>
        <text class="vault-description">忘记密钥后，已加密的登录凭证无法恢复。</text>
        <div class="vault-password">
          <text class="vault-dots">{{ vaultPassword ? '● '.repeat(vaultPassword.length) : '输入数字密钥' }}</text>
          <text class="vault-count">{{ vaultPassword.length }}/32</text>
        </div>
        <text class="vault-status">{{ vaultStatus }}</text>
        <div v-if="vaultStep === 'error'" class="mail-primary-action vault-submit" @click="retryVaultDetection">
          <text class="mail-primary-label">重新检测凭证模块</text>
        </div>
        <div v-else class="mail-primary-action vault-submit" @click="submitVaultPassword">
          <text class="mail-primary-label">{{ vaultStep === 'confirm' ? '确认并继续' : (vaultExists ? '解锁并继续' : '下一步') }}</text>
        </div>
      </div>

      <div v-if="vaultStep !== 'error'" class="vault-keypad">
        <div class="vault-key-row">
          <div class="vault-key" @click="appendVaultDigit('1')"><text class="vault-key-label">1</text></div>
          <div class="vault-key" @click="appendVaultDigit('2')"><text class="vault-key-label">2</text></div>
          <div class="vault-key" @click="appendVaultDigit('3')"><text class="vault-key-label">3</text></div>
        </div>
        <div class="vault-key-row">
          <div class="vault-key" @click="appendVaultDigit('4')"><text class="vault-key-label">4</text></div>
          <div class="vault-key" @click="appendVaultDigit('5')"><text class="vault-key-label">5</text></div>
          <div class="vault-key" @click="appendVaultDigit('6')"><text class="vault-key-label">6</text></div>
        </div>
        <div class="vault-key-row">
          <div class="vault-key" @click="appendVaultDigit('7')"><text class="vault-key-label">7</text></div>
          <div class="vault-key" @click="appendVaultDigit('8')"><text class="vault-key-label">8</text></div>
          <div class="vault-key" @click="appendVaultDigit('9')"><text class="vault-key-label">9</text></div>
        </div>
        <div class="vault-key-row">
          <div class="vault-key vault-key-action" @click="clearVaultPassword"><text class="vault-key-small">清空</text></div>
          <div class="vault-key" @click="appendVaultDigit('0')"><text class="vault-key-label">0</text></div>
          <div class="vault-key vault-key-action" @click="backspaceVaultPassword"><text class="vault-key-small">退格</text></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { logger } from '../../utils/logger.js'
import { deviceCodeAuth, tokenManager } from '../../services/oauth/microsoft-auth.js'

export default {
  data() {
    return {
      status: '正在恢复登录状态…',
      authBusy: false,
      isSignedIn: false,
      deviceCode: null,
      vaultUnlocked: false,
      vaultExists: false,
      vaultStep: 'checking',
      vaultPassword: '',
      firstVaultPassword: '',
      vaultStatus: '正在检查加密凭证库…',
      vaultBusy: false
    }
  },
  created() {
    this._pendingAuthorization = null
    this._pollTimer = null
    this._pollInFlight = false
    this._pageVisible = true
    this._resumePolling = false
    this._resumeDelay = 0
    this._destroyed = false
    this.prepareVault()
  },
  methods: {
    async prepareVault() {
      if (this.vaultBusy) return
      this.vaultBusy = true
      this.vaultStep = 'checking'
      this.vaultStatus = '正在检查设备端加密凭证模块…'
      try {
        this.vaultExists = await tokenManager.hasVault()
        if (this._destroyed) return
        this.vaultStep = this.vaultExists ? 'unlock' : 'setup'
        this.vaultStatus = this.vaultExists ? '请输入凭证库密钥。' : '请设置新的凭证库密钥。'
      } catch (error) {
        if (this._destroyed) return
        this.vaultStep = 'error'
        this.vaultStatus = '加密凭证模块不可用；请确认构建已包含 libjsapi_hypercredential.so。'
        logger.warn('OAuth credential vault is unavailable', error)
      } finally {
        this.vaultBusy = false
      }
    },
    retryVaultDetection() {
      if (this.vaultBusy) return
      return this.prepareVault()
    },
    appendVaultDigit(digit) {
      if (this.vaultBusy || this.vaultStep === 'checking' || this.vaultStep === 'error'
        || this.vaultPassword.length >= 32) return
      this.vaultPassword += digit
    },
    clearVaultPassword() {
      if (!this.vaultBusy) this.vaultPassword = ''
    },
    backspaceVaultPassword() {
      if (!this.vaultBusy) this.vaultPassword = this.vaultPassword.slice(0, -1)
    },
    async submitVaultPassword() {
      if (this.vaultBusy || this.vaultStep === 'checking' || this.vaultStep === 'error') return
      if (this.vaultPassword.length < 8) {
        this.vaultStatus = '密钥至少需要 8 位数字。'
        return
      }
      if (this.vaultStep === 'setup') {
        this.firstVaultPassword = this.vaultPassword
        this.vaultPassword = ''
        this.vaultStep = 'confirm'
        this.vaultStatus = '请再次输入密钥进行确认。'
        return
      }
      if (this.vaultStep === 'confirm' && this.vaultPassword !== this.firstVaultPassword) {
        this.vaultPassword = ''
        this.vaultStatus = '两次输入不一致，请重新输入。'
        return
      }

      const password = this.vaultPassword
      this.vaultPassword = ''
      this.vaultBusy = true
      this.vaultStatus = this.vaultExists ? '正在解锁凭证库…' : '正在启用加密凭证库…'
      try {
        const state = await tokenManager.restore(password)
        if (this._destroyed) return
        this.vaultUnlocked = true
        this.firstVaultPassword = ''
        this.isSignedIn = state.isSignedIn
        this.status = state.isSignedIn ? 'Outlook 账户已连接' : '尚未登录'
      } catch (error) {
        if (this._destroyed) return
        this.firstVaultPassword = ''
        this.vaultStep = this.vaultExists ? 'unlock' : 'setup'
        this.vaultStatus = this.vaultExists
          ? '密钥错误或凭证数据损坏，请重试。'
          : '无法启用加密凭证库，请检查设备环境。'
        logger.warn('OAuth credential vault unlock failed', error)
      } finally {
        this.vaultBusy = false
      }
    },
    async restoreLoginState() {
      try {
        const state = await tokenManager.restore()
        this.isSignedIn = state.isSignedIn
        this.status = state.isSignedIn ? 'Outlook 账户已连接' : '尚未登录'
      } catch (error) {
        this.status = '无法读取登录状态，请检查设备存储'
        logger.warn('OAuth login state restore failed', error)
      }
    },
    async connectOutlook() {
      if (!this.vaultUnlocked || this.authBusy || this.isSignedIn || this.deviceCode) return
      this.authBusy = true
      this.status = '正在请求设备授权代码…'
      try {
        const savedState = await tokenManager.restore()
        if (savedState.isSignedIn) {
          this.isSignedIn = true
          this.status = 'Outlook 账户已连接'
          return
        }
        const authorization = await deviceCodeAuth.begin()
        if (this._destroyed) return
        const expiresIn = Number(authorization.expires_in)
        const interval = Math.max(1, Number(authorization.interval) || 5)
        if (!Number.isFinite(expiresIn) || expiresIn <= 0) throw new Error('Invalid device authorization expiry')
        this._pendingAuthorization = {
          deviceCode: authorization.device_code,
          expiresAt: Date.now() + expiresIn * 1000,
          intervalMs: interval * 1000
        }
        this.deviceCode = {
          userCode: authorization.user_code,
          verificationUri: authorization.verification_uri_complete || authorization.verification_uri
        }
        this.status = '等待在浏览器中完成授权'
        this.schedulePolling(this._pendingAuthorization.intervalMs)
      } catch (error) {
        if (this._destroyed) return
        const code = error && error.code || ''
        this.status = code.indexOf('TOKEN_STORE_') === 0
          ? '设备令牌存储不可用，无法开始登录'
          : '无法开始授权，请检查 Client ID 和网络'
        logger.warn('OAuth device authorization could not start', error)
      } finally {
        this.authBusy = false
      }
    },
    schedulePolling(delay) {
      if (!this._pendingAuthorization || this._destroyed) return
      if (!this._pageVisible || this._pollInFlight) {
        this._resumePolling = true
        this._resumeDelay = delay
        return
      }
      this.clearPollingTimer()
      if (!this.$page || typeof this.$page.setTimeout !== 'function') {
        this.status = '页面定时器不可用，无法继续授权'
        return
      }
      this._pollTimer = this.$page.setTimeout(() => {
        this._pollTimer = null
        this.pollDeviceAuthorization()
      }, delay)
    },
    clearPollingTimer() {
      if (this._pollTimer === null) return
      if (this.$page && typeof this.$page.clearTimer === 'function') this.$page.clearTimer(this._pollTimer)
      this._pollTimer = null
    },
    async pollDeviceAuthorization() {
      const authorization = this._pendingAuthorization
      if (!authorization || this._pollInFlight || this._destroyed) return
      if (Date.now() >= authorization.expiresAt) {
        this.cancelAuthorization()
        this.status = '设备授权代码已过期，请重新连接'
        return
      }
      this._pollInFlight = true
      try {
        const tokens = await deviceCodeAuth.poll(authorization.deviceCode)
        if (this._destroyed || this._pendingAuthorization !== authorization) return
        await tokenManager.acceptTokenResponse(tokens)
        this._pendingAuthorization = null
        this.deviceCode = null
        this.isSignedIn = true
        this._resumePolling = false
        this.status = 'Outlook 账户已连接'
      } catch (error) {
        if (this._destroyed || this._pendingAuthorization !== authorization) return
        const code = error && error.code
        if (code === 'authorization_pending') {
          this.status = '等待在浏览器中完成授权'
          this.schedulePolling(authorization.intervalMs)
        } else if (code === 'slow_down') {
          authorization.intervalMs += 5000
          this.status = '授权请求过于频繁，已延长检查间隔'
          this.schedulePolling(authorization.intervalMs)
        } else if (code === 'ENETWORK' || code === 'ETIMEDOUT') {
          this.status = '网络暂时不可用，正在重试授权'
          this.schedulePolling(authorization.intervalMs)
        } else if (code && code.indexOf('TOKEN_STORE_') === 0) {
          this.cancelAuthorization()
          this.status = '无法保存令牌，请检查设备存储'
        } else if (code === 'expired_token' || code === 'authorization_declined' || code === 'access_denied') {
          this.cancelAuthorization()
          this.status = code === 'expired_token' ? '设备授权代码已过期，请重新连接' : '授权已取消'
        } else {
          this.cancelAuthorization()
          this.status = '授权失败，请核对应用配置后重试'
        }
      } finally {
        this._pollInFlight = false
        if (this._resumePolling && this._pendingAuthorization && this._pageVisible) {
          const nextDelay = this._resumeDelay || this._pendingAuthorization.intervalMs
          this._resumePolling = false
          this.schedulePolling(nextDelay)
        }
      }
    },
    cancelAuthorization() {
      this.clearPollingTimer()
      this._pendingAuthorization = null
      this.deviceCode = null
      this._resumePolling = false
    },
    async signOut() {
      this.authBusy = true
      try {
        await tokenManager.signOut()
        this.isSignedIn = false
        this.status = '已退出 Outlook 账户'
      } catch (error) {
        this.status = '无法清除已保存的登录信息'
        logger.warn('OAuth sign-out could not clear stored credentials', error)
      } finally {
        this.authBusy = false
      }
    },
    onHide() {
      this._pageVisible = false
      if (!this.vaultUnlocked) {
        this.vaultPassword = ''
        this.firstVaultPassword = ''
        if (this.vaultStep === 'confirm') this.vaultStep = 'setup'
      }
      if (this._pollTimer !== null) {
        this._resumePolling = true
        this._resumeDelay = this._pendingAuthorization ? this._pendingAuthorization.intervalMs : 0
        this.clearPollingTimer()
      }
    },
    onShow() {
      this._pageVisible = true
      if (this._pendingAuthorization && !this._pollInFlight) {
        this._resumePolling = false
        this.schedulePolling(this._pendingAuthorization.intervalMs)
      } else if (!this._pendingAuthorization && this.vaultUnlocked) {
        this.restoreLoginState()
      } else if (!this.vaultUnlocked && this.vaultStep === 'error') {
        this.prepareVault()
      }
    },
    onDestroy() {
      this._destroyed = true
      this.cancelAuthorization()
      this.vaultPassword = ''
      this.firstVaultPassword = ''
    },
    backToHome() {
      try { $falcon.router.back() } catch (err) { logger.error('back to home failed', err) }
    },
    openSettings() {
      try { $falcon.router.push({ uri: 'pages/settings/settings' }) }
      catch (err) { logger.error('open settings failed', err) }
    }
  }
}
</script>

<style lang="less">
@import '../../styles/mail.less';
</style>
