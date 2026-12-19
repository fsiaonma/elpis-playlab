<template>
  <transition name="pl-fade">
    <div v-if="open" class="pl-overlay" @click.self="$emit('close')">
      <div class="pl-modal pl-modal-pro">
        <div class="pl-modal-head">
          <h3>升级 Playlab Pro · 家庭互动知识游乐场</h3>
          <button class="pl-close-btn" @click="$emit('close')">✕</button>
        </div>
        <div class="pl-pro-grid">
          <div class="pl-plan-card">
            <div class="pl-plan-name">免费体验版</div>
            <div class="pl-plan-price">¥0</div>
            <ul>
              <li>社区广场所有实验免费无限玩</li>
              <li>每日 3 次 AI 概念造实验</li>
              <li>支持扫码分享给孩子游玩</li>
            </ul>
            <button class="pl-pill-btn pl-cta-full" @click="$emit('close')">当前使用中</button>
          </div>
          <div class="pl-plan-card featured">
            <div class="pl-plan-badge">家长最常选</div>
            <div class="pl-plan-name">Playlab Pro 会员</div>
            <div class="pl-plan-price">¥19.9 <small>/ 月</small></div>
            <div class="pl-plan-sub">年卡仅 ¥99 / 年（立省 58%）</div>
            <ul>
              <li>无限次拍作业题生成专属 2.5D 实验</li>
              <li>按年级 / 学科分类建立家庭错题实验馆</li>
              <li>优先使用高阶多模态模型与高清分享卡</li>
            </ul>
            <button class="pl-cta-btn pl-cta-full" @click="notice">
              立即开通（演示占位）
            </button>
          </div>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
defineProps({ open: { type: Boolean, default: false } });
const emit = defineEmits(['close']);
function notice() {
  alert('当前为本地演示版，所有实验与造实验功能均已免费开放体验！');
  emit('close');
}
</script>
