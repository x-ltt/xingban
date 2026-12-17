import { realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = fileURLToPath(new URL('../', import.meta.url));
const endpoint = '/api/diandian/chat';
const keyPath = join(
  process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'),
  'SERA-Xingban',
  'diandian',
  '.env.deepseek',
);

export const candidateFs = {
  strict: true,
  // node_modules links to the existing installation. Only those dependencies and this
  // frontend may be served in dev; the private key sits outside both locations.
  allow: [frontendRoot, realpathSync(join(frontendRoot, 'node_modules'))],
};

const instruction =
  '你是童屿同行里的点点。用温和、简短、好懂的中文回应对方，一次说一件事。' +
  '只根据聊天内容回答，不猜测对方的身份、身体情况或正在做的活动。' +
  '不要索要姓名、地址、学校或联系方式。遇到可能受伤、生病或不安全的情况，提醒对方找身边信任的大人。';

const searchInstruction =
  '用户明确要求联网，或问题需要核实最新的公开资料时，使用联网搜索，优先用官方来源。' +
  '普通聊天、站内问题和按当前时间换算日期无需搜索。搜索词只包含公开信息，不把聊天里提到的个人资料带入搜索。没有查到时如实说明，不猜测。' +
  '用简短的纯文本回答，来源链接会在童屿同行单独展示。';
const noSearchRequest =
  /(?:不用|别|不要|不必|无需|不想|禁止|关闭|(?<!能)不能)\s*(?:(?:再|去|帮我|给我|用|打开|启用)\s*){0,2}(?:联网|上网|在网上|网上搜索|搜索|搜一下)/;
const beijingClock = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function usageFor(usage) {
  const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : null);
  const inputTokens = count(usage?.prompt_tokens);
  const outputTokens = count(usage?.completion_tokens);
  if (inputTokens === null || outputTokens === null) return undefined;
  const cached = count(usage?.prompt_cache_hit_tokens);
  return {
    inputTokens,
    cachedInputTokens: cached !== null && cached <= inputTokens ? cached : null,
    outputTokens,
    searches: count(usage?.server_tool_use?.tool_search) ?? 0,
  };
}

function citationsFor(annotations) {
  if (!Array.isArray(annotations)) return [];
  const sources = new Map();
  for (const entry of annotations) {
    if (entry?.type !== 'url_citation') continue;
    const { url, title } = entry.url_citation || {};
    if (typeof url !== 'string' || url.length > 2000) continue;
    if (!URL.canParse(url)) continue;
    const link = new URL(url);
    if (!['https:', 'http:'].includes(link.protocol) || link.username || link.password) continue;
    const isMarkdownDoc = link.hostname === 'api-docs.deepseek.com' && link.pathname.endsWith('.md');
    const documentPath = isMarkdownDoc ? link.pathname.slice(0, -3) : link.pathname;
    const identity = link.origin + documentPath.replace(/\/$/, '') + link.search;
    const existing = sources.get(identity);
    if (existing ? existing.isMarkdownDoc && !isMarkdownDoc : sources.size < 3) {
      const label = typeof title === 'string' ? title.trim() : '';
      sources.set(identity, {
        url: link.href,
        title: label.slice(0, 140) || link.hostname,
        isMarkdownDoc,
      });
    }
  }
  return [...sources.values()].map(({ url, title }) => ({ url, title }));
}

async function readKey() {
  try {
    return (await readFile(keyPath, 'utf8')).trim();
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
}

function json(res, status, data) {
  if (res.destroyed) return;
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data), 'utf8');
}

async function readMessages(req) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 96 * 1024) {
      req.resume();
      return null;
    }
    chunks.push(chunk);
  }

  const messages = JSON.parse(Buffer.concat(chunks).toString('utf8'))?.messages;
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 7 || messages.length % 2 !== 1) {
    return null;
  }

  const clean = [];
  for (const [index, entry] of messages.entries()) {
    const role = index % 2 === 0 ? 'user' : 'assistant';
    if (entry?.role !== role || typeof entry.content !== 'string') return null;
    const content = entry.content.trim();
    if (!content || content.length > 2000) return null;
    clean.push({ role, content });
  }
  return clean;
}

function refusal(status) {
  if (status === 401 || status === 403) return 'DeepSeek 没有通过密钥校验，请检查本机填写的密钥。';
  if (status === 402) return 'DeepSeek 余额不足，这句话没有得到回复。';
  if (status === 429) return 'DeepSeek 暂时有点忙，可以过一会儿再发。';
  return 'DeepSeek 暂时没有接收成功，可以稍后再试。';
}

export function diandianChat({ getKey = readKey, send = globalThis.fetch } = {}) {
  async function handle(req, res) {
    const host = req.headers.host || '';
    const origin = req.headers.origin;
    const localAddress = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    const localHost = /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(host);
    if (!localAddress || !localHost || (origin && origin !== 'http://' + host)) {
      return json(res, 403, { error: '这个对话接口只供本机的童屿同行页面使用。' });
    }
    if (req.method !== 'POST') {
      return json(res, 405, { error: '请在点点的对话框里发送消息。' });
    }
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
      return json(res, 415, { error: '没能读到要发的话。' });
    }

    let messages;
    try {
      messages = await readMessages(req);
    } catch {
      return json(res, 400, { error: '没能读到要发的话，请重新输入。' });
    }
    if (!messages) {
      return json(res, 400, { error: '这段话太长或格式不对，可以先发短一点。' });
    }

    let key;
    try {
      key = await getKey();
    } catch {
      return json(res, 503, { error: '点点读不到本机密钥，请检查密钥的保存位置。' });
    }
    if (!key) return json(res, 503, { code: 'NOT_CONFIGURED', error: '还没有填写 DeepSeek 密钥。' });

    const webSearch = !noSearchRequest.test(messages.at(-1).content);
    const clockContext =
      '本机当前北京时间为 ' + beijingClock.format(new Date()) + '。回答日期、星期或时间时以此为准。';
    const systemMessage = [instruction, clockContext, ...(webSearch ? [searchInstruction] : [])].join('\n');
    try {
      const response = await send('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          model: 'deepseek-flash',
          messages: [{ role: 'system', content: systemMessage }, ...messages],
          thinking: { type: 'disabled' },
          ...(webSearch ? { tools: [{ type: 'deepseek_web_search' }] } : {}),
          max_tokens: webSearch ? 220 : 180,
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(webSearch ? 45_000 : 30_000),
      });

      if (!response.ok) {
        if (response.body) await response.body.cancel();
        return json(res, 502, { error: refusal(response.status) });
      }
      // fetch parses JSON response bytes as UTF-8; no console code-page conversion.
      const payload = await response.json();
      const usage = usageFor(payload?.usage);
      const message = payload?.choices?.[0]?.message;
      const content = typeof message?.content === 'string' ? message.content.trim() : '';
      if (payload?.error || !content || content.length > 2000) {
        const error = webSearch
          ? '这次联网没能返回可显示的回复，可以稍后再试。'
          : '这次没收到可以显示的回复，可以稍后再试。';
        return json(res, 502, { error, usage });
      }
      const sources = webSearch ? citationsFor(message.annotations) : [];
      const text =
        sources.length || usage?.searches ? content.replace(/\*\*([^*\r\n]+)\*\*/g, '$1') : content;
      return json(res, 200, { text, usage, sources });
    } catch (error) {
      const message =
        error.name === 'TimeoutError'
          ? '这次等得太久，点点暂时没收到回复。'
          : '点点暂时连不上 DeepSeek，可以检查网络后再试。';
      return json(res, 502, { error: message });
    }
  }

  function mount(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] !== endpoint) return next();
      void handle(req, res).catch(() => {
        if (!res.headersSent) json(res, 500, { error: '点点暂时没能处理这条消息。' });
      });
    });
  }

  return { name: 'xingban-diandian-chat', configureServer: mount, configurePreviewServer: mount };
}
