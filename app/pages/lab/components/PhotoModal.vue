<template>
  <transition name="pl-fade">
    <div v-if="open" class="pl-overlay" @click.self="$emit('close')">
      <div class="pl-modal">
        <div class="pl-modal-head">
          <h3>📷 拍作业题 · 15 秒生成专属实验</h3>
          <button class="pl-close-btn" @click="$emit('close')">✕</button>
        </div>
        <div class="pl-photo-body">
          <label class="pl-upload-zone">
            <input type="file" accept="image/*" hidden @change="onFile" />
            <img v-if="preview" :src="preview" class="pl-upload-preview" alt="作业题预览" />
            <div v-else class="pl-upload-placeholder">
              <div class="pl-upload-icon">📸</div>
              <div>点击上传作业本/课本题目照片</div>
              <small>支持 PNG / JPG，上传后可核对或编辑题干</small>
            </div>
          </label>

          <textarea
            v-model="question"
            rows="3"
            class="pl-textarea"
            placeholder="核对或直接输入题目，例如：笼子里有鸡和兔共 20 个头，56 只脚，鸡兔各有多少只？"
          ></textarea>

          <div class="pl-sample-row">
            <span>示例题：</span>
            <button
              v-for="s in SAMPLES"
              :key="s"
              type="button"
              class="pl-preset-chip"
              @click="question = s"
            >
              {{ s.slice(0, 12) }}…
            </button>
          </div>

          <button class="pl-cta-btn pl-cta-full" @click="submit">
            ✨ 生成专属 2.5D 实验
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { ref } from 'vue';

defineProps({ open: { type: Boolean, default: false } });
const emit = defineEmits(['close', 'generate']);
const preview = ref('');
const question = ref('');

const SAMPLES = [
  '鸡兔同笼，上有 20 个头，下有 56 只脚，求鸡兔各几只？',
  '把一块铁块挂在弹簧秤下浸入盐水，浮力和弹簧秤读数怎么变？',
  '欧姆定律：电压 12V 不变，电阻变化时电流怎么变化？',
];

function onFile(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    preview.value = String(reader.result || '');
    if (!question.value) {
      question.value = SAMPLES[0];
    }
  };
  reader.readAsDataURL(file);
}

function submit() {
  const text = question.value.trim() || SAMPLES[0];
  emit('generate', text);
  emit('close');
}
</script>
