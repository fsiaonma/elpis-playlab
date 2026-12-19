<template>
  <section v-if="spec" class="pl-dock">
    <div class="pl-dock-top">
      <div class="pl-presets">
        <span class="pl-presets-tag">场景预设</span>
        <button
          v-for="preset in spec.presets || []"
          :key="preset.label"
          class="pl-preset-chip"
          @click="$emit('apply-preset', preset.values)"
        >
          {{ preset.label }}
        </button>
      </div>
      <div class="pl-dock-tools">
        <button class="pl-reset-btn" @click="$emit('reset')">↺ 重置</button>
      </div>
    </div>

    <div class="pl-controls-grid">
      <div
        v-for="ctrl in spec.controls || []"
        :key="ctrl.key"
        class="pl-ctrl"
        :class="`is-${ctrl.type}`"
      >
        <template v-if="ctrl.type === 'slider'">
          <div class="pl-ctrl-head">
            <label :for="`c-${ctrl.key}`">{{ ctrl.label }}</label>
            <span class="pl-ctrl-val" :style="{ color: accentColor }">
              {{ formatNum(params[ctrl.key], ctrl.step) }}<small>{{ ctrl.unit || '' }}</small>
            </span>
          </div>
          <input
            :id="`c-${ctrl.key}`"
            type="range"
            class="pl-slider"
            :style="{ '--accent': accentColor, '--pct': sliderPct(ctrl) }"
            :min="ctrl.min"
            :max="effectiveMax(ctrl)"
            :step="ctrl.step || 1"
            :value="params[ctrl.key]"
            @input="onSlider(ctrl.key, $event.target.value)"
          />
        </template>

        <template v-else-if="ctrl.type === 'segment'">
          <div class="pl-ctrl-head">
            <label>{{ ctrl.label }}</label>
          </div>
          <div class="pl-segment">
            <button
              v-for="opt in ctrl.options || []"
              :key="String(opt.value)"
              type="button"
              class="pl-seg-btn"
              :class="{ active: String(params[ctrl.key]) === String(opt.value) }"
              :style="String(params[ctrl.key]) === String(opt.value) ? { background: accentColor } : {}"
              @click="$emit('update-param', ctrl.key, opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </template>

        <template v-else-if="ctrl.type === 'toggle'">
          <div class="pl-toggle-row" @click="$emit('update-param', ctrl.key, !params[ctrl.key])">
            <span class="pl-toggle-label">{{ ctrl.label }}</span>
            <button
              type="button"
              class="pl-switch"
              :class="{ on: Boolean(params[ctrl.key]) }"
              :style="params[ctrl.key] ? { background: accentColor } : {}"
            >
              <span class="pl-switch-knob"></span>
            </button>
          </div>
        </template>

        <template v-else-if="ctrl.type === 'action'">
          <button
            type="button"
            class="pl-action-btn"
            :style="{ background: accentColor }"
            @click="$emit('trigger-action', ctrl.key)"
          >
            ▶ {{ ctrl.label }}
          </button>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup>
const props = defineProps({
  spec: { type: Object, default: null },
  params: { type: Object, default: () => ({}) },
  accentColor: { type: String, default: '#d97706' },
});

const emit = defineEmits(['update-param', 'trigger-action', 'apply-preset', 'reset']);

function onSlider(key, raw) {
  const num = Number(raw);
  emit('update-param', key, num);
  if (props.spec?.template === 'chicken_rabbit' && key === 'totalHeads') {
    const curRabbits = Number(props.params.rabbits || 0);
    if (curRabbits > num) {
      emit('update-param', 'rabbits', num);
    }
  }
}

function effectiveMax(ctrl) {
  if (props.spec?.template === 'chicken_rabbit' && ctrl.key === 'rabbits') {
    return Number(props.params.totalHeads || ctrl.max || 40);
  }
  return ctrl.max;
}

function sliderPct(ctrl) {
  const min = Number(ctrl.min ?? 0);
  const max = Number(effectiveMax(ctrl) ?? 100);
  const val = Number(props.params[ctrl.key] ?? min);
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  return `${Math.max(0, Math.min(100, pct))}%`;
}

function formatNum(v, step = 1) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '0';
  const decimals = String(step).includes('.') ? String(step).split('.')[1].length : 0;
  return n.toFixed(decimals);
}
</script>
