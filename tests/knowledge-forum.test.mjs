import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createKnowledgeForumMiddleware } from '../server/knowledge-forum.mjs';

const article = '/api/knowledge/discussions/school-change';
const activity = '/api/knowledge/discussion-activity';
const posts = '/api/knowledge/posts';
const savedStory = {
  title: '  放学先找安静角落  ',
  body: '  第一句。\n\n再记一段。  ',
  topic: '生活经验',
};

describe('knowledge forum', () => {
  let server;
  let dataDir;
  let origin;

  async function startServer() {
    const middleware = createKnowledgeForumMiddleware({ dataDir });
    server = createServer((req, res) =>
      middleware(req, res, () => {
        res.writeHead(404).end();
      }),
    );
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected a local TCP address');
    origin = `http://127.0.0.1:${address.port}`;
  }

  function stopServer() {
    return new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  function post(route, data, requestOrigin = origin) {
    return fetch(origin + route, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: requestOrigin },
      body: JSON.stringify(data),
    });
  }

  beforeEach(async () => {
    dataDir = await mkdtemp(join(tmpdir(), 'xingban-discussions-test-'));
    await startServer();
  });

  afterEach(async () => {
    await stopServer();
    await rm(join(dataDir, 'discussions.json'), { force: true });
    await rm(join(dataDir, 'parent-posts.json'), { force: true });
    await rmdir(dataDir);
  });

  it('persists trimmed comments and replies across a server restart', async () => {
    const ownerToken = randomUUID();
    const initial = await fetch(origin + article);
    expect(await initial.json()).toEqual({ comments: [] });

    const parentResponse = await post(article, {
      nickname: '  小星家长  ',
      body: '  换教室前先去看看地图。  ',
      ownerToken,
      replyTo: null,
    });
    expect(parentResponse.status).toBe(201);
    const { comment: parent } = await parentResponse.json();
    expect(parent).toEqual({
      id: expect.any(String),
      nickname: '小星家长',
      body: '换教室前先去看看地图。',
      createdAt: expect.any(String),
      replyTo: null,
      withdrawn: false,
    });

    const replyResponse = await post(article, {
      nickname: '另一位家长',
      body: '我们也试过提前走一遍。',
      ownerToken: randomUUID(),
      replyTo: parent.id,
    });
    expect(replyResponse.status).toBe(201);
    const { comment: reply } = await replyResponse.json();
    expect(reply.replyTo).toBe(parent.id);

    const raw = await readFile(join(dataDir, 'discussions.json'), 'utf8');
    expect(raw).not.toContain(ownerToken);
    expect(raw).toContain('ownerHash');
    await stopServer();
    await startServer();

    const sameArticle = await fetch(origin + article);
    expect(await sameArticle.json()).toEqual({ comments: [parent, reply] });
    const differentArticle = await fetch(origin + article + '-other');
    expect(await differentArticle.json()).toEqual({ comments: [] });
  });

  it('checks withdrawal ownership and retains replies to withdrawn comments', async () => {
    const ownerToken = randomUUID();
    const response = await post(article, { nickname: '家长', body: '留言正文', ownerToken });
    const { comment } = await response.json();
    const replyResponse = await post(article, {
      nickname: '家长',
      body: '收到',
      ownerToken: randomUUID(),
      replyTo: comment.id,
    });
    const { comment: reply } = await replyResponse.json();
    const withdrawUrl = `${article}/${comment.id}/withdraw`;

    const denied = await post(withdrawUrl, { ownerToken: randomUUID() });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toEqual({ error: expect.any(String) });
    const accepted = await post(withdrawUrl, { ownerToken });
    expect(accepted.status).toBe(200);
    const withdrawn = { ...comment, nickname: '', body: '', withdrawn: true };
    expect(await accepted.json()).toEqual({ comment: withdrawn });
    const listed = await fetch(origin + article);
    expect(await listed.json()).toEqual({ comments: [withdrawn, reply] });
    const raw = await readFile(join(dataDir, 'discussions.json'), 'utf8');
    expect(raw).not.toContain('留言正文');

    const lateReply = await post(article, {
      nickname: '家长',
      body: '还有个问题',
      replyTo: comment.id,
      ownerToken,
    });
    expect(lateReply.status).toBe(404);
    const repeat = await post(withdrawUrl, { ownerToken });
    expect(await repeat.json()).toEqual({ comment: withdrawn });
  });

  it('reports local discussion counts from the last 30 days without exposing comment records', async () => {
    expect(await (await fetch(origin + activity)).json()).toEqual({ counts: {} });
    expect((await fetch(origin + activity, { headers: { Origin: 'https://other.invalid' } })).status).toBe(
      403,
    );
    const wrongMethod = await post(activity, {});
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get('allow')).toBe('GET');

    const ownerToken = randomUUID();
    const first = await post(article, { nickname: '家长', body: '留言', ownerToken });
    const { comment } = await first.json();
    expect(
      (
        await post(article, {
          nickname: '家长',
          body: '回复',
          replyTo: comment.id,
          ownerToken,
        })
      ).status,
    ).toBe(201);
    expect(
      (
        await post('/api/knowledge/discussions/other-article', {
          nickname: '家长',
          body: '另一篇留言',
          ownerToken,
        })
      ).status,
    ).toBe(201);
    expect(await (await fetch(origin + activity)).json()).toEqual({
      counts: { 'school-change': 2, 'other-article': 1 },
    });
    expect((await post(`${article}/${comment.id}/withdraw`, { ownerToken })).status).toBe(200);

    const storedPath = join(dataDir, 'discussions.json');
    const records = JSON.parse(await readFile(storedPath, 'utf8'));
    const otherArticle = records.find((record) => record.articleId === 'other-article');
    otherArticle.createdAt = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
    await writeFile(storedPath, JSON.stringify(records));

    expect(await (await fetch(origin + activity)).json()).toEqual({ counts: { 'school-change': 1 } });
  });

  it('rejects cross-origin writes, malformed data and oversized input', async () => {
    const ownerToken = randomUUID();
    const wrongOrigin = await post(
      article,
      { nickname: '家长', body: '留言', ownerToken },
      'https://example.invalid',
    );
    const wrongHostStatus = await new Promise((resolve, reject) => {
      const req = request(origin + article, { headers: { Host: 'example.invalid' } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on('error', reject);
      req.end();
    });
    expect(wrongOrigin.status).toBe(403);
    expect(wrongHostStatus).toBe(403);
    expect((await post(article, { nickname: '家长', body: '', ownerToken })).status).toBe(400);
    expect((await post(article, { nickname: '家长', body: '长'.repeat(20_000), ownerToken })).status).toBe(
      413,
    );
    expect((await post(article, { nickname: '家长', body: '留言', ownerToken: 'short' })).status).toBe(400);
    const listed = await fetch(origin + article);
    expect(await listed.json()).toEqual({ comments: [] });
  });

  it('does not drop concurrent posts', async () => {
    const ownerToken = randomUUID();
    const messages = Array.from({ length: 12 }, (_, index) => `留言 ${index + 1}`);
    const responses = await Promise.all(
      messages.map((body) => post(article, { nickname: '家长', body, ownerToken })),
    );
    expect(responses.map((response) => response.status)).toEqual(messages.map(() => 201));
    const listed = await fetch(origin + article);
    const { comments } = await listed.json();
    expect(comments.map((comment) => comment.body).sort()).toEqual(messages.sort());
  });

  it('publishes a parent article, reads it after restarting and keeps a separate discussion', async () => {
    const empty = await fetch(origin + posts);
    expect(await empty.json()).toEqual({ posts: [] });
    const response = await post(posts, savedStory);
    expect(response.status).toBe(201);
    const { post: story } = await response.json();
    expect(story).toEqual({
      id: expect.stringMatching(/^parent-[a-f0-9-]{36}$/),
      nickname: '匿名家长',
      title: '放学先找安静角落',
      body: '第一句。\n\n再记一段。',
      createdAt: expect.any(String),
      topic: '生活经验',
    });
    const storyDiscussion = '/api/knowledge/discussions/' + story.id;
    expect(
      (await post(storyDiscussion, { nickname: '家长', body: '想试试看。', ownerToken: randomUUID() }))
        .status,
    ).toBe(201);
    await stopServer();
    await startServer();

    expect(await (await fetch(origin + posts)).json()).toEqual({ posts: [story] });
    expect(await (await fetch(origin + posts + '/' + story.id)).json()).toEqual({ post: story });
    expect(await (await fetch(origin + storyDiscussion)).json()).toEqual({
      comments: [expect.objectContaining({ body: '想试试看。' })],
    });
    expect(await (await fetch(origin + article)).json()).toEqual({ comments: [] });
  });

  it('does not duplicate a publish that has to be retried', async () => {
    const draft = { ...savedStory, nickname: '天台的小猫', submissionId: randomUUID() };
    const responses = await Promise.all([post(posts, draft), post(posts, draft)]);
    expect(responses.map((response) => response.status)).toEqual([201, 201]);
    const [first, second] = await Promise.all(responses.map((response) => response.json()));
    expect(first).toEqual(second);
    expect(first.post).not.toHaveProperty('submissionId');
    expect((await post(posts, { ...draft, title: '另一个标题' })).status).toBe(409);
    expect(await (await fetch(origin + posts)).json()).toEqual({ posts: [first.post] });
  });

  it('validates parent articles and refuses cross-origin publishing', async () => {
    expect((await post(posts, savedStory, 'https://different.invalid')).status).toBe(403);
    expect((await post(posts, { ...savedStory, title: ' ' })).status).toBe(400);
    expect((await post(posts, { ...savedStory, body: '长'.repeat(4001) })).status).toBe(400);
    expect((await post(posts, { ...savedStory, body: '长'.repeat(40000) })).status).toBe(413);
    expect((await post(posts, { ...savedStory, topic: '' })).status).toBe(400);
    expect((await fetch(origin + posts + '/parent-' + randomUUID())).status).toBe(404);
    expect(await (await fetch(origin + posts)).json()).toEqual({ posts: [] });
  });
});
