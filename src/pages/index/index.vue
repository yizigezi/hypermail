<template>
  <div class="mail-app-page">
    <div class="mail-topbar">
      <div class="mail-wordmark" :style="{flexDirection: 'row'}">
        <text class="mail-brand">Hyper</text>
        <text class="mail-brand-accent">Mail</text>
      </div>
      <text class="mail-header-caption">邮件与账户</text>
      <div class="mail-topbar-spacer"></div>
      <div v-if="isSignedIn" class="mail-account-chip">
        <div class="mail-status-dot"></div>
        <text class="mail-account-chip-label">Outlook 已连接</text>
      </div>
      <div class="mail-icon-button" @click="openSettings">
        <image class="mail-symbol" src="/assets/icons/settings.png" />
      </div>
    </div>

    <div class="mail-content">
      <div class="mail-account-card">
        <div class="mail-card-heading">
          <text class="mail-eyebrow">MICROSOFT ACCOUNT</text>
          <div v-if="isSignedIn" class="mail-connected-badge">
            <text class="mail-connected-label">已连接</text>
          </div>
        </div>
        <text class="mail-card-title">{{ isSignedIn ? '邮箱账户' : '连接 Outlook' }}</text>
        <text class="mail-card-description">连接 Outlook 或 Microsoft 365 邮箱</text>
        <text class="mail-security-note">令牌以明文保存在设备，仅供本地测试。</text>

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
          <text class="mailbox-title">收件箱</text>
          <text class="mailbox-provider">OUTLOOK</text>
        </div>
        <div class="mailbox-empty-state">
          <div class="mailbox-mark">
            <text class="mailbox-mark-label">M</text>
          </div>
          <text class="mailbox-empty-title">{{ isSignedIn ? '账户已就绪' : '连接邮箱以开始' }}</text>
          <text class="mailbox-empty-description">{{ isSignedIn ? '收件箱读取尚未启用' : '完成 Microsoft 授权后显示账户状态' }}</text>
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
      deviceCode: null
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
    this.restoreLoginState()
  },
  methods: {
    async restoreLoginState() {
      try {
        const state = await tokenManager.restore()
        this.isSignedIn = state.isSignedIn
        this.status = state.isSignedIn ? 'Outlook 账户已连接' : '尚未登录'
      } catch (error) {
        this.status = '无法读取登录状态，请检查设备存储'
        logger.warn('OAuth login state restore failed')
      }
    },
    async connectOutlook() {
      if (this.authBusy || this.isSignedIn || this.deviceCode) return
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
        logger.warn('OAuth device authorization could not start')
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
        logger.warn('OAuth sign-out could not clear stored credentials')
      } finally {
        this.authBusy = false
      }
    },
    onHide() {
      this._pageVisible = false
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
      } else if (!this._pendingAuthorization) {
        this.restoreLoginState()
      }
    },
    onDestroy() {
      this._destroyed = true
      this.cancelAuthorization()
    },
    openSettings() {
      try { $falcon.router.push({ url: 'pages/settings/settings' }) }
      catch (err) { logger.error('open settings failed', err) }
    }
  }
}
</script>

<style lang="less">
@import '../../styles/mail.less';
</style>
