import { ref } from 'vue';
import type { ModelUsage } from './chatTypes';

// 每次打开童屿同行单独统计，由 DeepSeek 返回实际用量时才记录。
export const petUsage = ref({ messages: 0, searches: 0, tokens: 0 });

export function recordPetUsage(usage?: ModelUsage) {
  if (!usage) return;
  petUsage.value.messages += 1;
  petUsage.value.searches += usage.searches;
  petUsage.value.tokens += usage.inputTokens + usage.outputTokens;
}
