// src/family/actionWeights.ts
var actionWeights = [-0.1261392, -0.7080754, 1.6226523, -0.1631626, -2.624388, -0.8247234, -0.0429429, 1.6763169, 0.0931461, -0.1947304, 1.7678031, 0.8785199, -1.0041135, 1.8576346, -1.1304269, -1.9027997, -1.1343706, -1.0840905, -0.5489402, -0.6482994, -0.7574612, -0.2619625, -2.5881799, -1.6525838, 0.8828285, 0.5193217, -0.3478241, -2.4779254, -0.4658782];

// src/family/noteLanguage.ts
var closing = { "\u201C": "\u201D", "\u300C": "\u300D", "\u300E": "\u300F", '"': '"', "\u2018": "\u2019", "'": "'" };
function segments(raw) {
  const parts = [];
  let start = 0, boundary = true;
  const stack = [];
  function emit(end) {
    const text = raw.slice(start, end).trim();
    if (text) {
      const offset = raw.indexOf(text, start);
      parts.push({ text, start: offset, end: offset + text.length, boundary, incomplete: !!stack.length });
      boundary = false;
    }
    start = end;
  }
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (stack.length && c === stack.at(-1)) {
      stack.pop();
      if (!stack.length && /^(?:我|孩子|儿子|女儿|[他她]|然后|接着|后来|又说|又问|妈妈|爸爸)/.test(raw.slice(i + 1).trimStart()) && !/^[“「『"‘']/.test(raw.slice(start, i).trimStart()))
        emit(i + 1);
    } else if (closing[c]) stack.push(closing[c]);
    else if (!stack.length && /[，,。；;！!？?\r\n]/.test(c)) {
      if (/[，,]/.test(c) && /我在想$/.test(raw.slice(start, i))) continue;
      emit(i + Number(/[?？]/.test(c)));
      if (!/[，,]/.test(c)) boundary = true;
      start = i + 1;
    }
  }
  emit(raw.length);
  return parts;
}
var quotation = /[“「『"‘']([^”」』"’']*)[”」』"’']/gu;
var childName = /(?:他|她|孩子|小朋友|宝宝|小孩|娃娃?|儿子|女儿|小家伙|小不点|小宝|小姑娘|小男孩|小女孩|闺女|小伙子|大宝|二宝)(?!们|人|家|爸|妈|的同学)/;
var child = new RegExp("^" + childName.source);
function conditionalPlan(text) {
  return /如果|假如|假设|要是|只要|等到|万一|假使|倘若|到时候|下回|下次|下一回|下一次|改天|再过几天|明[天早晚]|后天|下周|明年|回头再|计划|打算|准备让|^等(?:[他她]|孩子|小朋友|宝宝|儿子|女儿)|^等(?!.*(?:时|的时候)).+(?:之后|再|才|就)|^待.+再|以后再|想让|希望|一旦|说好下|预想|想象|假装|模拟/.test(
    text
  );
}
var unrealized = /正要|刚要|本想|原本要|将要|本来想|原打算|还没|差点|差一点|险些|还得|有空再|^(?:我|[他她]|孩子)(?:再|会|将|准备|就要|待会|一会儿要|打算|应该|得先|决定要)|只是(?:个)?想法/;
var nonFactual = /(?:没(?:有)?|未|不曾|并非|不是|本来|只想|想要|想(?!了)|打算|计划|准备|也许|会不会|能不能|可能|不确定|好像|大概|估计|似乎|难道|是不是|不敢|不知道|不清楚|据说|以为|听说|听见|听到|没听|不记得|忘了|复述|模仿|教[他她]|让[他她]|请[他她]|别人|跟读|学着|假装|练习说|转述|梦见|梦到)/;
function plain(text) {
  return text.replace(quotation, "\u25C7");
}
function stripTime(text) {
  return text.replace(
    /^(?:(?:但|可是|然后|后来|最后|接着|刚才|刚刚|今天|这时|当时|一开始|这次|过了一会儿?|结果|其实|随后|于是|当场|随即))+/,
    ""
  );
}
var doubt = /不确定|不能确定|能不能|愿不愿意|没核实|没确认|没弄清|不敢确定|似乎|是不是|会不会|有没有|到底(?!还是)|是否|不清楚|不知道|不记得|不太记得|记不清|好像|可能|也许|才怪|似乎|据说|应该|大概|估计|猜测|不一定|说不准|(?:了|好|完|过)没(?:有)?$|[吗么?？]$|(\p{Script=Han})(?:没|不)\1/u;
var uncertainSupport = /谁|哪(?:个|位|种)|什么人|什么方式|什么提示|忘记|忘了|记不得|记不(?:清|住|得|起)|没(?:有)?(?:记|留意|注意|看到|听清|听见|弄清|看清)|不(?:知道|清楚|确定|记得|晓得)|有无|是否|有没有|怎么(?:帮|提示|提醒)|说不(?:清|准)|不详|未知|不明|不详|不敢说|未提及|没提|没注意|不太清楚|没注意到|没法确认|未记录|没记录|没听到|记不太清|不晓得|记不真切|有人说|似乎|应该|也许|可能|没弄明白/;
var notWitnessed = /(?:没(?:有)?|未(?:能)?|不曾)(?:亲眼|实际|去|仔细|再|能)?(?:看|听|留意|注意|观察|核实|确认|记录|听说|提到|说|讲|喊|回答|开口|出声|作答|回应|选择)|不知情|没在场/;
var speculative = /如果|假如|假设|要是|只要|等到|下次|明[天早晚]|以后|改天|打算|准备让|计划|希望|想让|本来想|等.+再|(?:好了|完了)再|还要|将要|假装|模拟|练习说|万一|明后天|后天|将来|下一次|想象|假使|倘若/;
var inference = /^(?:(?:我|刚才我|刚)(?:原先|本来|原本|之前|起初|刚才|刚|一开始|最初|一直)?(?:猜想?|觉得|还?以为|推测|怀疑|估摸着?|估计|感觉|猜测|琢磨|担心|在想|想(?=[他她孩]))|看起来)[，,:：\s]*(.+)$/;
function actionFeatures(text, hasSteps, continuation) {
  const t = plain(text);
  return [
    true,
    child.test(t),
    /^我(?!们|俩|和)/.test(t),
    /^我(?:们|俩|和)/.test(t),
    hasSteps,
    continuation,
    /◇/.test(t),
    /了/.test(t),
    /着/.test(t),
    /过/.test(t),
    /把|让|被/.test(t),
    /给|向|朝|往|对|跟|在|从/.test(t),
    /先|就|又|再|还|只|马上/.test(t),
    /(.)了\1/u.test(t),
    /自己|独立|一起/.test(t),
    /没|不|未/.test(t),
    /说|喊|讲|问|告诉/.test(t),
    /指|示范|手势|提醒|提示/.test(t),
    /完|好|结束|机会|暂停/.test(t),
    doubt.test(t),
    notWitnessed.test(t),
    speculative.test(t),
    inference.test(t),
    /想|需要|喜欢|觉得|以为|害怕|愿意|知道/.test(t),
    /起|上|下|去|来|住|开|进|到|出|回/.test(t),
    /一|两|几/.test(t),
    t.length >= 5,
    hasSteps && /把|了|好/.test(t),
    /看见|看到|听见|听到|发现/.test(t)
  ].map(Number);
}

// src/family/noteSteps.ts
function normalize(s) {
  return s.replace(/[\s了的]/g, "").replace(/清洗/g, "\u6D17").replace(/打开/g, "\u5F00").replace(/(拿|带|挂|穿|戴|关)上/g, "$1").replace(/拿出来/g, "\u53D6\u51FA").replace(/配成对/g, "\u914D\u5BF9").replace(/小?(.)[子儿]/gu, "$1").replace(/好(?=.)/g, "");
}
function matchStep(name, clause) {
  if (!name) return false;
  if (clause.includes(name)) return true;
  const t = normalize(clause), n = normalize(name);
  if (n.length < 2) return false;
  if (t.includes(n)) return true;
  for (let i = 1; i <= Math.min(3, n.length - 1); i++) {
    const head = n.slice(0, i), tail = n.slice(i);
    const at = t.indexOf(tail);
    if (at >= 0 && (t.slice(0, at) + t.slice(at + tail.length)).includes(head)) return true;
  }
  if (/^[给用把将]/.test(n) && n.length >= 4) {
    const rest = n.slice(1);
    return t.includes(rest.slice(0, -2)) && t.includes(rest.slice(-2, -1));
  }
  return false;
}
var equivalents = [
  [/取出|拿出|取下|拿下|取|拿/g, "\u53D6"],
  [/排列|排好/g, "\u6392"],
  [/安装|装上/g, "\u88C5"],
  [/摆齐|摆好/g, "\u6446"],
  [/调节|调整/g, "\u8C03"],
  [/洗净/g, "\u6D17"],
  [/推回/g, "\u63A8"],
  [/擦净/g, "\u64E6"],
  [/挂起/g, "\u6302"],
  [/放回|放进|放入|放到|放置/g, "\u653E"],
  [/投放|投进|投入/g, "\u6295"],
  [/收拾|收纳/g, "\u6536"],
  [/摆放/g, "\u6446"],
  [/冲洗/g, "\u51B2"],
  [/系上|系好|绑好|捆绑|绑/g, "\u7CFB"],
  [/入|进/g, "\u8FDB"],
  [/合上|关上/g, "\u5173"],
  [/粘贴|黏贴/g, "\u8D34"],
  [/折叠/g, "\u53E0"]
];
function tokens(text) {
  let t = normalize(text).replace(/^(?:给|把|将|用)/, "");
  for (const [pattern, word] of equivalents) t = t.replace(pattern, word);
  return Array.from(t);
}
function continuesStep(label, text) {
  const chars = tokens(label);
  const body = tokens(text);
  return chars.length > 1 && (body.includes(chars[0]) || /^[给用把将]/.test(label) && body.includes(chars.at(-2)));
}
function acrossClauses(label, initial, current) {
  if (!continuesStep(label, current) || /[？?]|提醒|示范|打算|建议/.test(current)) return false;
  const chars = tokens(label);
  if (chars.length < 2 || chars.length === 2 && label.length < 3) return false;
  const earlier = tokens(initial).join("");
  const topic = chars.slice(1).join("");
  if (!earlier.includes(topic) && !earlier.includes(chars.slice(-2).join(""))) return false;
  if (/把|将/.test(current) && !current.includes(topic) && !/(?:这|那|手里|剩下|它|其他|另外)/.test(current))
    return false;
  if (chars.length === 2 && !/自己|独立|一个人|照着|跟着|终于|还是没/.test(current)) return false;
  return /自己|独自|独立|一个人|动手|照着|学着|做完|做了|好了|试|开始|终于|结果|还是|已经|提示|跟着|按了|完了|暂停|停下|没/.test(
    current
  );
}
function aligned(label, clause) {
  const name = tokens(label), chars = tokens(clause);
  if (name.length < 2 || !chars.includes(name[0])) return false;
  const pool = /* @__PURE__ */ new Map();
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
  if (name.length >= 4 && hits === name.length - 1 && chars.join("").includes(name.slice(0, -1).join("")) && /[好完紧开齐稳干掉][了的]/.test(clause))
    return true;
  return name.length >= 5 && hits >= name.length - 1 && chars.join("").includes(name.slice(-2).join(""));
}
function stepMatches(labels, clause) {
  const matches = [...new Set(labels)].filter((n) => matchStep(n, clause) || aligned(n, clause));
  return matches.filter((n) => !matches.some((other) => other !== n && other.includes(n)));
}
function maskObject(name, body) {
  if (!name) return body;
  for (let split = 1; split <= Math.min(3, name.length - 2); split++) {
    const object = name.slice(split);
    if (body.includes("\u628A" + object) || body.includes("\u5C06" + object)) return body.replace(object, "\u25A1");
  }
  if (body.includes(name) && name.length > 2) return body.replace(name, name[0] + "\u25A1");
  return body;
}
var noChance = /没(?:有)?(?:过)?[^。]{0,20}机会|没来得及试|用不上|没有条件试/;
var attempted = /有(?:过)?机会|试着|试了|试过|尝试|试试|试下|试一|试到|做到一半|到一半|动手.{1,4}了|试起来|试一试|试几|动手试|开始动手|折腾了|动手了|(?:试|练)过|(?:试|做)了好多|(?:试|练|试试看)了?几次/;
var paused = /暂停|停下|停了(?:一下|一会|一阵)?|先停|停住|中途停|半途停|停过|停一停|停在|停到|做到这儿就停/;
var together = /一起|一块儿|共同|合力|合着|[我咱]俩/;
function helpType(t) {
  if (/(?:没(?:有)?|未|不曾|不用|不需要)(?:再|给.{1,3})?(?:指|提醒|示范|提示|帮|用手势)/.test(t)) return;
  if (/示范|演示|做了?一遍给.{1,4}看|做给.{1,4}看|让.{1,3}看我怎么/.test(t)) return "model";
  if (/口头|提醒|出声提示|说了?(?:声|一句)[^。]*(?:要|先|记得|别忘)|告诉.{1,3}怎么/.test(t)) return "verbal";
  if (/指了|指着|指向|指给.*看|用手指|手势|指一下|比[划画]|抬手指|手往.+指|用手.+指|做了?.{0,8}动作|朝.+比了/.test(t))
    return "gesture";
  if (/我.{1,14}给(?:他|她|孩子|小朋友)看/.test(t)) return "model";
}
var missingEvidence = /没(?:有)?(?:提|看|说|听|想|试|开始|动手|机会|办法|记录|讲|问|留意|确认|核实|练|轮到|来得及)|未(?:观察|记录|提及|开始)|没(?:有)?(?:再|给.{1,3})?(?:指|示范|提醒|提示|帮)|不曾提醒|未曾提醒/;
function incomplete(t, label) {
  if (missingEvidence.test(t)) return false;
  const neg = /(?:没(?:有)?|未(?:能)?|不曾)(?:能|敢)?(.+)/.exec(t)?.[1];
  if (!neg) return false;
  return label.startsWith(neg[0]) || /^(?:做|完成|装|收|拿|放|带|穿|戴|系|摆|理|开|关|洗|扣|搬|整理)|^.{1,3}(?:完|好|上|下|进去|出来|紧|住|开|对|到|进|过去|通过|起来|牢|稳|成|成功|齐|掉|干净|准|着)/.test(
    neg
  );
}
function complete(t, label) {
  if (/还没|没|未能|尚未|未完成|失败|没成功|不成|先试|一半|部分|一部分|刚开始|试了|试过|试着|试试|尝试|正在|忘了|刚开始|还在|只做|试试看|刚刚开始|差点|差一点|差些|险些|快要|快.{1,4}了|准备|想要|想把|将要|打算|拒绝|不愿|不肯|不想|只差|还剩|剩下一半|不能|还差|停了|^等|才开始|开始了|提醒|示范|看了|看见了|听了|练了|找了|等了|用了|拿着|问了/.test(
    t
  ))
    return false;
  if (/(?:^|[^没未不])(?:装|穿|放|戴|拿|系|挂|贴|取|收|套|盖|锁|扣|闭|关|开|叠|拉|拧|擦|摆|卷|绑)(?:进|好|上|紧|回|住|干净|齐|对).{1,8}(?:了|啦)$/.test(
    t
  ))
    return true;
  if (/(?:端|拎|搬|拿|装|放|倒|推|塞|移|挪|运|抬|送|换|收|带|举|挂|插)(?:进|入|回|到|成|上|下)了.{1,15}$/.test(t))
    return true;
  if (/把.+(?:收|搬|挪|送|推|放|塞|拿|装)(?:进去|出来|回去|回原位|回原处|回家|上去|下来)$/.test(t)) return true;
  if (/(?:洗|擦|拆|撕|叠|冲|穿|戴|装|放|切|刷|贴|分|喝|吃|收|读|画|换|挪|铺|拧|摘|拔|推|掰|拉|取|打开|挤|倒|排|拼|摆|卷|剪|扣|扔|抹|拿|关|开|挂|折|捏)(?:好|完|掉|成|齐|干净|干|进|开|紧|起来|进去|回来|下来|上|到位).{0,12}了$/.test(
    t
  ))
    return true;
  if (/(?:完成|做好|做完|弄好|弄完|结束)(?:了|的|啦|喽|$)/.test(t)) return true;
  if (/.(?:好|完|妥|紧|扁|平|稳|牢|满|直|干净|干|齐|整齐|对|到位|到|住|开|上|下|进去|起来|下来|出来|上来|过来|回来|起|上去|下去|回去|过去|回来了|成功|掉|响|净|正|亮|圆|清楚|开来)(?:了|的$|啦|喽)/.test(
    t
  ))
    return true;
  if (/(?:搬|拿|拎|放|送|运|拉|推|抬|带|挂|贴|扔|收|摆|倒|插|装|投|端|塞|移|挪)(?:了)?(?:上|下|进|到|回|出|在|入|往|来).{0,10}(?:了|的)$/.test(
    t
  ))
    return true;
  if (/(?:放|装|塞|倒|收|挂|摆|插|送|推|搬|带|扔|夹|贴)(?:进|回|到|在|入|上).{0,12}了/.test(t)) return true;
  if (/(?:翻|装|放|拿|戴|搬|收|带|穿|做|系|整理|摆|合|开|关|洗|刷|叠|取|挂|擦|倒|摆|拧|贴|扣|折|卷|盛|拉|压|拆|撕)了/.test(
    t
  ))
    return true;
  if (/(?:已经|确实|自己|确认|核实|最终|都|终于).{1,12}(?:完|好了|完成|到位|成功)$/.test(t)) return true;
  if (/(?:自己|一起|独立|已经|终于|最后|就).*(?:推进|放进|装进|移到|搬进|贴到|送到|放回|挂在|收进|塞进|倒入).{1,9}$/.test(
    t
  ))
    return true;
  return label.length > 1 && !/了.{0,4}(?:次|遍|回|会|下)/.test(t) && (t.includes(label + "\u4E86") || t.includes(label[0] + "\u4E86" + label.slice(1)));
}
function freeObject(t) {
  if (/^(?:他|她|孩子|小朋友|我|自己|大人|爸爸|妈妈|家长|今天|现在|还|从|在|刚|已经|如果|后来|先|再|就|只|大家)/.test(
    t
  ))
    return "";
  return /^([\p{Script=Han}\d]{1,10}?)(?=(?:自己|独自|没(?:有)?|装|放|拿|戴|搬|收|带|穿|系|摆|合|开|关)(?:装|放|拿|戴|搬|收|带|穿|系|摆|合|开|关|好|完|了|到))/u.exec(
    t
  )?.[1] ?? "";
}

// src/family/quickNote.ts
var thirdParty = /^(?:听说|据说|据他人|听.+说)|(?:妈妈|爸爸|老师|爷爷|奶奶|家长|哥哥|姐姐|弟弟|妹妹|大人|别人|阿姨|外婆|外公)(?:告诉|说|提到|觉得|问|喊)|(?:电视|视频|故事|绘本|动画|广播|录音|玩偶|玩具|电影|台词|角色|书里|屏幕).*(?:说|讲|喊|问|写)/;
var otherActor = /(?:是|由)我(?!俩|们|和)|我(?:自己|替|帮|来|给[他她]做)|妈妈|爸爸|爷爷|奶奶|大人|成人|家长|老师|哥哥|姐姐|弟弟|妹妹|叔叔|阿姨|外婆|外公/;
var speech = /说的是|喊的是|问的是|说了(?:一句|声)?|说|问我|问|喊|讲|告诉我|回答|答道|回我|回了句|嘟囔(?:着说)?|叫道|念叨|嚷(?:着说)?|补充(?:说)?|补了(?:一)?句|嘱咐我|嘱咐|跟我讲|提醒我|请求|接话说|开口道|叫了声|答了一句|重复道|接了句|小声道/;
var correction = /^(?:我(?:刚才)?|刚才)?(?:不对|说错了|记错了|更正|纠正|其实是|应该是|改口说)/;
var silence = /^(?:没|未|不)|(?:没(?:有)?|不曾|未曾?|别|不|不能|不肯|没有再|并非|并没(?:有)?|不是|没听.{0,3}|让.{0,3}|想|打算|希望|准备|会|可能|学着|试着|假装|模仿)(?:亲口|大声|小声|再|真|真的)?$/;
var emptySpeech = /^(?:话|过|了|的|什么|一句话|了一句|一声|完|了声|着|起来)$/;
var attributed = /^(?:说|喊|讲|问|告诉我|回答|答道|叫道|回我|回了句)/;
function childSpeech(text, previousChild) {
  const quote = new RegExp(quotation).exec(text);
  const prefix = quote ? text.slice(0, quote.index) : text;
  const hit = speech.exec(prefix);
  if (!hit) return;
  const before = prefix.slice(0, hit.index);
  if (silence.test(before) || /听|转述|复述|学着|学我|代替|重复|如果|下次|要是|假如|假装|别人|别人家|录音|模仿|让我|要他|让[他她]|想让|(?:猜|觉得|希望)|叫[他她]|教[他她]|梦见|梦到|据说|[他她]们|的孩子/.test(
    before
  ))
    return;
  if (nonFactual.test(before.replace(/想了想/g, "")) || unrealized.test(before) || /学我|别人|[他她]的(?:爸|妈|老师)|跟读|想说|还会|^(?:孩子|他|她)会/.test(before))
    return;
  const speaker = childName.exec(before);
  if (speaker) {
    const lead = before.slice(0, speaker.index);
    if (lead && (!quote || /[我你他她]|家长|大人|老师|姐姐|妹妹|哥哥|弟弟|[爸妈爷奶叔姨]|别人|外婆|外公|让|对|跟|问|叫|教|请|看见|见到|据|听|写|等(?=[他她我])|以为|说|的$/.test(
      lead
    )))
      return;
    if (/^(?:我|大人|老师|妈妈|爸爸)/.test(before)) return;
  } else if (!previousChild || !quote || /^(?:我|妈妈|爸爸|老师|别人|大人|[他她]人|[他她]们|阿姨|叔叔|姐姐|妹妹|哥哥|弟弟)|(?:别人|大人|[他她]人|[他她]们|阿姨|叔叔|姐姐|妹妹|哥哥|弟弟)/.test(
    before
  ))
    return;
  const tail = prefix.slice(hit.index + hit[0].length).replace(/^[：:\s]*|[：:\s]+$/g, "");
  if (quote && tail && !/^(?:了|的|了一句|一句|了一声|了句|着|道|我|我说|是|的是|了声)$/.test(tail)) return;
  if (quote && /^(?:了?[吗么]|了?[?？]|了?没有|是.{1,5}说的|是假的|这句话)/.test(text.slice(quote.index + quote[0].length)))
    return;
  if (!quote && (!speaker || emptySpeech.test(tail) || /^(?:要是|过|了没有|没|的是谁|的是啥|的什么|的是不是|了什么)/.test(tail) || /[“「『"‘']/.test(tail) || /[?？]$/.test(tail) || !attributed.test(hit[0])))
    return;
  const words = quote?.[1] ?? tail.replace(/^(?:想|要)(?=\S)/, "");
  if (!words.trim()) return;
  const action = before.replace(
    /(?:跟|对|冲|向)(?:着)?我$|(?:又|轻轻|小声|大声|轻声|低声|忽然|突然|然后|接着)+$/,
    ""
  );
  const movement = child.test(action) && /(?:指着|拉着|抱着|捂着|举着|拿着|看着|望着|盯着|扯着|摸着|端着|抓着|攥着|递着|抬着|侧过|转过|摇头|点头|伸手|摇了|抬手|招手|挥手|拉住|指向|靠近|凑近|指了|拿起|看了|举起|捂住|(.)了\1|把.+(?:推|放|举|拿|递))/.test(
    action
  ) && !/(?:对着我|看着我轻声)$/.test(before) ? action : "";
  return { words, movement, quoted: !!quote };
}
function trailingSpeaker(s) {
  const q = new RegExp(quotation).exec(s);
  if (!q || q.index !== 0 || !q[1].trim()) return;
  const tail = stripTime(s.slice(q[0].length).trim()).replace(
    /^(?:这|那)?(?:句话|句|话|一声)?(?:正是|就是|是)?/,
    ""
  );
  if (!child.test(tail) || nonFactual.test(tail) || doubt.test(tail) || conditionalPlan(tail) || /[爸妈爷奶]|老师|同学|别人|转述|电视|绘本|故事|视频|播音|台词|写|问我说|学我|跟读/.test(tail))
    return;
  if (/(?:说|讲|喊|问|回答|告诉我|嚷|叫)(?:的|道|了我|我|了|过|出来的|的话)?(?:原话|话|一声)?$/.test(tail))
    return q[1];
}
function scoreAction(text, hasSteps, continuation) {
  const x = actionFeatures(text, hasSteps, continuation);
  return 1 / (1 + Math.exp(-x.reduce((sum, v, i) => sum + v * actionWeights[i], 0)));
}
function extractNote(original, labels = []) {
  return draftNote(original, labels).map(
    (f) => f.source === "\u5B69\u5B50\u539F\u8BDD" ? { ...f, value: f.value.replace(/^[“「"：:]+|[”」"。！!？?]+$/g, "").trim() } : f
  );
}
function draftNote(original, labels = []) {
  return analyzeNote(original, labels, true);
}
function analyzeNote(original, labels, useModel) {
  const facts = /* @__PURE__ */ new Map();
  let seq = 0, last = "", anchor = 0, childContext = false, adultContext = false;
  let pending;
  let conditionalScope = false, lastKeys = [], correctionStart;
  let lastStart = 0, age = 0;
  const stepKey = (name, field) => JSON.stringify([name, field]);
  function retract(name) {
    for (const field of ["opportunity", "outcome", "support"]) facts.delete(stepKey(name, field));
  }
  const parts = segments(original);
  for (const [index, part] of parts.entries()) {
    let add2 = function(subject, field, value, source, from = start, key = String(seq++)) {
      facts.set(key, { subject, field, value, source, evidence: evidence(from) });
      keys.push(key);
      lastKeys = keys;
      lastStart = part.start;
    }, observed2 = function(name, field, value, from = start) {
      add2(name, field, value, "\u89C2\u5BDF\u63CF\u8FF0", from, stepKey(name, field));
    };
    var add = add2, observed = observed2;
    let { text } = part;
    const isCorrection = correction.exec(text);
    if (isCorrection) {
      correctionStart = lastStart;
      lastKeys.forEach((key) => facts.delete(key));
      pending = void 0;
      text = text.slice(isCorrection[0].length).replace(/^[：:\s]+/, "");
      if (!text) continue;
    }
    let t = stripTime(text);
    const raw = plain(t);
    const previous = !part.boundary && index > 0 ? plain(parts[index - 1].text) : "";
    const nextClause = parts[index + 1] && !parts[index + 1].boundary ? plain(parts[index + 1].text) : "";
    const followsSpeech = /^(?:又|再|才|小声|轻声|跟我|然后|接着|大声|低声|突然|转头|还)*(?:说|喊|问|讲|答|嚷|告诉我|补充|嘟囔).{0,6}◇/.test(
      nextClause
    );
    const priorChild = childContext && !part.boundary, priorAdult = adultContext && !part.boundary;
    childContext = child.test(t);
    adultContext = /^我/.test(t);
    const changes = correctionStart !== void 0;
    const start = correctionStart ?? part.start;
    correctionStart = void 0;
    const evidence = (from = start) => original.slice(Math.min(start, from), part.end);
    const keys = [];
    if (part.boundary) {
      conditionalScope = false;
      pending = void 0;
    }
    if (++age > 3 || part.boundary && age > 1) last = "";
    if (part.incomplete || !raw) continue;
    if (notWitnessed.test(raw) || doubt.test(raw)) pending = void 0;
    const explicitGuess = inference.exec(t);
    const spokenPrefix = raw.split(/说|问|喊|答|讲|告诉|补了|嚷/, 1)[0];
    const reported = child.test(t) && !conditionalPlan(spokenPrefix) && !nonFactual.test(spokenPrefix) && spokenPrefix !== raw;
    const promised = /^我(?:答应|同意|承诺|说|答复|回答|告诉)/.test(raw);
    if (!explicitGuess && !reported && !promised && conditionalPlan(raw)) conditionalScope = true;
    if (/^(?:别把|别记|别算|不要把|不要算|还没决定|只是设想|只是想法|先别|假定|假设|假如|尚未决定)/.test(raw))
      continue;
    if (!conditionalScope && !thirdParty.test(raw) && raw.startsWith("\u25C7")) {
      const next = parts[index + 1];
      const linked = raw === "\u25C7" && next && !next.boundary && /^(?:这|那|是)/.test(next.text);
      const attributedText = linked ? t + next.text : t;
      const words = trailingSpeaker(attributedText);
      if (words) {
        const key = String(seq++);
        add2("\u5B69\u5B50", "expression", words, "\u5B69\u5B50\u539F\u8BDD", start, key);
        if (linked) facts.get(key).evidence = original.slice(start, next.end);
        childContext = true;
        continue;
      }
      if (/^◇(?:这|那)?(?:句话)?(?:是)?我.*(?:问|说|回应|讲|喊|回答)的$/.test(raw) && !nonFactual.test(raw)) {
        add2("\u6210\u4EBA", "response", t, "\u6210\u4EBA\u81EA\u8FF0");
        continue;
      }
    }
    if (conditionalScope || thirdParty.test(raw) || /(?:电视|电影|视频|故事|绘本|动画|广播|录音|书|屏幕)(?:上|里|中).*(?:看|听|他|她|孩子|小朋友)/.test(raw) || /^(?:我说的|我刚才说的|我的原话|我说错|我记错)/.test(raw)) {
      childContext = false;
      adultContext = false;
      continue;
    }
    const matches = stepMatches(labels, raw);
    const unknownHelp = uncertainSupport.test(raw) && /帮|提示|提醒|示范|演示|手势|协助/.test(raw);
    if (unknownHelp && !/(?:已经|完成|做好|做完|收好|好了|完了)/.test(raw)) continue;
    if (!matches.length && previous && !notWitnessed.test(previous) && !doubt.test(previous) && !inference.test(previous) && !thirdParty.test(previous) && !previous.includes("\u25C7")) {
      const linked = labels.filter((label) => acrossClauses(label, previous, raw));
      if (linked.length === 1) {
        last = linked[0];
        anchor = parts[index - 1].start;
        age = 1;
      }
    }
    if (!matches.length && labels.length === 1 && attempted.test(raw) && labels[0].length >= 3 && raw.includes(labels[0].slice(1))) {
      last = labels[0];
      anchor = part.start;
      age = 0;
    }
    const named = matches.length === 1 ? matches[0] : "";
    if (matches.length > 1) {
      last = "";
      pending = void 0;
    }
    if (named) {
      last = named;
      anchor = part.start;
      age = 0;
    }
    const guess = explicitGuess;
    if (!guess && /^(?:是不是|会不会|可能是|也许是|难道)/.test(t) && /^我(?:也|还)?(?:说不准|不确定|在猜|猜的|不敢肯定)/.test(nextClause)) {
      add2("\u6210\u4EBA", "inference", t.replace(/[?？]$/, ""), "\u6210\u4EBA\u63A8\u6D4B");
      continue;
    }
    if (guess) {
      add2("\u6210\u4EBA", "inference", guess[1].replace(/[？?。！!]$/, ""), "\u6210\u4EBA\u63A8\u6D4B");
      childContext = false;
      continue;
    }
    if (speculative.test(raw) && !child.test(raw) && !promised && !/^(?:照|学)着/.test(raw)) continue;
    const said = childSpeech(t, priorChild);
    if (said) {
      if (said.movement) add2("\u5B69\u5B50", "behavior", said.movement, "\u6210\u4EBA\u89C2\u5BDF");
      add2("\u5B69\u5B50", "expression", said.words, "\u5B69\u5B50\u539F\u8BDD", start, said.quoted ? String(seq++) : "nonliteral");
      childContext = true;
      continue;
    }
    if (noChance.test(raw) && !doubt.test(raw) && !speculative.test(raw) && !notWitnessed.test(raw)) {
      const name = named || (last && !!previous && labels.length === 1 && !facts.has(stepKey(last, "outcome")) ? last : "\u60C5\u5883");
      if (name !== "\u60C5\u5883") retract(name);
      observed2(name, "opportunity", "no-opportunity", name === last ? anchor : start);
      pending = void 0;
      continue;
    }
    if (speculative.test(raw) && !promised && !/示范以后|演示以后/.test(raw) || unrealized.test(raw) && !/还没(?:有)?(?:做|完成|装|放|拿|穿|戴|洗|收|系|扣|合|拧|贴)/.test(raw) || doubt.test(raw) || notWitnessed.test(raw) || /没开始|还没试|想让|不是|没有自己|没自己|不能说|不属于|并非|没动手|还未开始|不算|本以为|看上去|似的|仿佛|^听|^据/.test(
      raw
    ))
      continue;
    if (unknownHelp) continue;
    const sign = /^(?:孩子|他|她|小朋友|宝宝)(?:指向|指了指|指了|递出|递了|举起|拿出了?)(.{1,40})$/.exec(t);
    if (sign && /卡|休息|暂停|帮忙|不要|拒绝|继续|安静/.test(sign[1])) {
      add2("\u5B69\u5B50", "expression", sign[1], "\u6210\u4EBA\u89C2\u5BDF", start, "nonliteral");
      continue;
    }
    if (/不赶时间|没(?:有)?赶时间/.test(raw)) observed2("\u60C5\u5883", "rushed", "false");
    else if (/赶时间|赶车了|赶公交|赶地铁/.test(raw)) observed2("\u60C5\u5883", "rushed", "true");
    const witnessed = /^我(?:只|刚|刚才|亲眼|最后|后来)?(?:看见|看着|看到|发现|观察到|核实|确认)(?:了)?(?=他|她|孩子|小朋友|宝宝|儿子|女儿)/.test(
      raw
    ) || !!named && /^我(?:亲眼|只)?(?:看到|看见|核实|确认|观察到)/.test(raw);
    if (witnessed) t = t.replace(/^我.*?(?:看见|看着|看到|发现|观察到|核实|确认)了?/, "");
    const literal = plain(t);
    const body = maskObject(named, literal);
    if (last && /^(?:全程|整个过程|都是|这步|这一步|全是|她|他|孩子)*自己(?:来|做|完成)的$/.test(body) && facts.get(stepKey(last, "outcome"))?.value === "completed" && !facts.has(stepKey(last, "support"))) {
      observed2(last, "support", "none", anchor);
      continue;
    }
    if (!labels.length && !body.includes("\u25C7") && followsSpeech && !/没|不确定|没有|未曾|否认|听说|别人|电视|老师|亲戚|姐姐|妹妹|爸爸|妈妈|转述|好像|其实|可能|估计|应该|自己说|觉得|不想|希望|打算|想要|害怕|生气|开心|看起来|但愿|以为|紧张|难受|没回答|没说|没讲话|没开口|不出声|不说话|不肯说|没出声|叫了.{0,3}遍|说话|开口|我说|我问/.test(
      body
    )) {
      const actor = childName.exec(body);
      if (actor && actor.index <= 8 && !/我|让|问|叫|跟|对|听|看见/.test(body.slice(0, actor.index)) && /了|着|看|挥|摇|站在|坐在|躲在|拿|跑|走|推|拉|低头|抬头|伸出|伸手|转身|点头|靠在|递|举|张开|扯|抱|推|捂/.test(
        body.slice(actor.index + actor[0].length)
      )) {
        add2("\u5B69\u5B50", "behavior", t, "\u6210\u4EBA\u89C2\u5BDF");
        childContext = true;
        continue;
      }
    }
    const prompt = labels.length && /^我.*(?:说|喊|提醒|提示|告诉)/.test(body) && /[“「『"‘'][^”」』"’']*(?:记得|别忘|请|先要|该把)/.test(t);
    const executedAfterHelp = child.test(body) && /听到(?:了)?提醒|听完提醒|看完示范|示范以后|演示以后/.test(body);
    const actionAfterHelp = child.test(body) && /(?:听到|听了|听完|看完|看了|按照|按|照着|照)(?:了|我的|我)?(?:口头|手势)?(?:提示|提醒|示范|演示|手势)/.test(
      body
    );
    const help = prompt || labels.length && /我.*(?:说了声|说了句|叮嘱|嘱咐|提醒|提示)/.test(body) && body.includes("\u25C7") ? "verbal" : child.test(body) && !actionAfterHelp && !/(?:我|大人)(?:给|帮|做|指|提醒|示范|演示)/.test(body) ? void 0 : helpType(body);
    if (actionAfterHelp && help && last) observed2(last, "support", help, anchor);
    if (help && !executedAfterHelp && !actionAfterHelp && matches.length < 2 && (labels.length || !/^我/.test(body) || !/指给.{1,3}看/.test(body))) {
      const quotedTarget = !named && body.includes("\u25C7") ? stepMatches(labels, t) : [];
      if (quotedTarget.length === 1) {
        last = quotedTarget[0];
        anchor = part.start;
        age = 0;
      }
      if (named || last) observed2(named || last, "support", help, named ? start : anchor);
      else pending = { value: help, start };
      continue;
    }
    if (pending && named) {
      observed2(named, "support", pending.value, pending.start);
      pending = void 0;
    }
    const joint = together.test(body) && !/(?:没|不|别|未)(?:有|曾)?(?:跟|和|同)?.{0,5}一起/.test(body);
    const adult = /^我/.test(body) || priorAdult && /^就把/.test(body);
    const adultQuote = /^我(?:先|就|又|还|马上|轻声|也)?(?:说|问|解释|回答|答|回应|回|告诉|安慰|跟.{1,4}说|对.{1,4}说)/.test(body);
    if (adult && (!joint || !labels.length) && !witnessed) {
      if (!changes && !/写错|写成|记成|改成|说反|记反|记错|说错|回想|记录成|原本|^我正在|^我正[^好]|说不清|不知道|不记得|没记/.test(
        body
      ) && !/说不上|记不得|说不清|不记得|没法确定/.test(body) && !/^(?:我(?:没|未|不|要|想|会|准备|打算|希望|正在想|只看到|只听到|记得|看到|看见|发现|猜|听到|听见|以为|在想|刚才记|说的|说错|忘记|忘了|担心|根本没))/.test(
        body
      ) && (adultQuote || promised || /我(?:就|也)?没再(?:接话|出声|追问)/.test(body) || /^我(?:先停|先等|把|收起)|^就把/.test(body) || useModel && scoreAction(t, !!labels.length, false) >= 0.45)) {
        add2("\u6210\u4EBA", "response", t, "\u6210\u4EBA\u81EA\u8FF0");
      }
      continue;
    }
    if (!joint && /我(?:已经|早就|刚才|刚刚|先|就|自己|帮|把|亲自|替|给|放|戴|拿|装|做|穿|完成|洗|收|叠|开|关)/.test(body) && !child.test(body) || body.includes("\u25C7") || matches.length > 1 || !joint && otherActor.test(body) && !child.test(body))
      continue;
    const elliptical = /^(?:(?:他|她|孩子|小朋友|宝宝|最后|然后|这一步|也|还是|都|又|就|全|自己|先|一个人|独自|独立|才|已经|跟着|照着|继续|中途|我俩|我们|一起|合着|合力|是|后来|还|没|有|终于|确实|结果|在|但|再|动作|途中|当时|接着|却|不小心|刚))*?(?:试|完成|做|弄|暂停|停下|停住|停了|结束|好[了的]|完[了的])/.test(
      body
    );
    const repeatedAttempt = /(?:了|过)(?:好几|多|三|两|几|好些|一|四|五|六|七|八|九|十|\d+)(?:次|回|遍)|好一阵|试了|折腾了|动手/.test(
      literal
    ) && !/没试|没有试|没动手|没机会|走了|看了|听了|说了/.test(literal);
    const explicit = attempted.test(literal) || !!last && repeatedAttempt;
    const shortPause = last && !part.boundary && /停下|中途停|暂停|先停/.test(body);
    const continuedTask = last && age <= 3 && !part.boundary && continuesStep(last, body) && /(?:完|好|净|干|开|住|稳|牢|紧|对|进|正|掉|平|齐|上|下|满|成|过去)(?:了|的|$)/.test(body) && !/把.+(?:别的|另外)/.test(body);
    const previousOutcome = last ? facts.get(stepKey(last, "outcome")) : void 0;
    const canContinue = /^(?:[他她]|儿子|女儿|孩子|这一步|这步|接下来|现在|手上|手里|中途|刚刚|这项|当时|后来|然后|就|先|都|还是|终于|结果|最后|也|但|又|可|才|已经|还|全|继续|刚|做着|只|自己|这次|跟着|照着|照样子)*(?:.{0,4}暂停|先?停下|先?停住|没.{1,3}(?:上|好|完|成|出去|进去|开|过去|稳|住)|试|动手|开始|照着|跟着|照样子)/.test(
      body
    );
    const scoped = last && (!part.boundary || changes) && !/^当前|^当场|^这次暂停/.test(text) && (elliptical || continuedTask || shortPause && !previousOutcome || age === 1 && anchor === parts[index - 1]?.start && continuesStep(last, body) || continuesStep(last, body) && /完|完成|暂停|停下|好了|学着|照着|照样子|自己|跟着|就/.test(body) || !previousOutcome && /暂停|停下来|中途停|一半|停一停/.test(body) || !previousOutcome && (canContinue || /(?:没|未能).{1,2}(?:上|过|好|完|住|牢|开|紧|稳|到|成)[去来]?$/.test(body)) || joint && /完成|做完|做好/.test(body) || explicit && anchor === part.start || /动作.*(?:停下|暂停)/.test(body) || body.includes(last[0]) || /^(?:他|她|孩子|小朋友|又|就|全|还是|也|都|没|已经|最后|照着|跟着|才|后来|我俩|我们|一起|是|合着|合力|中途)*.{1,2}(?:好|完|紧|住|上|开|对|下)(?:了|的)?$/.test(
      body
    ) && !body.includes("\u628A"));
    const target = named || (scoped ? last : "") || (!labels.length ? freeObject(body) : "");
    const contextStart = named || !last ? start : anchor;
    if (target && explicit && !previousOutcome) age = 0;
    if (explicit) {
      const following = !target && labels.length === 1 && !parts[index + 1]?.boundary && parts[index + 1] && stepMatches(labels, plain(parts[index + 1].text)).length === 1 && incomplete(parts[index + 1].text, labels[0]);
      if (following) {
        observed2(labels[0], "opportunity", "happened");
        facts.get(stepKey(labels[0], "opportunity")).evidence = original.slice(start, parts[index + 1].end);
      } else observed2(target || "\u60C5\u5883", "opportunity", "happened", contextStart);
    }
    if (/^(?:别|先别|不要|并非|不算|没有|没|不是|只是想|尚未|只说)/.test(body) && paused.test(body)) continue;
    if (paused.test(body) && !/(?:没有|没|未|不想|不|说要|想|要求|要|准备)(?:再|先)?(?:停|暂停)/.test(body)) {
      if (target && (named || !previousOutcome || !/^先停/.test(body)) && !/^先暂停$/.test(body)) {
        observed2(!named && /^后来暂停/.test(text) ? "\u60C5\u5883" : target, "opportunity", "happened", contextStart);
        observed2(target, "outcome", "paused", contextStart);
        if (facts.get(stepKey(target, "support"))?.value === "none") facts.delete(stepKey(target, "support"));
      } else if (/当前暂停|这次暂停|当场暂停/.test(text)) observed2("\u60C5\u5883", "opportunity", "happened");
      continue;
    }
    const isChild = child.test(body);
    const continued = priorChild && !isChild && /^(?:又|还|把|看|手|脚|头|只是|接着|转身|伸|拉|指|点|摇)/.test(body);
    const concrete = /^(?:他|她|孩子|小朋友)(?:.+着.+着$|转身|径直|默默|往.+走|向.+走|捂住|张开|抬头|拉住|指了指|摇了摇头|点了点头|帮我|把.+(?:推开|推到|举起|递给|挪开|藏在))/.test(
      body
    );
    if ((isChild || continued) && !/(?:应该|认为|觉得|喜欢|不愿|好像|害怕|也许|可能|想要|想去|想让|希望|看起来|说|讲|喊|告诉|不想|不肯|不高兴|没|未|准备|拒绝|猜|估计|需要|叫了.{0,3}遍|也许|似的|正在想)/.test(
      body
    ) && (concrete || !target && !explicit && (/^(?:他|她|孩子|儿子|女儿|小朋友|宝宝|小家伙)(?:伸出|伸手|望着|看着|盯着|扭头|转过身|用手|用两只手|拉着|抓住|攥着|扶着|把.+递|摸了|朝.+挥|搂着|牵着|靠着|用.+遮|回头看|抱住)/.test(
      body
    ) || useModel && scoreAction(t, !!labels.length, continued) >= 0.45))) {
      add2("\u5B69\u5B50", "behavior", t, "\u6210\u4EBA\u89C2\u5BDF");
      childContext = true;
      continue;
    }
    const predicate = body.replace(
      /(?:听到|听了|听完|看完|看了|按照|按|照着|照)(?:了|我的|我)?(?:口头|手势)?(?:提示|提醒|示范|演示|手势)|学着(?=把|.{1,6}(?:完|开|好|掉|紧|成))/g,
      ""
    ).replace(/听到(?:了)?提醒|听完提醒|看完示范|学着(?:我|大人)的样子|示范以后|演示以后/g, "");
    if (!target || !joint && otherActor.test(body) || /(?:[他她]|孩子)说|问|喊|告诉|听到|听见|刚要|准备|试图|本来|原来想|帮[他她]|替[他她]|打算|想要|可以|学会|学着|能够|已经会|催|练习|需要|愿意|可能|让.{1,4}去/.test(
      predicate
    ))
      continue;
    if (/(?:由|是)(?:别人|其他人|同伴|同学)|(?:没(?:有)?|不)是|(?:[他她]的|孩子的).*(?:爸|妈)|[他她]人|代劳|(?:看见|看到|听说|听见).*别人|未必|快完成|差点|好像|不会|说过|让[他她]自己|请[他她]|要[他她]|要求|提醒|希望|想象|以为|假设|才算|就可以|就能|教[他她]|能自己|该|昨晚说|明明没/.test(
      predicate
    ))
      continue;
    if (!joint && /(?:是|由|让)(?:[\u4e00-\u9fff]{1,4})(?:帮忙|代替|代为|替他|替她)/.test(body)) continue;
    if (/还要|差不多|几乎|想去|要去|想做|算不算|快要|是否|该不该|要不要|只是想|看样子|像是|大约|我以为|不算|没确认|才会|不知|弄不清|没有证据|听别人说|快好了|正准备|要让|没法判断|没法确认|让人帮|由我|是我自己|叫他|让她试|打算|想试|不代表|别算|别记|不记得|接下来要|只差|打算|本来|原计划/.test(
      body
    ))
      continue;
    if (repeatedAttempt && !incomplete(body, target) && !/(?:最后|终于|成功|才|总算|就|还是|独立|自己).*(?:完成|做好|好了|完了|来了|下来了)/.test(predicate))
      continue;
    if (incomplete(body, target)) {
      observed2(target, "outcome", "not-completed", contextStart);
      if (facts.get(stepKey(target, "support"))?.value === "none") facts.delete(stepKey(target, "support"));
    } else if (complete(predicate, target) || literal.includes(target + "\u4E86") && complete(literal, target)) {
      observed2(target, "opportunity", "happened", contextStart);
      observed2(target, "outcome", "completed", contextStart);
      if (joint) observed2(target, "support", "joint", contextStart);
      else if (/自己|一个人|独自|独立|没有(?:任何|额外)?提示/.test(body) && !facts.has(stepKey(target, "support")))
        observed2(target, "support", "none", contextStart);
    }
  }
  return [...facts.values()];
}
function quickNoteQuestion(facts) {
  if (facts.some((fact) => fact.field === "outcome" || fact.field === "result")) return "";
  if (facts.some((fact) => fact.field === "expression")) return "\u540E\u6765\u53D1\u751F\u4E86\u4EC0\u4E48\uFF1F\u8BB0\u4E0D\u6E05\u65F6\u53EF\u4EE5\u7559\u7A7A\u3002";
  return "\u8FD9\u6B21\u6700\u60F3\u8BB0\u4E0B\u54EA\u4E2A\u4E8B\u5B9E\uFF1F\u4E5F\u53EF\u4EE5\u53EA\u4FDD\u7559\u539F\u8BDD\u3002";
}
export {
  analyzeNote,
  draftNote,
  extractNote,
  quickNoteQuestion
};
