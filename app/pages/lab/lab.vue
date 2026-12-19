<template>
  <div class="pl-root" :style="{ '--accent': accentColor }">
    <!-- Full-screen 2.5D Interactive Canvas -->
    <canvas ref="canvasEl" class="pl-canvas"></canvas>

    <!-- 生成式实验：画面由模型针对该原理现写，在沙箱 iframe 中运行 -->
    <GeneratedStage
      v-if="isGenerated"
      ref="genStage"
      :spec="currentSpec"
      :params="params"
      :frame-html="sceneFrameHtml"
      :bottom-inset="dockInset"
      :top-inset="topInset"
      :repairing="repairing"
      @readouts="handleGeneratedReadouts"
      @repair="handleRepair"
    />

    <!-- Floating Top HUD -->
    <TopHud
      :generating="generating"
      :accent-color="accentColor"
      :demo="Boolean(demoInfo)"
      @generate="handleGenerate"
      @open-plaza="showPlaza = true"
      @open-photo="showPhoto = true"
      @open-pro="showPro = true"
    />

    <!-- Quick Flagship Strip (left below HUD) -->
    <div v-if="currentSpec" class="pl-title-strip">
      <div class="pl-title-row">
        <span class="pl-subject-tag" :style="{ background: accentColor }">
          {{ subjectLabel(currentSpec.subject) }} · {{ currentSpec.grade }}
        </span>
        <span
          v-if="isGenerated"
          class="pl-template-tag"
          :title="`画面代码由 ${currentSpec.meta?.model || '大模型'} 针对这个原理现写，并经过真实运行校验`"
        >
          AI 现写 · {{ currentSpec.meta?.model || '模型' }}
        </span>
        <span v-else-if="currentSpec.template === 'formula_lab'" class="pl-template-tag" title="离线预设的通用公式台">
          离线公式台
        </span>
        <h1 class="pl-title">{{ currentSpec.title }}</h1>
        <button
          v-if="currentSpec.evalReport"
          class="pl-eval-pill"
          :class="currentSpec.evalReport.passed ? 'ok' : 'warn'"
          @click="showEval = true"
          title="查看 elpis-eval 4 维自动校验报告"
        >
          ✓ 校验 {{ currentSpec.evalReport.score }}分
        </button>
        <button v-if="currentSpec.explain" class="pl-explain-btn" @click="showExplain = !showExplain">
          💡 原理讲解
        </button>
        <button class="pl-like-btn" @click="handleLike">
          ♥ {{ currentSpec.meta?.likes ?? 0 }}
        </button>
        <transition name="pl-fade">
          <span v-if="saveNotice" class="pl-save-pill" title="本地 data/experiments 与广场列表均已写入">
            ✓ 已保存 · 广场可找回
          </span>
        </transition>
      </div>
      <div class="pl-challenge-line">
        <span class="pl-challenge-dot" :style="{ background: accentColor }"></span>
        <span>{{ currentSpec.challenge }}</span>
      </div>
    </div>

    <!-- 模型对原理的分析 -->
    <transition name="pl-fade">
      <aside v-if="showExplain && currentSpec?.explain" class="pl-explain-card">
        <div class="pl-explain-head">
          <strong>💡 {{ currentSpec.title }}</strong>
          <button class="pl-close-btn" @click="showExplain = false">✕</button>
        </div>
        <p class="pl-explain-principle">{{ currentSpec.explain.principle }}</p>
        <ol v-if="currentSpec.explain.steps?.length" class="pl-explain-steps">
          <li v-for="s in currentSpec.explain.steps" :key="s">{{ s }}</li>
        </ol>
        <p v-if="currentSpec.ahaLine" class="pl-explain-aha">一句话：{{ currentSpec.ahaLine }}</p>
        <p v-if="currentSpec.explain.model" class="pl-explain-model">计算模型：{{ currentSpec.explain.model }}</p>
        <p class="pl-explain-note">以上内容与画面均由模型生成，自动校验只保证能运行，不保证科学上完全准确。</p>
      </aside>
    </transition>

    <!-- 在线演示（GitHub Pages）提示：数据是预生成的，不调用模型 -->
    <div v-if="demoInfo" class="pl-demo-badge">
      <strong>在线演示 · 模拟数据</strong>
      <span>不调用模型：输入原理会从 {{ demoInfo.count }} 个预生成实验中匹配</span>
      <nav>
        <a v-if="demoInfo.homeUrl" :href="demoInfo.homeUrl">← 官网</a>
        <a :href="demoInfo.repoUrl" target="_blank" rel="noopener">GitHub →</a>
      </nav>
    </div>

    <!-- Quick Experiment Switcher (left vertical pills) -->
    <nav class="pl-quick-nav" aria-label="经典实验快速切换">
      <button
        v-for="item in featuredList"
        :key="item.id"
        class="pl-quick-item"
        :class="{ active: item.id === currentSpec?.id }"
        :style="item.id === currentSpec?.id ? { borderColor: item.accentColor, color: item.accentColor } : {}"
        @click="loadExperiment(item.id)"
      >
        <span class="pl-quick-icon">{{ templateIcon(item.template) }}</span>
        <span class="pl-quick-text">{{ item.title.replace(/实验台|环形公路|电路台| · 借东风|有多可怕/g, '') }}</span>
      </button>
    </nav>

    <!-- 4-Agent SSE Generation Pipeline -->
    <AgentPipeline :visible="pipelineVisible" :steps="agentSteps" :error="genError" @close="pipelineVisible = false" />

    <!-- Right-side Live Readouts -->
    <ReadoutBar :items="currentSpec?.readouts || []" :values="readoutValues" :raw-numbers="isGenerated" />

    <!-- Bottom Floating Control Dock -->
    <ControlDock
      :spec="currentSpec"
      :params="params"
      :accent-color="accentColor"
      @update-param="handleUpdateParam"
      @trigger-action="handleTriggerAction"
      @apply-preset="handleApplyPreset"
      @reset="handleReset"
    />

    <!-- Drawers & Modals -->
    <PlazaDrawer
      :open="showPlaza"
      :items="experiments"
      :current-id="currentSpec?.id || ''"
      @close="showPlaza = false"
      @select="loadExperiment"
    />
    <ShareModal
      :open="showShare"
      :experiment-id="currentSpec?.id || ''"
      :title="currentSpec?.title || ''"
      @close="showShare = false"
    />
    <EvalModal
      :open="showEval"
      :report="currentSpec?.evalReport || null"
      @close="showEval = false"
    />
    <PhotoModal
      :open="showPhoto"
      @close="showPhoto = false"
      @generate="handleGenerate"
    />
    <ProModal :open="showPro" @close="showPro = false" />
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import GeneratedStage from './components/GeneratedStage.vue';
import TopHud from './components/TopHud.vue';
import AgentPipeline from './components/AgentPipeline.vue';
import ReadoutBar from './components/ReadoutBar.vue';
import ControlDock from './components/ControlDock.vue';
import PlazaDrawer from './components/PlazaDrawer.vue';
import ShareModal from './components/ShareModal.vue';
import EvalModal from './components/EvalModal.vue';
import PhotoModal from './components/PhotoModal.vue';
import ProModal from './components/ProModal.vue';
import { PlaylabStage } from './engine/stage.js';
import './styles/lab.less';

const canvasEl = ref(null);
const experiments = ref([]);
const currentSpec = ref(null);
const params = reactive({});
const readoutValues = reactive({});
const generating = ref(false);
const pipelineVisible = ref(false);
const agentSteps = reactive({});
const dashboardUrl = ref('/view/dashboard/schema?proj_key=studio&key=experiments');

const showPlaza = ref(false);
const showShare = ref(false);
const showEval = ref(false);
const showPhoto = ref(false);
const showPro = ref(false);
const saveNotice = ref(false);
const showExplain = ref(false);
const genStage = ref(null);
const sceneFrameHtml = ref('');
const dockInset = ref(220);
const topInset = ref(136);
const genError = ref('');
const repairing = ref(false);
// 仅在线演示版有值：{ repoUrl, count }，由模拟后端的 /api/lab/config 给出
const demoInfo = ref(null);
const isGenerated = computed(() => currentSpec.value?.template === 'generated');

let stage = null;
let hideTimer = null;
let saveNoticeTimer = null;
let dockObserver = null;

// 生成画面的可用区域：避开上方标题条和下方控制台，随它们的实际高度变化
function measureDock() {
  const dock = document.querySelector('.pl-dock');
  const strip = document.querySelector('.pl-title-strip');
  const apply = () => {
    if (dock) dockInset.value = Math.round(dock.getBoundingClientRect().height) + 30;
    if (strip) topInset.value = Math.round(strip.getBoundingClientRect().bottom) + 10;
  };
  apply();
  if (typeof ResizeObserver === 'undefined') return;
  dockObserver?.disconnect();
  dockObserver = new ResizeObserver(apply);
  if (dock) dockObserver.observe(dock);
  if (strip) dockObserver.observe(strip);
}

function handleGeneratedReadouts(vals) {
  Object.assign(readoutValues, vals);
}

async function handleRepair(errorMessage) {
  if (!currentSpec.value || repairing.value) return;
  repairing.value = true;
  try {
    const res = await fetch('/api/lab/repair', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: currentSpec.value.id, error: errorMessage }),
    });
    const json = await res.json();
    if (json?.success && json.data) {
      applySpec(json.data);
    } else {
      window.alert(`修复失败：${json?.message || '未知错误'}`);
    }
  } catch (e) {
    window.alert(`修复失败：${e?.message || e}`);
  } finally {
    repairing.value = false;
  }
}

const accentColor = computed(() => currentSpec.value?.accentColor || '#d97706');
const featuredList = computed(() => experiments.value.filter((i) => i.meta?.featured).slice(0, 7));

function subjectLabel(s) {
  const map = { math: '数学', physics: '物理', traffic: '交通', finance: '经济', history: '历史', science: '通识' };
  return map[s] || '通识';
}

function templateIcon(t) {
  const map = {
    chicken_rabbit: '🐔',
    buoyancy: '⛵',
    circuit: '💡',
    traffic: '🚗',
    compound: '📈',
    chibi: '🔥',
    flight: '✈️',
    poker_gto: '🃏',
    formula_lab: '🧪',
    generated: '✨',
  };
  return map[t] || '🧪';
}

function applySpec(spec) {
  currentSpec.value = spec;
  showExplain.value = false;
  Object.keys(readoutValues).forEach((k) => delete readoutValues[k]);
  Object.keys(params).forEach((k) => delete params[k]);
  for (const c of spec.controls || []) {
    params[c.key] = c.defaultValue;
  }
  stage?.loadSpec(spec, { ...params });
  nextTick(measureDock);
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('id', spec.id);
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history error
  }
}

async function fetchList() {
  const res = await fetch('/api/lab/list');
  const json = await res.json();
  if (json?.success && Array.isArray(json.data)) {
    experiments.value = json.data;
  }
}

async function loadExperiment(id) {
  const res = await fetch(`/api/lab/detail?id=${encodeURIComponent(id)}`);
  const json = await res.json();
  if (json?.success && json.data) {
    applySpec(json.data);
  }
}

function handleUpdateParam(key, value) {
  params[key] = value;
  stage?.setParams({ ...params });
}

function handleTriggerAction(key) {
  if (isGenerated.value) {
    genStage.value?.action(key);
    return;
  }
  stage?.triggerAction(key);
}

function handleApplyPreset(values) {
  Object.entries(values || {}).forEach(([k, v]) => {
    params[k] = v;
  });
  stage?.setParams({ ...params });
}

function handleReset() {
  if (!currentSpec.value) return;
  for (const c of currentSpec.value.controls || []) {
    params[c.key] = c.defaultValue;
  }
  stage?.loadSpec(currentSpec.value, { ...params });
  genStage.value?.reload();
}

async function handleLike() {
  if (!currentSpec.value) return;
  const res = await fetch('/api/lab/like', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: currentSpec.value.id }),
  });
  const json = await res.json();
  if (json?.success && json.data) {
    currentSpec.value.meta.likes = json.data.likes;
    const found = experiments.value.find((e) => e.id === currentSpec.value.id);
    if (found) found.meta.likes = json.data.likes;
  }
}

async function handleGenerate(prompt) {
  if (generating.value) return;
  generating.value = true;
  pipelineVisible.value = true;
  if (hideTimer) clearTimeout(hideTimer);
  Object.keys(agentSteps).forEach((k) => delete agentSteps[k]);
  genError.value = '';

  try {
    const resp = await fetch('/api/lab/generate/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    const reader = resp.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';
      for (const block of blocks) {
        const lines = block.split('\n');
        let evName = 'message';
        let dataStr = '';
        for (const ln of lines) {
          if (ln.startsWith('event:')) evName = ln.slice(6).trim();
          else if (ln.startsWith('data:')) dataStr += ln.slice(5).trim();
        }
        if (!dataStr) continue;
        try {
          const payload = JSON.parse(dataStr);
          if (evName === 'agent_step' && payload.role) {
            agentSteps[payload.role] = payload;
          } else if (evName === 'experiment_ready' && payload.experiment) {
            applySpec(payload.experiment);
            await fetchList();
            // 演示版只是打开预生成实验，没有保存任何东西
            if (!demoInfo.value) {
              saveNotice.value = true;
              if (saveNoticeTimer) clearTimeout(saveNoticeTimer);
              saveNoticeTimer = setTimeout(() => {
                saveNotice.value = false;
              }, 5200);
            }
          } else if (evName === 'error') {
            genError.value = payload.message || '生成失败';
          }
        } catch {
          // Ignore malformed chunk
        }
      }
    }
  } catch (e) {
    genError.value = `请求失败：${e?.message || e}`;
  } finally {
    generating.value = false;
    // 出错时保留面板，让用户看清失败原因
    if (!genError.value) {
      hideTimer = setTimeout(() => {
        pipelineVisible.value = false;
      }, 3200);
    }
  }
}

onMounted(async () => {
  stage = new PlaylabStage(canvasEl.value, {
    onReadouts: (vals) => {
      Object.assign(readoutValues, vals);
    },
    onParamChange: (key, val) => {
      params[key] = val;
      stage?.setParams({ ...params });
    },
  });
  stage.start();
  window.addEventListener('resize', measureDock);

  try {
    const cfgRes = await fetch('/api/lab/config');
    const cfg = await cfgRes.json();
    if (cfg?.data?.dashboardUrl) dashboardUrl.value = cfg.data.dashboardUrl;
    if (cfg?.data?.sceneFrameHtml) sceneFrameHtml.value = cfg.data.sceneFrameHtml;
    if (cfg?.data?.demo) demoInfo.value = cfg.data.demo;
  } catch {
    // Keep default
  }

  await fetchList();
  const urlId = new URLSearchParams(window.location.search).get('id');
  // 分享链接里的实验即使不在当前列表中也直接向服务端取
  if (urlId) await loadExperiment(urlId);
  if (!currentSpec.value && experiments.value.length > 0) {
    applySpec(experiments.value[0]);
  }
});

onBeforeUnmount(() => {
  stage?.destroy();
  dockObserver?.disconnect();
  window.removeEventListener('resize', measureDock);
  if (hideTimer) clearTimeout(hideTimer);
  if (saveNoticeTimer) clearTimeout(saveNoticeTimer);
});
</script>
