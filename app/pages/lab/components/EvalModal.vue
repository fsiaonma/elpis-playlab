<template>
  <transition name="pl-fade">
    <div v-if="open && report" class="pl-overlay" @click.self="$emit('close')">
      <div class="pl-modal">
        <div class="pl-modal-head">
          <div>
            <h3>自动校验报告（elpis-eval Rubric）</h3>
            <p>耗时 {{ report.durationMs }}ms · 校验轮次 {{ report.attempts }} 次</p>
          </div>
          <button class="pl-close-btn" @click="$emit('close')">✕</button>
        </div>

        <div class="pl-eval-hero" :class="report.passed ? 'ok' : 'warn'">
          <span class="pl-eval-score">{{ report.score }}</span>
          <span class="pl-eval-total">/ 100</span>
          <span class="pl-eval-status">{{ report.passed ? '通过发布门槛' : '需关注' }}</span>
        </div>

        <div class="pl-eval-dims">
          <div v-for="dim in report.dimensions || []" :key="dim.id" class="pl-eval-dim">
            <div class="pl-eval-dim-head">
              <span>{{ dim.passed ? '✅' : '⚠️' }} {{ dim.label }}</span>
              <strong>{{ dim.score }} / {{ dim.maxScore }}</strong>
            </div>
            <div class="pl-eval-dim-desc">{{ (dim.details || []).join('；') }}</div>
          </div>
        </div>

        <div v-if="report.repairs?.length" class="pl-eval-repairs">
          <strong>Auto-Repair 自愈记录：</strong>
          <ul>
            <li v-for="r in report.repairs" :key="r">{{ r }}</li>
          </ul>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
defineProps({
  open: { type: Boolean, default: false },
  report: { type: Object, default: null },
});
defineEmits(['close']);
</script>
