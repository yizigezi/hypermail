<template>
  <div class="page">
    <header class="topbar"><button @click="back">返回</button><div class="title">设置</div></header>
    <main class="content">
      <div class="row"><div class="label">账户</div><div class="value">尚未连接</div></div>
      <div class="row"><div class="label">Microsoft Client ID</div><div class="value">在 src/config/mail.js 配置</div></div>
      <div class="note">请使用 Microsoft Entra 公共客户端应用。不要在设备端保存 Client Secret。</div>
    </main>
  </div>
</template>
<script>
export default {
  methods: {
    back() { try { $falcon.router.back() } catch (err) { console.log('[HyperMail] back:', err) } }
  }
}
</script>
<style scoped>
.page { width: 100%; height: 100%; background: #f5f6fa; color: #202124; font-family: sans-serif; }
.topbar { height: 48px; display: flex; align-items: center; padding: 0 16px; background: #fff; border-bottom: 1px solid #e4e6eb; }
.topbar button { border: 0; background: transparent; }
.title { margin-left: 20px; font-size: 18px; font-weight: 600; }
.content { padding: 14px 18px; }
.row { display: flex; align-items: center; height: 44px; border-bottom: 1px solid #e3e5e9; font-size: 13px; }
.label { width: 42%; color: #626772; }
.value { flex: 1; }
.note { margin-top: 18px; font-size: 12px; color: #777d88; }
</style>
