import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const endpoint = '/api/knowledge/discussions';
const activityEndpoint = '/api/knowledge/discussion-activity';
const activityWindowMs = 30 * 24 * 60 * 60 * 1000;
const route = /^([a-z0-9][a-z0-9_-]{0,79})(?:\/([a-f0-9-]{36})\/withdraw)?$/;
const postEndpoint = '/api/knowledge/posts';
const postIdPattern = /^parent-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const postTopics = new Set(['生活经验', '家校沟通', '亲子活动', '家长互助']);
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

class ForumError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(res, status, value, headers = {}) {
  if (res.destroyed) return;
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(JSON.stringify(value));
}

function isLocalRequest(req) {
  const host = req.headers.host?.toLowerCase();
  if (
    !loopback.has(req.socket.remoteAddress) ||
    !/^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/.test(host ?? '')
  ) {
    return false;
  }
  const protocol = req.socket.encrypted ? 'https' : 'http';
  let hostOrigin;
  try {
    hostOrigin = new URL(`${protocol}://${host}`).origin;
  } catch {
    return false;
  }
  const origin = req.headers.origin;
  const fetchSite = req.headers['sec-fetch-site'];
  return (
    fetchSite !== 'cross-site' &&
    fetchSite !== 'same-site' &&
    (origin === undefined || origin.toLowerCase() === hostOrigin)
  );
}

async function readBody(req, noun = '留言', maxBytes = 16 * 1024) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new ForumError(415, '请通过童屿同行发送内容。');
  }
  if (Number(req.headers['content-length']) > maxBytes) {
    req.resume();
    throw new ForumError(413, noun + '太长了，请缩短后再发送。');
  }

  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > maxBytes) {
      req.resume();
      throw new ForumError(413, noun + '太长了，请缩短后再发送。');
    }
    chunks.push(chunk);
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ForumError(400, noun + '格式有误，请重新发送。');
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new ForumError(400, noun + '格式有误，请重新发送。');
  }
  return payload;
}

function ownerHash(token) {
  if (typeof token !== 'string' || !/^[a-zA-Z0-9_-]{32,128}$/.test(token)) {
    throw new ForumError(400, '讨论会话已失效，请刷新页面后重试。');
  }
  return createHash('sha256').update(token).digest('hex');
}

function readText(value, limit, error) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed || trimmed.length > limit) throw new ForumError(400, error);
  return trimmed;
}

function publicComment({ id, nickname, body, createdAt, replyTo, withdrawn }) {
  return {
    id,
    nickname: withdrawn ? '' : nickname,
    body: withdrawn ? '' : body,
    createdAt,
    replyTo,
    withdrawn,
  };
}

function defaultDataDirectory() {
  const localData =
    process.env.LOCALAPPDATA ||
    (process.platform === 'win32'
      ? join(homedir(), 'AppData', 'Local')
      : process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'));
  return process.env.XINGBAN_FORUM_DATA_DIR || join(localData, 'SERA-Xingban', 'knowledge-forum');
}

function createStore(dataDir, name) {
  const storePath = join(dataDir, name + '.json');
  let writes = Promise.resolve();

  async function read() {
    let raw;
    try {
      raw = await readFile(storePath, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
    const records = JSON.parse(raw);
    if (!Array.isArray(records)) throw new Error('Invalid knowledge forum data.');
    return records;
  }

  function write(update) {
    const result = writes.then(async () => {
      const records = await read();
      const record = update(records);
      const temporaryPath = join(dataDir, `${name}-${randomUUID()}.tmp`);
      await mkdir(dataDir, { recursive: true, mode: 0o700 });
      try {
        await writeFile(temporaryPath, JSON.stringify(records), { flag: 'wx', mode: 0o600 });
        await rename(temporaryPath, storePath);
      } catch (error) {
        await unlink(temporaryPath).catch(() => {});
        throw error;
      }
      return record;
    });
    writes = result.then(
      () => {},
      () => {},
    );
    return result;
  }

  return { read, write };
}

function publicPost({ id, nickname, title, body, createdAt, topic }) {
  return { id, nickname, title, body, createdAt, topic };
}

export function createKnowledgeForumMiddleware({ dataDir = defaultDataDirectory() } = {}) {
  const discussions = createStore(dataDir, 'discussions');
  const parentPosts = createStore(dataDir, 'parent-posts');

  async function handleActivity(req, res) {
    if (req.method !== 'GET') {
      return json(res, 405, { error: '请打开童屿同行查看讨论热度。' }, { Allow: 'GET' });
    }
    const comments = await discussions.read();
    const now = Date.now();
    const cutoff = now - activityWindowMs;
    const counts = Object.create(null);
    for (const comment of comments) {
      const createdAt = Date.parse(comment.createdAt);
      if (!comment.withdrawn && createdAt >= cutoff && createdAt <= now) {
        counts[comment.articleId] = (counts[comment.articleId] ?? 0) + 1;
      }
    }
    return json(res, 200, { counts });
  }

  async function handlePost(req, res, path) {
    const postId = path === postEndpoint ? null : path.slice(postEndpoint.length + 1);
    if (postId !== null && !postIdPattern.test(postId)) {
      throw new ForumError(404, '找不到这篇家长分享。');
    }
    if (req.method === 'GET') {
      const posts = await parentPosts.read();
      if (postId === null) return json(res, 200, { posts: posts.reverse().map(publicPost) });
      const post = posts.find((item) => item.id === postId);
      if (!post) throw new ForumError(404, '找不到这篇家长分享。');
      return json(res, 200, { post: publicPost(post) });
    }
    if (req.method !== 'POST' || postId !== null) {
      return json(
        res,
        405,
        { error: '当前分享入口无法处理这个请求。' },
        {
          Allow: postId ? 'GET' : 'GET, POST',
        },
      );
    }

    const payload = await readBody(req, '分享', 32 * 1024);
    if (payload.nickname !== undefined && typeof payload.nickname !== 'string') {
      throw new ForumError(400, '请填写有效的昵称。');
    }
    const nickname = payload.nickname?.trim() || '匿名家长';
    if (nickname.length > 24) throw new ForumError(400, '昵称最多可以输入 24 字。');
    const title = readText(payload.title, 100, '请填写 1 到 100 字的标题。');
    const body = readText(payload.body, 4000, '请填写 1 到 4000 字的正文。');
    const topic = payload.topic;
    if (!postTopics.has(topic)) throw new ForumError(400, '请选择分享主题。');
    const submissionId = payload.submissionId;
    if (
      submissionId !== undefined &&
      (typeof submissionId !== 'string' || !/^[a-f0-9-]{36}$/.test(submissionId))
    ) {
      throw new ForumError(400, '发布状态已失效，请重新打开写作页。');
    }
    const post = await parentPosts.write((posts) => {
      const existing = submissionId && posts.find((item) => item.submissionId === submissionId);
      if (existing) {
        if (
          existing.nickname !== nickname ||
          existing.title !== title ||
          existing.body !== body ||
          existing.topic !== topic
        ) {
          throw new ForumError(409, '这个版本已经发布，请返回家长分享查看。');
        }
        return existing;
      }
      const item = {
        id: 'parent-' + randomUUID(),
        nickname,
        title,
        body,
        topic,
        createdAt: new Date().toISOString(),
        submissionId,
      };
      posts.push(item);
      return item;
    });
    return json(res, 201, { post: publicPost(post) });
  }

  async function handleDiscussion(req, res, articleId, commentId) {
    if (req.method === 'GET' && !commentId) {
      const comments = await discussions.read();
      return json(res, 200, {
        comments: comments.filter((comment) => comment.articleId === articleId).map(publicComment),
      });
    }
    if (req.method !== 'POST') {
      return json(
        res,
        405,
        { error: '当前讨论入口无法处理这个请求。' },
        {
          Allow: commentId ? 'POST' : 'GET, POST',
        },
      );
    }
    const payload = await readBody(req);
    const hash = ownerHash(payload.ownerToken);
    if (commentId) {
      const comment = await discussions.write((comments) => {
        const target = comments.find((item) => item.articleId === articleId && item.id === commentId);
        if (!target) throw new ForumError(404, '这条留言已找不到。');
        if (target.ownerHash !== hash) throw new ForumError(403, '请用发表这条留言的浏览器撤回。');
        target.withdrawn = true;
        target.body = '';
        target.nickname = '';
        return target;
      });
      return json(res, 200, { comment: publicComment(comment) });
    }

    const nickname = readText(payload.nickname, 24, '请填写 1 到 24 字的昵称。');
    const body = readText(payload.body, 1000, '请填写 1 到 1000 字的留言。');
    const replyTo = payload.replyTo ?? null;
    if (replyTo !== null && typeof replyTo !== 'string') {
      throw new ForumError(400, '请选择要回复的留言。');
    }
    const comment = await discussions.write((comments) => {
      if (
        replyTo !== null &&
        !comments.some((item) => item.articleId === articleId && item.id === replyTo && !item.withdrawn)
      ) {
        throw new ForumError(404, '这条留言已不能回复，可以发表新的留言。');
      }
      const item = {
        id: randomUUID(),
        articleId,
        nickname,
        body,
        createdAt: new Date().toISOString(),
        replyTo,
        withdrawn: false,
        ownerHash: hash,
      };
      comments.push(item);
      return item;
    });
    return json(res, 201, { comment: publicComment(comment) });
  }

  return (req, res, next) => {
    const path = req.url?.split('?')[0] ?? '';
    const isPost = path === postEndpoint || path.startsWith(postEndpoint + '/');
    const isActivity = path === activityEndpoint;
    if (!isPost && !isActivity && path !== endpoint && !path.startsWith(endpoint + '/')) return next();
    if (!isLocalRequest(req)) return json(res, 403, { error: '请从本机的童屿同行页面打开科普与交流。' });
    const match = isPost || isActivity ? null : route.exec(path.slice(endpoint.length + 1));
    if (!isPost && !isActivity && !match) return json(res, 404, { error: '这个讨论入口不存在。' });
    const response = isActivity
      ? handleActivity(req, res)
      : isPost
        ? handlePost(req, res, path)
        : handleDiscussion(req, res, match[1], match[2]);
    void response.catch((error) => {
      if (error instanceof ForumError) return json(res, error.status, { error: error.message });
      return json(res, 500, { error: (isPost ? '分享' : '讨论') + '暂时无法读取或保存，请稍后重试。' });
    });
  };
}

export function knowledgeForum() {
  const middleware = createKnowledgeForumMiddleware();
  function mount(server) {
    server.middlewares.use(middleware);
  }
  return { name: 'xingban-knowledge-forum', configureServer: mount, configurePreviewServer: mount };
}
