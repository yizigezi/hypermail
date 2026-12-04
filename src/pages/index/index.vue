<template>
  <div class="mail-app-page">
    <div class="mail-topbar">
      <div class="mail-wordmark" :style="{flexDirection: 'row'}">
        <text class="mail-brand">Hyper</text>
        <text class="mail-brand-accent">Mail</text>
      </div>
      <text class="mail-header-caption">邮件</text>
      <div class="mail-topbar-spacer"></div>
      <div class="mail-icon-button" @click="openSettings">
        <image class="mail-symbol" src="/assets/icons/settings.png" />
      </div>
    </div>
    <div class="mail-home-content">
      <div class="mail-home-card mail-home-account" @click="openAuth">
        <div class="mail-home-card-top">
          <text class="mail-eyebrow">MICROSOFT ACCOUNT</text>
          <text class="mail-home-card-tag">账户</text>
        </div>
        <text class="mail-home-card-title">Outlook 账户</text>
        <text class="mail-home-card-description">登录 Microsoft 账户并授权 HyperMail 访问邮箱</text>
        <div class="mail-home-card-footer">
          <text class="mail-home-card-action">进入登录流程</text>
          <text class="mail-home-card-arrow">›</text>
        </div>
      </div>
      <div class="mail-home-card mail-home-inbox">
        <div class="mail-home-card-top">
          <text class="mail-eyebrow">MAILBOX</text>
          <text class="mail-home-card-tag">待接入</text>
        </div>
        <text class="mail-home-card-title">收件箱</text>
        <text class="mail-home-card-description">账户授权完成后，在这里查看 Outlook 邮件</text>
        <div class="mail-home-card-footer">
          <text class="mail-home-muted">邮件列表尚未接入</text>
        </div>
      </div>
      <div class="mail-home-card mail-home-compose">
        <div class="mail-home-card-top">
          <text class="mail-eyebrow">COMPOSE</text>
          <text class="mail-home-card-tag">待接入</text>
        </div>
        <text class="mail-home-card-title">写邮件</text>
        <text class="mail-home-card-description">通过 Microsoft Graph 发送邮件</text>
        <div class="mail-home-card-footer">
          <text class="mail-home-muted">发送页面尚未接入</text>
        </div>
      </div>
    </div>
  </div>
</template>
<script>
export default {
  methods: {
    openAuth() {
      try { $falcon.router.push({ uri: 'pages/auth/auth' }) }
      catch (err) { console.log('[HyperMail] open auth:', err) }
    },
    openSettings() {
      try { $falcon.router.push({ uri: 'pages/settings/settings' }) }
      catch (err) { console.log('[HyperMail] open settings:', err) }
    }
  }
}
</script>
<style lang="less">
@import '../../styles/mail.less';
</style>
