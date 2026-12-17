<script setup lang="ts">
import { ref } from 'vue';
import { DEFAULT_SETTINGS, type SettingsPrefs } from '../lib/settings';
import { storeSettings, homeFocus, saveFocus } from './preferences';
const settings = defineModel<SettingsPrefs>({ required: true });
const status = ref('');
const focus = ref(homeFocus.value);
function save() {
  try {
    storeSettings(settings.value);
    saveFocus(focus.value);
    status.value = '已保存这台设备的显示偏好。';
  } catch {
    status.value = '浏览器无法保存，当前页面仍可使用。';
  }
}
</script>
<template>
  <section class="ty-sheet">
    <h2>显示与无障碍</h2>
    <div class="ty-form-grid" @change="status = ''">
      <label
        >首页优先显示<select v-model="focus">
          <option value="change">讲清安排</option>
          <option value="express">我想说</option>
          <option value="activity">今天的活动</option>
        </select></label
      >
      <label
        >配色<select v-model="settings.palette">
          <option value="cream">暖米白</option>
          <option value="paper">纸白</option>
        </select></label
      >
      <label
        >正文字号<select v-model="settings.readingScale">
          <option v-for="s in [1, 1.1, 1.2, 1.4]" :key="s" :value="s">{{ Math.round(s * 100) }}%</option>
        </select></label
      >
      <label class="ty-check"
        ><input
          type="checkbox"
          v-model="settings.contrast"
          true-value="high"
          false-value="normal"
        />高对比度</label
      >
      <label class="ty-check"
        ><input
          type="checkbox"
          v-model="settings.focusRing"
          true-value="always"
          false-value="auto"
        />始终显示键盘焦点</label
      >
      <label class="ty-check"><input type="checkbox" v-model="settings.reduceMotion" />减少动效</label>
      <label class="ty-check"><input type="checkbox" v-model="settings.petVisible" />显示点点伙伴</label>
      <small>关闭后隐藏小助手和游戏中的点点形象，故事文字仍保留角色名字。</small>
    </div>
    <div class="ty-actions">
      <button @click="save">保存显示偏好</button
      ><button
        class="ghost"
        @click="
          settings = { ...DEFAULT_SETTINGS };
          focus = 'change';
          status = '';
        "
      >
        恢复默认显示
      </button>
    </div>
    <p role="status">{{ status }}</p>
  </section>
</template>
