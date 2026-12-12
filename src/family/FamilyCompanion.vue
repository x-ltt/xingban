<script setup lang="ts">
import { computed, ref } from 'vue';
import { CHILD_COURSE_CARDS } from '../data/courses';
import { KNOWLEDGE_ARTICLES } from '../data/knowledge';
import FamilyDialog from './FamilyDialog.vue';

defineProps<{section:string;stopped:boolean}>();
defineEmits<{ close:[]; note:[string]; find:[string]; review:[] }>();
const text = ref('');
const catalog = [
  ...CHILD_COURSE_CARDS.map(c => ({ title:c.title, description:c.presentation?.summary || c.goal, path:'/family/courses', query:{code:c.code} })),
  ...KNOWLEDGE_ARTICLES.map(a => ({ title:a.title, description:a.summary, path:'/family/knowledge', query:{article:a.id} })),
];
const matches = computed(() => {
  const phrase = text.value.trim().replace(/[，。！？、\s]/g,'');
  if (!phrase) return [];
  const terms = new Set(phrase.length===1 ? [phrase] : Array.from({ length: phrase.length-1 },(_,i)=>phrase.slice(i,i+2)));
  return catalog.map(item => {
    let score=0;
    for (const term of terms) {
      if (item.title.includes(term)) score+=3;
      else if (item.description.includes(term)) score++;
    }
    return { item, score };
  }).filter(hit=>hit.score>0).sort((a,b)=>b.score-a.score).slice(0,3);
});
</script>
<template>
  <FamilyDialog title="点点能帮你什么？" @close="$emit('close')">
    <div class="hello">
      <img src="/media/diandian-star.webp" width="72" height="72" alt="">
      <p v-if="stopped">刚才已经停下了。先收起任务，等孩子自己决定是否继续。</p>
      <p v-else-if="section==='card'">只改一处可以直接点字段。想保留其他安排，用「补充一句」。不确定的地方留空就好。</p>
      <p v-else-if="section==='quick'">写下看到的动作或听到的原话。猜测可以用“我猜”开头，结果不确定时留空。</p>
      <p v-else-if="section==='review'">换了材料、提示或步骤时，先分别看看当时发生了什么。</p>
      <p v-else>写下刚才发生的事，我可以帮你整理。也可以输入关键词，找活动和文章。</p>
    </div>
    <label>想记下或查找什么？<textarea v-model="text" maxlength="160" placeholder="例如，出门前孩子想自己收书包"></textarea></label>
    <div class="ty-actions">
      <button class="primary" @click="$emit('note',text)">打开记一句</button>
      <button v-if="!stopped" @click="$emit('find',text)">找家里的办法</button>
      <button @click="$emit('review')">看支持条件差异</button>
    </div>
    <div v-if="text.trim() && !stopped" aria-live="polite" class="ty-link-list">
      <p>{{ matches.length ? '按关键词找到的活动与文章' : '暂时没找到相关内容，可以换个短词。' }}</p>
      <RouterLink v-for="{item} in matches" :key="item.title" :to="{path:item.path,query:item.query}" @click="$emit('close')">{{ item.title }}</RouterLink>
    </div>
  </FamilyDialog>
</template>
<style scoped>
.hello { display:flex; align-items:center; gap:10px; margin-block:10px 16px }
</style>
