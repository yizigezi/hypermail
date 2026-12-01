<template>
  <div class="page">
    <header class="topbar">
      <div class="brand">HyperMail</div>
      <div class="subtitle">邮箱</div>
      <button class="settings" @click="openSettings">设置</button>
    </header>
    <main class="content">
      <section class="welcome">
        <div class="title">收件箱</div>
        <div class="hint">连接 Outlook 或 Microsoft 365 邮箱</div>
        <button class="connect" @click="connectOutlook">连接 Outlook</button>
        <div class="status">{{ status }}</div>
      </section>
      <section class="mail-list">
        <div class="list-title">邮件</div>
        <div class="empty">尚未登录</div>
      </section>
    </main>
  </div>
</template>

<script>
import { logger } from '../../utils/logger.js'

export default {
  data() { return { status: '初始框架已就绪' } },
  methods: {
    connectOutlook() {
      this.status = 'OAuth Device Code 登录流程待接入 Falcon 请求适配层'
      logger.log('Outlook connect tapped')
    },
    openSettings() {
      try { $falcon.router.push({ url: 'pages/settings/settings' }) }
      catch (err) { logger.error('open settings failed', err) }
    }
  }
}
</script>

<style scoped>
.page { width: 100%; height: 100%; background: #f5f6fa; color: #202124; font-family: sans-serif; }
.topbar { height: 48px; display: flex; align-items: center; padding: 0 18px; background: #fff; border-bottom: 1px solid #e4e6eb; }
.brand { font-size: 20px; font-weight: 700; }
.subtitle { margin-left: 14px; font-size: 14px; color: #747782; }
.settings { margin-left: auto; border: 0; background: transparent; font-size: 14px; }
.content { display: flex; height: 206px; padding: 12px 16px; box-sizing: border-box; gap: 12px; }
.welcome { width: 38%; background: #fff; padding: 14px; box-sizing: border-box; border-radius: 8px; }
.title { font-size: 18px; font-weight: 600; }
.hint { margin-top: 8px; font-size: 12px; color: #747782; }
.connect { margin-top: 16px; padding: 8px 18px; border: 0; border-radius: 6px; background: #315fce; color: #fff; font-size: 13px; }
.status { margin-top: 8px; font-size: 11px; color: #747782; }
.mail-list { flex: 1; background: #fff; padding: 14px; box-sizing: border-box; border-radius: 8px; }
.list-title { font-size: 16px; font-weight: 600; }
.empty { margin-top: 40px; text-align: center; font-size: 13px; color: #858994; }
</style>
