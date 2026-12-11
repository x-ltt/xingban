import { forumFetch } from '../lib/forumFetch';

export const KNOWLEDGE_POST_TOPICS = ['生活经验', '家校沟通', '亲子活动', '家长互助'] as const;
export type KnowledgePostTopic = (typeof KNOWLEDGE_POST_TOPICS)[number];

export interface KnowledgePost {
  id: string;
  nickname: string;
  title: string;
  body: string;
  createdAt: string;
  topic: KnowledgePostTopic;
}

interface KnowledgePostDraft {
  nickname: string;
  title: string;
  body: string;
  topic: KnowledgePostTopic;
  submissionId: string;
}

const endpoint = '/api/knowledge/posts';

async function readResponse<T>(response: Response, errorMessage: string): Promise<T> {
  const value = await response.json().catch(() => null);
  if (!response.ok || !value) {
    throw new Error(typeof value?.error === 'string' ? value.error : errorMessage);
  }
  return value as T;
}

export async function listKnowledgePosts(signal?: AbortSignal): Promise<KnowledgePost[]> {
  const response = await forumFetch(endpoint, { cache: 'no-store', signal });
  const { posts } = await readResponse<{ posts: KnowledgePost[] }>(response, '家长分享暂时无法打开，请稍后重试。');
  return posts;
}

export async function getKnowledgePost(id: string, signal?: AbortSignal): Promise<KnowledgePost | null> {
  const response = await forumFetch(endpoint + '/' + encodeURIComponent(id), { cache: 'no-store', signal });
  if (response.status === 404) return null;
  const { post } = await readResponse<{ post: KnowledgePost }>(response, '这篇分享暂时无法打开，请稍后重试。');
  return post;
}

export async function publishKnowledgePost(draft: KnowledgePostDraft): Promise<KnowledgePost> {
  const errorMessage = '分享暂时无法发布，请保留这篇内容并重试。';
  const response = await forumFetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  }).catch(() => { throw new Error(errorMessage); });
  const { post } = await readResponse<{ post: KnowledgePost }>(response, errorMessage);
  return post;
}
