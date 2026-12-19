<template>
  <!-- 广场：桌面端常驻在画面左侧；窄屏收成抽屉，由顶栏的「广场」按钮打开 -->
  <div class="pl-plaza-scrim" :class="{ open }" @click="$emit('close')"></div>
  <aside class="pl-plaza" :class="{ open }" aria-label="实验广场">
    <div class="pl-plaza-head">
      <h3>广场</h3>
      <span class="pl-plaza-count">{{ filtered.length }} 个实验</span>
      <button class="pl-close-btn pl-plaza-close" aria-label="关闭广场" @click="$emit('close')">✕</button>
    </div>

    <div class="pl-filter-row">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        class="pl-filter-chip"
        :class="{ active: activeSubject === tab.value }"
        @click="activeSubject = tab.value"
      >
        {{ tab.label }}
      </button>
    </div>

    <div class="pl-plaza-list">
      <button
        v-for="item in filtered"
        :key="item.id"
        type="button"
        class="pl-plaza-card"
        :class="{ current: item.id === currentId }"
        :style="{ '--card-accent': item.accentColor }"
        :title="item.subtitle"
        @click="select(item)"
      >
        <span class="pl-plaza-badge">{{ subjectLabel(item.subject) }}</span>
        <span class="pl-plaza-body">
          <span class="pl-plaza-title">{{ item.title }}</span>
          <span class="pl-plaza-meta">
            <span v-if="item.meta?.featured" class="pl-star">精选</span>
            <span v-else-if="item.template === 'generated'" class="pl-star pl-star-ai">AI 现写</span>
            <span>{{ item.grade }}</span>
            <span>♥ {{ item.meta?.likes ?? 0 }}</span>
          </span>
        </span>
      </button>
      <p v-if="!filtered.length" class="pl-plaza-empty">这个学科下还没有实验</p>
    </div>
  </aside>
</template>

<script setup>
import { computed, ref } from 'vue';

const props = defineProps({
  /** 仅窄屏抽屉用；桌面端面板始终可见 */
  open: { type: Boolean, default: false },
  items: { type: Array, default: () => [] },
  currentId: { type: String, default: '' },
});

const emit = defineEmits(['close', 'select']);
const activeSubject = ref('all');

const SUBJECTS = [
  { value: 'math', label: '数学' },
  { value: 'physics', label: '物理' },
  { value: 'traffic', label: '交通' },
  { value: 'finance', label: '经济' },
  { value: 'history', label: '历史' },
  { value: 'science', label: '通识' },
];

// 只列出广场里确实有实验的学科
const tabs = computed(() => [
  { value: 'all', label: '全部' },
  ...SUBJECTS.filter((s) => props.items.some((i) => i.subject === s.value)),
]);

const filtered = computed(() => {
  if (activeSubject.value === 'all') return props.items;
  return props.items.filter((i) => i.subject === activeSubject.value);
});

function subjectLabel(s) {
  return SUBJECTS.find((t) => t.value === s)?.label || '通识';
}

function select(item) {
  emit('select', item.id);
  emit('close');
}
</script>
