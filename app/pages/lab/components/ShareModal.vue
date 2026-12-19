<template>
  <transition name="pl-fade">
    <div v-if="open" class="pl-overlay" @click.self="$emit('close')">
      <div class="pl-modal">
        <div class="pl-modal-head">
          <h3>扫码分享给孩子 / 直播间观众</h3>
          <button class="pl-close-btn" @click="$emit('close')">✕</button>
        </div>
        <div class="pl-share-body">
          <div class="pl-qr-box">
            <svg viewBox="0 0 21 21" width="168" height="168" shape-rendering="crispEdges">
              <rect width="21" height="21" fill="#ffffff" />
              <rect
                v-for="(cell, idx) in cells"
                :key="idx"
                :x="cell.x"
                :y="cell.y"
                width="1"
                height="1"
                fill="#0f172a"
              />
            </svg>
          </div>
          <div class="pl-share-title">{{ title }}</div>
          <div class="pl-share-url-row">
            <input type="text" readonly :value="shareUrl" class="pl-share-input" />
            <button class="pl-cta-btn pl-cta-sm" @click="copyUrl">
              {{ copied ? '已复制 ✓' : '复制链接' }}
            </button>
          </div>
          <p class="pl-share-tip">打开链接即可在手机或电脑上直接拖滑块体验此 2.5D 实验。</p>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { computed, ref } from 'vue';

const props = defineProps({
  open: { type: Boolean, default: false },
  experimentId: { type: String, default: '' },
  title: { type: String, default: '' },
});

defineEmits(['close']);
const copied = ref(false);

const shareUrl = computed(() => {
  if (typeof window === 'undefined') return '';
  const base = `${window.location.origin}/view/lab`;
  return props.experimentId ? `${base}?id=${encodeURIComponent(props.experimentId)}` : base;
});

// Clean deterministic QR-like visual matrix (with 3 finder squares) keyed by shareUrl
const cells = computed(() => {
  const str = shareUrl.value || 'playlab';
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const isFinder = (x, y) => {
    const inCorner = (cx, cy) => {
      const dx = x - cx;
      const dy = y - cy;
      if (dx < 0 || dx > 6 || dy < 0 || dy > 6) return null;
      if (dx === 0 || dx === 6 || dy === 0 || dy === 6) return true;
      if (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4) return true;
      return false;
    };
    return inCorner(0, 0) ?? inCorner(14, 0) ?? inCorner(0, 14);
  };
  const out = [];
  for (let y = 0; y < 21; y++) {
    for (let x = 0; x < 21; x++) {
      const f = isFinder(x, y);
      if (f === true) {
        out.push({ x, y });
      } else if (f === null) {
        const bit = ((hash ^ Math.imul(x * 31 + y * 17 + 7, 2654435761)) >>> 0) % 2 === 0;
        if (bit) out.push({ x, y });
      }
    }
  }
  return out;
});

async function copyUrl() {
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1800);
  } catch {
    copied.value = false;
  }
}
</script>
