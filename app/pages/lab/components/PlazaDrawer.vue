<template>
  <transition name="pl-fade">
    <div v-if="open" class="pl-overlay" @click.self="$emit('close')">
      <aside class="pl-drawer">
        <div class="pl-drawer-head">
          <div>
            <h3>互动实验广场</h3>
            <p>精选实验 + 你用任意原理生成的实验，都保存在这里</p>
          </div>
          <button class="pl-close-btn" @click="$emit('close')">✕</button>
        </div>

        <div class="pl-filter-row">
          <button
            v-for="tab in SUBJECTS"
            :key="tab.value"
            class="pl-filter-chip"
            :class="{ active: activeSubject === tab.value }"
            @click="activeSubject = tab.value"
          >
            {{ tab.label }}
          </button>
        </div>

        <div class="pl-plaza-list">
          <article
            v-for="item in filtered"
            :key="item.id"
            class="pl-plaza-card"
            :class="{ current: item.id === currentId }"
            @click="select(item)"
          >
            <div class="pl-plaza-badge" :style="{ background: item.accentColor }">
              {{ subjectLabel(item.subject) }}
            </div>
            <div class="pl-plaza-body">
              <div class="pl-plaza-title">
                {{ item.title }}
                <span v-if="item.meta?.featured" class="pl-star">精选</span>
                <span v-else-if="item.template === 'generated'" class="pl-star pl-star-ai">AI 现写</span>
              </div>
              <div class="pl-plaza-sub">{{ item.subtitle }}</div>
              <div class="pl-plaza-meta">
                <span>{{ item.grade }}</span>
                <span>校验 {{ item.evalReport?.score ?? 100 }} 分</span>
                <span>♥ {{ item.meta?.likes ?? 0 }}</span>
              </div>
            </div>
          </article>
        </div>
      </aside>
    </div>
  </transition>
</template>

<script setup>
import { computed, ref } from 'vue';

const props = defineProps({
  open: { type: Boolean, default: false },
  items: { type: Array, default: () => [] },
  currentId: { type: String, default: '' },
});

const emit = defineEmits(['close', 'select']);
const activeSubject = ref('all');

const SUBJECTS = [
  { value: 'all', label: '全部' },
  { value: 'math', label: '数学' },
  { value: 'physics', label: '物理' },
  { value: 'traffic', label: '交通' },
  { value: 'finance', label: '经济' },
  { value: 'history', label: '历史' },
  { value: 'science', label: '通识' },
];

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
