import { expect, it } from 'vitest';
import { diandianChat } from '../server/diandian-chat.mjs';

it('点点允许按需搜索，尊重单次不联网要求，并给模型提供北京时间', async () => {
  const providerRequests = [];
  const clock = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    dateStyle: 'full',
    timeStyle: 'short',
    hourCycle: 'h23',
  });
  const startTime = clock.format();
  const plugin = diandianChat({
    getKey: async () => 'test-only-key',
    send: async (_url, request) => {
      providerRequests.push(JSON.parse(request.body));
      return { ok: true, json: async () => ({ choices: [{ message: { content: '测试回复' } }] }) };
    },
  });
  let middleware;
  plugin.configurePreviewServer({
    middlewares: {
      use: (handler) => {
        middleware = handler;
      },
    },
  });
  function submit(content) {
    const requestBody = Buffer.from(JSON.stringify({ messages: [{ role: 'user', content }] }));
    const request = {
      url: '/api/diandian/chat',
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        host: '127.0.0.1:5178',
        origin: 'http://127.0.0.1:5178',
      },
      socket: { remoteAddress: '127.0.0.1' },
      iterator: () => [requestBody],
    };
    return new Promise((resolve, reject) => {
      let status;
      middleware(
        request,
        {
          writeHead: (code) => {
            status = code;
          },
          end: (body) => resolve({ status, body: JSON.parse(body) }),
        },
        () => reject(new Error('点点对话路由未处理请求')),
      );
    });
  }

  for (const content of [
    '济南周末有哪些公开展览？',
    '能不能联网查济南的活动？',
    '不要再联网，给我讲个小故事。',
  ]) {
    const reply = await submit(content);
    expect(reply.status).toBe(200);
    expect(reply.body).toMatchObject({ text: '测试回复' });
  }
  const expectedTimes = [startTime, clock.format()];
  expect(providerRequests).toHaveLength(3);
  for (const request of providerRequests) {
    expect(expectedTimes.some((time) => request.messages[0].content.includes('北京时间为 ' + time))).toBe(
      true,
    );
    expect(request.thinking).toEqual({ type: 'disabled' });
  }
  expect(providerRequests[0].tools).toEqual([{ type: 'deepseek_web_search' }]);
  expect(providerRequests[1].tools).toEqual([{ type: 'deepseek_web_search' }]);
  expect(providerRequests[2].tools).toBeUndefined();
});
