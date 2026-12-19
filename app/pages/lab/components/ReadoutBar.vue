<template>
  <aside v-if="items.length" class="pl-readouts">
    <div
      v-for="rd in items"
      :key="rd.key"
      class="pl-readout-card"
      :class="`accent-${rd.accent || 'neutral'}`"
    >
      <div class="pl-readout-label">{{ rd.label }}</div>
      <div class="pl-readout-val">
        <span class="pl-readout-num">{{ rawNumbers ? formatRaw(values[rd.key], rd.precision) : formatVal(values[rd.key], rd.precision) }}</span>
        <span v-if="rd.unit" class="pl-readout-unit">{{ rd.unit }}</span>
      </div>
    </div>
  </aside>
</template>

<script setup>
defineProps({
  items: { type: Array, default: () => [] },
  values: { type: Object, default: () => ({}) },
  /** 生成式实验：如实显示大数值，不把 ≥999 当作无穷 */
  rawNumbers: { type: Boolean, default: false },
});

function formatRaw(val, precision = 1) {
  const n = Number(val);
  if (val === undefined || val === null || !Number.isFinite(n)) return '—';
  const abs = Math.abs(n);
  if (abs >= 1e8) return `${(n / 1e8).toFixed(2)}亿`;
  if (abs >= 1e5) return `${(n / 1e4).toFixed(1)}万`;
  if (abs >= 1000) return n.toFixed(Math.min(precision ?? 1, 1));
  return n.toFixed(precision ?? 1);
}

function formatVal(val, precision = 1) {
  const n = Number(val);
  if (!Number.isFinite(n)) return '—';
  if (Math.abs(n) >= 999 && precision <= 1) return '∞';
  return n.toFixed(precision ?? 1);
}
</script>
