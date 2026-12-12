// Match only the steps on the active card. Require both parts of a displaced
// verb-object pair. A shared object alone cannot select between two steps.
function normalize(s: string) {
  return s
    .replace(/[\s了的]/g, '')
    .replace(/清洗/g, '洗')
    .replace(/打开/g, '开')
    .replace(/(拿|带|挂|穿|戴|关)上/g, '$1')
    .replace(/拿出来/g, '取出')
    .replace(/配成对/g, '配对')
    .replace(/小?(.)[子儿]/gu, '$1')
    .replace(/好(?=.)/g, '');
}
function matchStep(name: string, clause: string) {
  if (!name) return false;
  if (clause.includes(name)) return true;
  const t = normalize(clause),
    n = normalize(name);
  if (n.length < 2) return false;
  if (t.includes(n)) return true;
  for (let i = 1; i <= Math.min(3, n.length - 1); i++) {
    const head = n.slice(0, i),
      tail = n.slice(i);
    const at = t.indexOf(tail);
    if (at >= 0 && (t.slice(0, at) + t.slice(at + tail.length)).includes(head)) return true;
  }
  // 给…分类 / 用…做…: grammatical marker may be omitted or an object inserted.
  if (/^[给用把将]/.test(n) && n.length >= 4) {
    const rest = n.slice(1);
    return t.includes(rest.slice(0, -2)) && t.includes(rest.slice(-2, -1));
  }
  return false;
}
// Variable word order and resultative complements can split up a step.
// Require the predicate and object, not just a shared character. Different
// verbs for the same object remain separate, even on multi-step cards.
const equivalents: ReadonlyArray<[RegExp, string]> = [
  [/取出|拿出|取下|拿下|取|拿/g, '取'],
  [/排列|排好/g, '排'],
  [/安装|装上/g, '装'],
  [/摆齐|摆好/g, '摆'],
  [/调节|调整/g, '调'],
  [/洗净/g, '洗'],
  [/推回/g, '推'],
  [/擦净/g, '擦'],
  [/挂起/g, '挂'],
  [/放回|放进|放入|放到|放置/g, '放'],
  [/投放|投进|投入/g, '投'],
  [/收拾|收纳/g, '收'],
  [/摆放/g, '摆'],
  [/冲洗/g, '冲'],
  [/系上|系好|绑好|捆绑|绑/g, '系'],
  [/入|进/g, '进'],
  [/合上|关上/g, '关'],
  [/粘贴|黏贴/g, '贴'],
  [/折叠/g, '叠'],
];
function tokens(text: string) {
  let t = normalize(text).replace(/^(?:给|把|将|用)/, '');
  for (const [pattern, word] of equivalents) t = t.replace(pattern, word);
  return Array.from(t);
}
// Fragments can refer to a label in separate clauses. Only bind them
// across a short gap and require a predicate plus a distinct object.
export function continuesStep(label: string, text: string) {
  const chars = tokens(label);
  const body = tokens(text);
  return (
    chars.length > 1 && (body.includes(chars[0]) || (/^[给用把将]/.test(label) && body.includes(chars.at(-2)!)))
  );
}
export function acrossClauses(label: string, initial: string, current: string) {
  if (!continuesStep(label, current) || /[？?]|提醒|示范|打算|建议/.test(current)) return false;
  const chars = tokens(label);
  if (chars.length < 2 || (chars.length === 2 && label.length < 3)) return false;
  const earlier = tokens(initial).join('');
  const topic = chars.slice(1).join('');
  if (!earlier.includes(topic) && !earlier.includes(chars.slice(-2).join(''))) return false;
  if (/把|将/.test(current) && !current.includes(topic) && !/(?:这|那|手里|剩下|它|其他|另外)/.test(current))
    return false;
  if (chars.length === 2 && !/自己|独立|一个人|照着|跟着|终于|还是没/.test(current)) return false;
  return /自己|独自|独立|一个人|动手|照着|学着|做完|做了|好了|试|开始|终于|结果|还是|已经|提示|跟着|按了|完了|暂停|停下|没/.test(
    current,
  );
}
function aligned(label: string, clause: string) {
  const name = tokens(label),
    chars = tokens(clause);
  if (name.length < 2 || !chars.includes(name[0])) return false;
  const pool = new Map<string, number>();
  for (const c of chars) pool.set(c, (pool.get(c) ?? 0) + 1);
  let hits = 0;
  for (const c of name) {
    const count = pool.get(c) ?? 0;
    if (count) {
      hits++;
      pool.set(c, count - 1);
    }
  }
  if (hits === name.length) return true;
  if (
    name.length >= 4 &&
    hits === name.length - 1 &&
    chars.join('').includes(name.slice(0, -1).join('')) &&
    /[好完紧开齐稳干掉][了的]/.test(clause)
  )
    return true;
  // One omitted modifier in longer step names is acceptable only with a
  // matching object tail. Avoid fuzzy matches on short object names.
  return name.length >= 5 && hits >= name.length - 1 && chars.join('').includes(name.slice(-2).join(''));
}
export function stepMatches(labels: readonly string[], clause: string) {
  const matches = [...new Set(labels)].filter((n) => matchStep(n, clause) || aligned(n, clause));
  return matches.filter((n) => !matches.some((other) => other !== n && other.includes(n)));
}
// A user-defined object can itself contain a cue word. Protect a displaced
// object in 把 + object + verb, and the nominal tail in verb + object.
export function maskObject(name: string, body: string) {
  if (!name) return body;
  for (let split = 1; split <= Math.min(3, name.length - 2); split++) {
    const object = name.slice(split);
    if (body.includes('把' + object) || body.includes('将' + object)) return body.replace(object, '□');
  }
  if (body.includes(name) && name.length > 2) return body.replace(name, name[0] + '□');
  return body;
}
export const noChance = /没(?:有)?(?:过)?[^。]{0,20}机会|没来得及试|用不上|没有条件试/;
export const attempted =
  /有(?:过)?机会|试着|试了|试过|尝试|试试|试下|试一|试到|做到一半|到一半|动手.{1,4}了|试起来|试一试|试几|动手试|开始动手|折腾了|动手了|(?:试|练)过|(?:试|做)了好多|(?:试|练|试试看)了?几次/;
export const paused =
  /暂停|停下|停了(?:一下|一会|一阵)?|先停|停住|中途停|半途停|停过|停一停|停在|停到|做到这儿就停/;
export const together = /一起|一块儿|共同|合力|合着|[我咱]俩/;
export function helpType(t: string) {
  if (/(?:没(?:有)?|未|不曾|不用|不需要)(?:再|给.{1,3})?(?:指|提醒|示范|提示|帮|用手势)/.test(t)) return;
  if (/示范|演示|做了?一遍给.{1,4}看|做给.{1,4}看|让.{1,3}看我怎么/.test(t)) return 'model';
  if (/口头|提醒|出声提示|说了?(?:声|一句)[^。]*(?:要|先|记得|别忘)|告诉.{1,3}怎么/.test(t)) return 'verbal';
  if (
    /指了|指着|指向|指给.*看|用手指|手势|指一下|比[划画]|抬手指|手往.+指|用手.+指|做了?.{0,8}动作|朝.+比了/.test(t)
  )
    return 'gesture';
  if (/我.{1,14}给(?:他|她|孩子|小朋友)看/.test(t)) return 'model';
}
const missingEvidence =
  /没(?:有)?(?:提|看|说|听|想|试|开始|动手|机会|办法|记录|讲|问|留意|确认|核实|练|轮到|来得及)|未(?:观察|记录|提及|开始)|没(?:有)?(?:再|给.{1,3})?(?:指|示范|提醒|提示|帮)|不曾提醒|未曾提醒/;
export function incomplete(t: string, label: string) {
  if (missingEvidence.test(t)) return false;
  const neg = /(?:没(?:有)?|未(?:能)?|不曾)(?:能|敢)?(.+)/.exec(t)?.[1];
  if (!neg) return false;
  return (
    label.startsWith(neg[0]) ||
    /^(?:做|完成|装|收|拿|放|带|穿|戴|系|摆|理|开|关|洗|扣|搬|整理)|^.{1,3}(?:完|好|上|下|进去|出来|紧|住|开|对|到|进|过去|通过|起来|牢|稳|成|成功|齐|掉|干净|准|着)/.test(
      neg,
    )
  );
}
// Completion must have a resultative complement, perfective event, or
// explicit completion predicate. A partial attempt is not a completion.
export function complete(t: string, label: string) {
  if (
    /还没|没|未能|尚未|未完成|失败|没成功|不成|先试|一半|部分|一部分|刚开始|试了|试过|试着|试试|尝试|正在|忘了|刚开始|还在|只做|试试看|刚刚开始|差点|差一点|差些|险些|快要|快.{1,4}了|准备|想要|想把|将要|打算|拒绝|不愿|不肯|不想|只差|还剩|剩下一半|不能|还差|停了|^等|才开始|开始了|提醒|示范|看了|看见了|听了|练了|找了|等了|用了|拿着|问了/.test(
      t,
    )
  )
    return false;
  if (
    /(?:^|[^没未不])(?:装|穿|放|戴|拿|系|挂|贴|取|收|套|盖|锁|扣|闭|关|开|叠|拉|拧|擦|摆|卷|绑)(?:进|好|上|紧|回|住|干净|齐|对).{1,8}(?:了|啦)$/.test(
      t,
    )
  )
    return true;
  if (/(?:端|拎|搬|拿|装|放|倒|推|塞|移|挪|运|抬|送|换|收|带|举|挂|插)(?:进|入|回|到|成|上|下)了.{1,15}$/.test(t))
    return true;
  if (/把.+(?:收|搬|挪|送|推|放|塞|拿|装)(?:进去|出来|回去|回原位|回原处|回家|上去|下来)$/.test(t)) return true;
  // An achieved result can precede the object, with 了 at the end.
  if (
    /(?:洗|擦|拆|撕|叠|冲|穿|戴|装|放|切|刷|贴|分|喝|吃|收|读|画|换|挪|铺|拧|摘|拔|推|掰|拉|取|打开|挤|倒|排|拼|摆|卷|剪|扣|扔|抹|拿|关|开|挂|折|捏)(?:好|完|掉|成|齐|干净|干|进|开|紧|起来|进去|回来|下来|上|到位).{0,12}了$/.test(
      t,
    )
  )
    return true;
  if (/(?:完成|做好|做完|弄好|弄完|结束)(?:了|的|啦|喽|$)/.test(t)) return true;
  if (
    /.(?:好|完|妥|紧|扁|平|稳|牢|满|直|干净|干|齐|整齐|对|到位|到|住|开|上|下|进去|起来|下来|出来|上来|过来|回来|起|上去|下去|回去|过去|回来了|成功|掉|响|净|正|亮|圆|清楚|开来)(?:了|的$|啦|喽)/.test(
      t,
    )
  )
    return true;
  if (
    /(?:搬|拿|拎|放|送|运|拉|推|抬|带|挂|贴|扔|收|摆|倒|插|装|投|端|塞|移|挪)(?:了)?(?:上|下|进|到|回|出|在|入|往|来).{0,10}(?:了|的)$/.test(
      t,
    )
  )
    return true;
  if (/(?:放|装|塞|倒|收|挂|摆|插|送|推|搬|带|扔|夹|贴)(?:进|回|到|在|入|上).{0,12}了/.test(t)) return true;
  if (
    /(?:翻|装|放|拿|戴|搬|收|带|穿|做|系|整理|摆|合|开|关|洗|刷|叠|取|挂|擦|倒|摆|拧|贴|扣|折|卷|盛|拉|压|拆|撕)了/.test(
      t,
    )
  )
    return true;
  if (/(?:已经|确实|自己|确认|核实|最终|都|终于).{1,12}(?:完|好了|完成|到位|成功)$/.test(t)) return true;
  if (
    /(?:自己|一起|独立|已经|终于|最后|就).*(?:推进|放进|装进|移到|搬进|贴到|送到|放回|挂在|收进|塞进|倒入).{1,9}$/.test(
      t,
    )
  )
    return true;
  return (
    label.length > 1 &&
    !/了.{0,4}(?:次|遍|回|会|下)/.test(t) &&
    (t.includes(label + '了') || t.includes(label[0] + '了' + label.slice(1)))
  );
}
export function freeObject(t: string) {
  // Without a linked card only accept an explicit object before the predicate.
  if (
    /^(?:他|她|孩子|小朋友|我|自己|大人|爸爸|妈妈|家长|今天|现在|还|从|在|刚|已经|如果|后来|先|再|就|只|大家)/.test(
      t,
    )
  )
    return '';
  return (
    /^([\p{Script=Han}\d]{1,10}?)(?=(?:自己|独自|没(?:有)?|装|放|拿|戴|搬|收|带|穿|系|摆|合|开|关)(?:装|放|拿|戴|搬|收|带|穿|系|摆|合|开|关|好|完|了|到))/u.exec(
      t,
    )?.[1] ?? ''
  );
}
