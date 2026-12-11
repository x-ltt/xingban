import { hostedExperience } from './runtime';

const storageKey = 'xingban.online.forum.v1';
const topics = ['生活经验', '家校沟通', '亲子活动', '家长互助'];
const response = (data, status = 200) => Response.json(data, { status });
const error = (message, status = 400) => response({ error: message }, status);
const clean = value => typeof value === 'string' ? value.trim() : '';
const publicComment = ({ ownerToken, ...comment }) => comment;
const publicPost = ({ submissionId, ...post }) => post;

async function useLocalForum(request, segments) {
  const state = JSON.parse(localStorage.getItem(storageKey) || '{"posts":[],"comments":[]}');
  const save = () => localStorage.setItem(storageKey, JSON.stringify(state));
  const [endpoint, rawId, commentId, action] = segments;
  const id = rawId ? decodeURIComponent(rawId) : '';
  const method = request.method;
  if (endpoint === 'discussion-activity' && method === 'GET') {
    const counts = Object.create(null);
    const cutoff = Date.now() - 7 * 86400000;
    for (const item of state.comments) {
      if (!item.withdrawn && Date.parse(item.createdAt) >= cutoff) {
        counts[item.articleId] = (counts[item.articleId] || 0) + 1;
      }
    }
    return response({ counts });
  }
  if (endpoint === 'posts') {
    if (method === 'GET') {
      if (!id) return response({ posts: state.posts.toReversed().map(publicPost) });
      const post = state.posts.find(item => item.id === id);
      return post ? response({ post: publicPost(post) }) : error('找不到这篇家长分享。', 404);
    }
    if (method !== 'POST' || id) return error('请返回家长分享查看。', 405);
    const draft = await request.json();
    const title = clean(draft.title);
    const body = clean(draft.body);
    const nickname = clean(draft.nickname) || '匿名家长';
    if (!title || title.length > 100 || !body || body.length > 4000 ||
        nickname.length > 24 || !topics.includes(draft.topic)) {
      return error('请核对标题、正文、昵称和分享主题。');
    }
    const existing = draft.submissionId && state.posts.find(item => item.submissionId === draft.submissionId);
    if (existing) return response({ post: publicPost(existing) });
    const post = {
      id: 'parent-' + crypto.randomUUID(), nickname, title, body,
      topic: draft.topic, createdAt: new Date().toISOString(), submissionId: draft.submissionId,
    };
    state.posts.push(post);
    save();
    return response({ post: publicPost(post) }, 201);
  }
  if (endpoint !== 'discussions' || !id) return error('找不到这个讨论入口。', 404);
  const thread = state.comments.filter(item => item.articleId === id);
  if (method === 'GET' && !commentId) return response({ comments: thread.map(publicComment) });
  if (method !== 'POST') return error('请返回文章查看讨论。', 405);
  const draft = await request.json();
  if (!clean(draft.ownerToken)) return error('请重新打开文章后再试。');
  if (commentId && action === 'withdraw') {
    const item = thread.find(comment => comment.id === commentId);
    if (!item) return error('这条留言已找不到。', 404);
    if (item.ownerToken !== draft.ownerToken) return error('请用发表留言的浏览器撤回。', 403);
    Object.assign(item, { withdrawn: true, body: '', nickname: '' });
    save();
    return response({ comment: publicComment(item) });
  }
  if (commentId) return error('找不到这条留言。', 404);
  const nickname = clean(draft.nickname);
  const body = clean(draft.body);
  const replyTo = draft.replyTo || null;
  if (!nickname || nickname.length > 24 || !body || body.length > 1000) {
    return error('请填写 24 字以内的昵称和 1000 字以内的留言。');
  }
  if (replyTo && !thread.some(comment => comment.id === replyTo && !comment.withdrawn)) {
    return error('这条留言暂时不能回复。', 404);
  }
  const comment = {
    id: crypto.randomUUID(), articleId: id, nickname, body, replyTo, withdrawn: false,
    ownerToken: draft.ownerToken, createdAt: new Date().toISOString(),
  };
  state.comments.push(comment);
  save();
  return response({ comment: publicComment(comment) }, 201);
}


// The hosted demo stores only locally entered posts and discussion replies.
export async function forumFetch(path, options) {
  if (!hostedExperience) return fetch(path, options);
  const url = new URL(path, location.href);
  const request = new Request(url, options);
  request.signal.throwIfAborted();
  try {
    return await useLocalForum(request, url.pathname.slice('/api/knowledge/'.length).split('/'));
  } catch {
    return error('浏览器暂时无法保存或读取。请检查浏览器存储设置后重试。', 500);
  }
}
