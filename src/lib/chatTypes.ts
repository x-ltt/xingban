/** 对话消息类型（独立文件，便于父组件与子组件共享，也便于测试） */
import type { ReplyAction } from './petDialog';

export interface ChatSource {
  url: string;
  title: string;
}

export interface ModelUsage {
  inputTokens: number;
  cachedInputTokens: number | null;
  outputTokens: number;
  searches: number;
}

export interface ChatMsg {
  id: number;
  who: 'me' | 'pet';
  text: string;
  actions?: ReplyAction[];
  sources?: ChatSource[];
  understood?: boolean;
  packingCard?: {
    title: string;
    path: string;
    stepIndex: number;
    completed?: boolean;
  };
  observationDraft?: boolean;
}
