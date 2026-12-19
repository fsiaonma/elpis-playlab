<template>
  <transition name="pl-fade">
    <div v-if="visible" class="pl-pipeline">
      <div
        v-for="node in nodes"
        :key="node.role"
        class="pl-pipe-node"
        :class="`is-${node.state}`"
      >
        <span class="pl-pipe-dot">
          <template v-if="node.state === 'done'">✓</template>
          <template v-else-if="node.state === 'thinking' || node.state === 'retrying'">…</template>
          <template v-else-if="node.state === 'warn'">!</template>
          <template v-else>{{ node.index }}</template>
        </span>
        <div class="pl-pipe-text">
          <div class="pl-pipe-title">
            {{ node.title }}
            <small v-if="node.durationMs">{{ node.durationMs >= 1000 ? `${(node.durationMs / 1000).toFixed(1)}s` : `${node.durationMs}ms` }}</small>
          </div>
          <div class="pl-pipe-msg">{{ node.message }}</div>
        </div>
      </div>
      <div v-if="error" class="pl-pipe-error">
        <span>✕ 生成失败：{{ error }}</span>
        <button @click="$emit('close')">知道了</button>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  visible: { type: Boolean, default: false },
  steps: { type: Object, default: () => ({}) },
  error: { type: String, default: '' },
});
defineEmits(['close']);

const ORDER = [
  { role: 'decomposer', label: '原理分析', index: '1' },
  { role: 'designer', label: '画面编写', index: '2' },
  { role: 'builder', label: '运行校验', index: '3' },
  { role: 'verifier', label: '修复定稿', index: '4' },
];

const nodes = computed(() =>
  ORDER.map((item) => {
    const cur = props.steps[item.role];
    return {
      ...item,
      title: cur?.title || item.label,
      state: cur?.state || 'idle',
      message: cur?.message || '等待调度',
      durationMs: cur?.durationMs,
    };
  }),
);
</script>
