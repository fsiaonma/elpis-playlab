<template>
  <div class="pl-gen-stage" :style="{ top: `${topInset}px`, bottom: `${bottomInset}px` }">
    <!-- 模型写的画面代码只在这个无同源权限的沙箱 iframe 里运行 -->
    <iframe
      v-if="frameHtml"
      ref="frameEl"
      class="pl-gen-frame"
      sandbox="allow-scripts"
      :srcdoc="frameHtml"
      title="生成的原理画面"
    ></iframe>

    <div v-if="error" class="pl-gen-error">
      <div class="pl-gen-error-title">这个画面运行时出错了</div>
      <div class="pl-gen-error-msg">{{ error }}</div>
      <button class="pl-gen-error-btn" :disabled="repairing" @click="$emit('repair', error)">
        {{ repairing ? '模型正在修复…（约 30~60 秒）' : '让模型带着这个错误自动修复' }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps({
  spec: { type: Object, default: null },
  params: { type: Object, default: () => ({}) },
  frameHtml: { type: String, default: '' },
  bottomInset: { type: Number, default: 220 },
  topInset: { type: Number, default: 136 },
  repairing: { type: Boolean, default: false },
});
const emit = defineEmits(['readouts', 'repair']);

const frameEl = ref(null);
const error = ref('');
let ready = false;

function plain(obj) {
  return JSON.parse(JSON.stringify(obj || {}));
}

function send(msg) {
  frameEl.value?.contentWindow?.postMessage(msg, '*');
}

function loadScene() {
  if (!ready || !props.spec?.sceneCode) return;
  error.value = '';
  send({ type: 'load', code: props.spec.sceneCode, params: plain(props.params) });
}

function onMessage(ev) {
  if (!frameEl.value || ev.source !== frameEl.value.contentWindow) return;
  const msg = ev.data || {};
  if (msg.type === 'scene_ready') {
    ready = true;
    loadScene();
  } else if (msg.type === 'scene_readouts') {
    emit('readouts', msg.values || {});
  } else if (msg.type === 'scene_error') {
    error.value = String(msg.message || '未知错误');
  }
}

watch(
  () => [props.spec?.id, props.spec?.sceneCode],
  () => loadScene(),
);
watch(
  () => props.params,
  (p) => {
    if (ready) send({ type: 'params', params: plain(p) });
  },
  { deep: true },
);

onMounted(() => window.addEventListener('message', onMessage));
onBeforeUnmount(() => window.removeEventListener('message', onMessage));

defineExpose({
  action: (key) => send({ type: 'action', key }),
  reload: loadScene,
});
</script>
