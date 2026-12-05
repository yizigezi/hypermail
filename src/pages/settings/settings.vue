<template>
  <div class="mail-app-page">
    <div class="mail-topbar">
      <div class="mail-icon-button" @click="back">
        <image class="mail-symbol" src="/assets/icons/arrow_back.png" />
      </div>
      <text class="mail-settings-title">设置</text>
      <div class="mail-topbar-spacer"></div>
      <text class="mail-header-caption">HyperMail</text>
    </div>

    <div class="mail-settings-content">
      <div class="mail-settings-card">
        <text class="mail-eyebrow">账户与配置</text>
        <div class="mail-setting-row">
          <text class="mail-setting-label">账户</text>
          <text class="mail-setting-value">{{ accountStatus }}</text>
        </div>
        <div class="mail-setting-row">
          <text class="mail-setting-label">Microsoft Client ID</text>
          <text class="mail-setting-value">在 src/config/mail.js 配置</text>
        </div>
        <div v-if="isSignedIn" class="mail-setting-row mail-setting-session">
          <text class="mail-setting-label">会话</text>
          <div class="mail-secondary-action mail-settings-signout" @click="signOut">
            <text class="mail-secondary-label">退出 Outlook</text>
          </div>
        </div>
      </div>

      <div class="mail-security-card">
        <text class="mail-eyebrow">安全提示</text>
        <text class="mail-security-title">Microsoft Entra 公共客户端</text>
        <text class="mail-security-description">不要在设备端保存 Client Secret。刷新令牌由凭证密钥加密，并在启动时解锁；这不是硬件级安全保护。</text>
      </div>
    </div>
  </div>
</template>
<script>
import { tokenManager } from '../../services/oauth/microsoft-auth.js'

export default {
  data() {
    return {
      accountStatus: '正在读取…',
      isSignedIn: false
    }
  },
  created() {
    this.restoreAccount()
  },
  methods: {
    async restoreAccount() {
      try {
        const status = await tokenManager.restore()
        this.isSignedIn = status.isSignedIn
        this.accountStatus = status.isSignedIn ? 'Outlook 已连接' : '尚未连接'
      } catch (error) {
        this.accountStatus = '状态不可用'
      }
    },
    async signOut() {
      try {
        await tokenManager.signOut()
        this.isSignedIn = false
        this.accountStatus = '尚未连接'
      } catch (error) {
        this.accountStatus = '无法清除登录信息'
      }
    },
    back() { try { $falcon.router.back() } catch (err) { console.log('[HyperMail] back:', err) } }
  }
}
</script>
<style lang="less">
@import '../../styles/mail.less';
</style>
