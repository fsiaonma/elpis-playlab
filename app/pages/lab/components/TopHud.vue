<template>
  <header class="pl-hud">
    <div class="pl-brand" @click="$emit('open-plaza')">
      <span class="pl-brand-dot" :style="{ background: accentColor }"></span>
      <span class="pl-brand-name">Playlab</span>
      <span class="pl-brand-sub">万物互动实验室</span>
    </div>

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
      <button class="pl-pill-btn" @click="$emit('open-plaza')">广场</button>
      <button class="pl-pill-btn pl-pill-pro" @click="$emit('open-pro')">Pro</button>
    </div>
  </header>
</template>

<script setup>
import { ref } from 'vue';

const props = defineProps({
  generating: { type: Boolean, default: false },
  accentColor: { type: String, default: '#d97706' },
  demo: { type: Boolean, default: false },
});

const emit = defineEmits(['generate', 'open-plaza', 'open-photo', 'open-pro']);
const draft = ref('');

function submit() {
  if (props.generating) return;
  const text = draft.value.trim() || '为什么高速公路上也会幽灵堵车？';
  emit('generate', text);
}
</script>
