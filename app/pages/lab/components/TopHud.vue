<template>
  <header class="pl-hud">
    <a class="pl-brand" :href="homeUrl" title="回到官网首页">
      <!-- Playlab 图标：烧瓶里一个播放键，底色跟随当前实验的主题色 -->
      <svg class="pl-brand-icon" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" :fill="accentColor" />
        <g fill="none" stroke="#170b33" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12.6 6.6h6.8" />
          <path d="M14 6.6v6.1L8.4 22.4a2.1 2.1 0 0 0 1.8 3.2h11.6a2.1 2.1 0 0 0 1.8-3.2L18 12.7V6.6" />
        </g>
        <path d="M14.1 16.9v5.4a.6.6 0 0 0 .9.5l4.5-2.7a.6.6 0 0 0 0-1l-4.5-2.7a.6.6 0 0 0-.9.5z" fill="#170b33" />
      </svg>
      <span class="pl-brand-name">Playlab</span>
      <span class="pl-brand-sub">万物互联实验室</span>
    </a>

    <form class="pl-prompt-bar" @submit.prevent="submit">
      <input
        v-model="draft"
        type="text"
        class="pl-prompt-input"
        :placeholder="demo ? '在线演示：试试 潮汐 / 彩虹 / 杠杆 / 通货膨胀（从预生成实验中匹配）' : '输入任意原理或道理：潮汐是怎么形成的 / 电灯为什么会亮 / 边际效用递减…'"
        :disabled="generating"
      />
      <button
        type="button"
        class="pl-icon-btn"
        title="拍作业题生成"
        @click="$emit('open-photo')"
      >
        📷
      </button>
      <button
        type="submit"
        class="pl-cta-btn"
        :style="{ background: accentColor }"
        :disabled="generating"
      >
        <span v-if="generating" class="pl-spinner"></span>
        <span>{{ generating ? (demo ? '匹配中…' : '生成中（约1分钟）') : '✨ 造实验' }}</span>
      </button>
    </form>

    <div class="pl-hud-actions">
      <!-- 桌面端广场常驻左侧，这个按钮只在窄屏出现 -->
      <button class="pl-pill-btn pl-plaza-toggle" @click="$emit('open-plaza')">广场</button>
    </div>
  </header>
</template>

<script setup>
import { ref } from 'vue';

const props = defineProps({
  generating: { type: Boolean, default: false },
  accentColor: { type: String, default: '#d97706' },
  demo: { type: Boolean, default: false },
  homeUrl: { type: String, default: '/' },
});

const emit = defineEmits(['generate', 'open-plaza', 'open-photo']);
const draft = ref('');

function submit() {
  if (props.generating) return;
  const text = draft.value.trim() || '为什么高速公路上也会幽灵堵车？';
  emit('generate', text);
}
</script>
