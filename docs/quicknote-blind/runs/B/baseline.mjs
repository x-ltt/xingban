const adultGuess = /^(?:一开始|当时|刚才)?(?:我猜|我觉得|我还?以为|我推测|我怀疑|我想(?=[他她孩])|看起来)(.+)$/;
const childSays = /^(?:(?:今天|刚才|刚刚|这时|后来)|[^“”]{1,12}到一半)?(?:孩子|他|她|小朋友)(?:在[^“”]{1,10}|自己|先|小声|大声|轻声|一开始|就|对我|跟我|说了|告诉我)?(?:说的是|说|问我|问|喊的是|喊|讲|告诉我)[：:\s]*/;
const adultSpeaks = /(?:^|[”」'"])(?:后来|然后|接着)?(我(?:就|先|马上|立刻|轻声|又)?(?:回[他她]|给[他她].*(?:换|记|取|拿)|和[他她].*换|敲|在.+(?:站|坐)|给.+盛|按住|往后退|蹲|翻开|说|解释|告诉|回答|回应|把|收起|先停|先等|暂停|关掉|拿走).+)$/;
const adultActed = /^(?:是|刚才|后来|然后|最后|今天|这次)?(?:我|大人|成人|家长|爸爸|妈妈|奶奶|爷爷|外婆|外公|老师|叔叔|阿姨)(?:自己|先|来|把|刚|都|就|已经|负责|直接|后来|替他|帮她)*(?:装|放|拿|戴|搬|收|带|穿|做|系|理|摆|合|开|关|完成)/;
const quoted = /^[“「"]([^”」"]+)[”」"]/;
const correction = /^(?:不对|说错了|更正|其实是|应该是)/;
const noChance = /没(?:有)?(?:过)?[^。]{0,14}机会|没来得及试|用不上/;
const noOutcome = /(?:没|没有|未)(?:有?观察|看(?:到|见)?|说|确定|讲到|提到|记录)(?:.*(?:有没有|结果|做没做))?/;
const pause = /(?:暂停|停下|停了一下|先停|做到一半|做到这儿就停)/;
const movement = /^(?:孩子|他|她|小朋友)(?:向|往|转身|径直|默默).{0,18}(?:离开|走开|走了)(?:了)?$/;
const gesture = /(?:指了|指着|手势提示|手势指|指给.*看|用手指|打了个手势)/;
const modeled = /(?:示范|演示|做了?一遍给.{1,4}看)/;
const told = /(?:口头提醒|口头提示|说了声|说了(?:一句)?“(?:记得|别忘)|提醒(?:他|她|孩子|小朋友)|提醒.*(?:试|找|拿|放))/;
const joint = /(?:一起|一块儿|共同|合力|合着|[我咱]俩)/;
const actionRoot = "\u88C5|\u653E|\u62FF|\u6234|\u642C|\u6536|\u5E26|\u7A7F|\u505A|\u7CFB|\u6574\u7406|\u6446|\u5B8C\u6210|\u5408|\u5F00(?!\u59CB|\u53E3)|\u5173|\u627E\u5230|\u7ED1|\u5265|\u5939|\u6302|\u53E0|\u6D17|\u62C9|\u6263|\u6495|\u62E7|\u64E6|\u6254|\u94FA|\u5957|\u7FFB|\u6298|\u5C01|\u914D|\u8D34|\u5237|\u62C6|\u5207|\u76DB|\u5012|\u62E3|\u6361|\u6311|\u5377|\u6309|\u53D6|\u6253\u5F00|\u624E|\u538B\u6241|\u89E3";
const negative = new RegExp("\u6CA1(?:\u6709)?(?:\u80FD)?(?:" + actionRoot + ")|\u672A\u5B8C\u6210|\u6CA1\u6709\u505A\u5B8C|\u4E0D\u66FE\u5B8C\u6210");
const positive = new RegExp("(?:" + actionRoot + "|\u653E\u7F6E|\u627E|\u7406)(?:\u8FDB[^\uFF0C\u3002]{0,8}\u4E86|\u4E0B\u6765[\u4E86]|\u7D27\u4E86|\u56DE[^\uFF0C\u3002]{1,8}\u4E86|\u5E72\u51C0\u4E86|\u5E72\u4E86|\u4E0A\u4E86|\u597D\u4E86|\u597D\u7684|\u8D77\u6765\u4E86|\u5B8C\u4E86|\u5230\u4E86|\u4E86)|\u5B8C\u6210\u4E86|\u5B8C\u6210\u7684|\u505A\u5B8C\u4E86|(?:\u53E0|\u88C5|\u505A|\u8D34|\u653E|\u62FF|\u6D17|\u6536)\u5B8C\u7684");
function mentionsStep(label, text) {
  if (!label.trim()) return false;
  if (text.includes(label)) return true;
  const canonical = (value) => value.replace(/清洗/g, "\u6D17").replace(/拿出来/g, "\u53D6\u51FA").replace(/配成对/g, "\u914D\u5BF9").replace(/打开/g, "\u5F00").replace(/小?辫[子儿]/g, "\u8FAB").replace(/([带拿挂])上/g, "$1").replace(/(盖|扣|杯)子/g, "$1").replace(/(?:好了|的|了|好)/g, "");
  const name = canonical(label), clause = canonical(text);
  if (!name) return false;
  if (clause.includes(name)) return true;
  const action = /^(整理|清理|放回|装进|放进|打开|关上|取出|扎|贴|解|压扁|拧紧|擦干|挂|摆|关|开|铺|夹|穿|戴|洗|刷|叠|拿|扣|拉|系|装|放|收|折|剥|绑|扔|撕|拧|擦|套|翻|挑|倒|找|喂)(.+)$/.exec(name);
  if (action && clause.includes(action[2]) && clause.replace(action[2], "").includes(action[1])) return true;
  const indirect = /^给(.+?)(配对|封口|打结|系带|分类|盖盖)$/.exec(name);
  return !!indirect && clause.includes(indirect[1]) && clause.includes(indirect[2][0]);
}
const fallbackObject = /^([\p{Script=Han}\d]{1,12}?)(?=(?:自己|独自|没有|没|(?:装|放|拿|戴|搬|收|带|穿|系|摆|合|开|关)(?:好|完|了|到)))/u;
function tidy(text) {
  return text.trim().replace(/^[“「"：:]+|[”」"。！!？?]+$/g, "").trim();
}
function extractNote(original, labels = []) {
  return draftNote(original, labels).map((f) => f.source === "\u5B69\u5B50\u539F\u8BDD" ? { ...f, value: tidy(f.value) } : f);
}
function draftNote(original, labels = []) {
  const facts = /* @__PURE__ */ new Map();
  const sections = original.replace(/(我在想)[，,]/g, "$1").match(/(?:“[^”]*”|「[^」]*」|"[^"]*"|[^，,。；;！!？?\r\n])+[？?]?/gu) ?? [];
  let lastStep = "";
  let priorSpeakerIsChild = false;
  let pendingHelp;
  let lastChildFact = [];
  let correcting = false;
  let correctionContext = "";
  const candidatesFor = (clause) => {
    const named = labels.filter((label) => mentionsStep(label, clause));
    return named.filter((label) => !named.some((other) => other !== label && other.includes(label)));
  };
  let conditional = false;
  for (const section of sections) {
    const text = section.trim();
    if (!text) continue;
    const consequence = conditional && /^(?:那|那么|我|我们|孩子|他|她|大家)*(?:就|会|才|可以|再)/.test(text);
    conditional = /^(?:下次|以后|明天|将来)?(?:如果|假如|要是|只要|等到)/.test(text);
    if (conditional || consequence || /^我(?:(?:刚才)?说错了|说的[“「"]|没(?:有)?|未曾)/.test(text)) continue;
    if (/^(?:妈妈|爸爸|老师|爷爷|奶奶|家长|哥哥|姐姐|大人|别人)(?:告诉我|说|提到|觉得)|^(?:听说|据说|据他人)|^(?:等|要等).+再|(?:好了|完了)再/.test(text)) continue;
    const set = (candidate, evidence2 = text) => {
      const repeat = candidate.field === "behavior" || candidate.field === "response" || candidate.field === "expression" && candidate.source === "\u5B69\u5B50\u539F\u8BDD" && /[“「"]/.test(evidence2);
      const key = JSON.stringify([candidate.subject, candidate.field, ...repeat ? [facts.size] : []]);
      facts.set(key, { ...candidate, evidence: evidence2 });
      return key;
    };
    const context = (field, value) => set({ subject: "\u60C5\u5883", field, value, source: "\u89C2\u5BDF\u63CF\u8FF0" });
    const steps = candidatesFor(text);
    if (correction.test(text)) {
      const affected = steps.length ? steps : lastStep ? [lastStep] : [];
      const priorEvidence = lastChildFact.map((key) => facts.get(key)?.evidence).find(Boolean);
      correctionContext = priorEvidence ? `${priorEvidence} \u2192 ${text}` : text;
      lastChildFact.forEach((key) => facts.delete(key));
      for (const step of affected) {
        for (const field of ["outcome", "support", "opportunity"]) facts.delete(JSON.stringify([step, field]));
      }
      correcting = true;
      if (!steps.length) continue;
    }
    const evidence = correcting ? correctionContext + (correctionContext.endsWith(text) ? "" : ` \u2192 ${text}`) : text;
    const stepFact = (subject, field, value) => set({ subject, field, value, source: "\u89C2\u5BDF\u63CF\u8FF0" }, evidence);
    const guess = adultGuess.exec(text.replace(/^我在想/, "\u6211\u731C"));
    if (guess) {
      if (steps.length === 1) lastStep = steps[0];
      lastChildFact = [set({ subject: "\u6210\u4EBA", field: "inference", value: guess[1].replace(/[？?。！!]$/, ""), source: "\u6210\u4EBA\u63A8\u6D4B" })];
      continue;
    }
    if (/[?？]$|想让|不能确定|能不能|愿不愿意|没开始|还没试|没核实|是不是|会不会|有没有|到底|是否|不确定|不清楚|不知道|没看清|没留意|没注意|记不清|不记得|好像|可能|也许|如果|假如|打算|计划|希望|才怪|似乎|据说|应该|(?:了|好|完|过)没(?:有)?$|[吗么]$/.test(text.replace(/“[^”]*”|「[^」]*」|"[^"]*"/gu, ""))) continue;
    const accompanying = /^((?:孩子|他|她)(?:指着|指向|看着|凑近)[^“”]{1,16}?)(?=说[：:“])/.exec(text);
    if (accompanying) set({ subject: "\u5B69\u5B50", field: "behavior", value: accompanying[1], source: "\u6210\u4EBA\u89C2\u5BDF" }, accompanying[1]);
    const said = childSays.exec(text) ?? (accompanying || priorSpeakerIsChild ? /^(?:(?:过了|又过了)?一会儿|上车|下车|后来|然后)?(?:又|再|小声|轻声|大声)?(?:说|喊|问)[：:]*(?=“)/.exec(accompanying ? text.slice(accompanying[1].length) : text) : null);
    const continuedLook = priorSpeakerIsChild && /^(?:看了看|手指.+转了)/.test(text);
    priorSpeakerIsChild = continuedLook || !!said || /^(?:孩子|他|她)/.test(text);
    if (said) {
      if (steps.length === 1 && /到一半/.test(said[0])) lastStep = steps[0];
      const tail = text.slice((accompanying?.[1].length ?? 0) + said[0].length).trim();
      const exact = quoted.exec(tail);
      const words = exact?.[1] ?? tail.replace(/^(?:想|要)(?=\S)/, "");
      if (tidy(words)) {
        lastChildFact = [set(
          { subject: "\u5B69\u5B50", field: "expression", value: exact ? exact[1].trim() : tidy(words), source: "\u5B69\u5B50\u539F\u8BDD" },
          exact ? text.slice(0, (accompanying?.[1].length ?? 0) + said[0].length + exact[0].length) : text
        )];
      }
      const adult2 = exact && adultSpeaks.exec(tail.slice(exact[0].length));
      if (adult2) set({ subject: "\u6210\u4EBA", field: "response", value: adult2[1], source: "\u6210\u4EBA\u81EA\u8FF0" }, adult2[1]);
      continue;
    }
    const sign = /^(?:孩子|他|她|小朋友)(?:指向|指了指|指了|递出|递了|举起|拿出了?)(.{1,40})$/.exec(text);
    if (sign && /卡|休息|暂停|帮忙|不要|拒绝|继续|安静/.test(sign[1])) {
      lastChildFact = [set({ subject: "\u5B69\u5B50", field: "expression", value: tidy(sign[1]), source: "\u6210\u4EBA\u89C2\u5BDF" })];
      continue;
    }
    if (!labels.length && /^(?:我问|就把|我把)/.test(text)) {
      set({ subject: "\u6210\u4EBA", field: "response", value: text, source: "\u6210\u4EBA\u81EA\u8FF0" });
      continue;
    }
    const gestureObserved = /^(?:孩子|她|他)(?:扯了扯|贴着.+站着|朝.+招了招手|往.+缩了缩|跟着笑了笑|把.+(?:挪开|放下了|推给))/.test(text);
    if (!labels.length && gestureObserved || continuedLook || movement.test(text) || /^(?:孩子|他|她|只是)(?:捂住|张开|抬头|用指尖|在.+跺|把.+(?:推到|推开|递给|挪了|藏在|举起来|贴在)|朝.+指|摇了摇头|点了点头|拉住|跑到|往后退|指了指)/.test(text)) {
      set({ subject: "\u5B69\u5B50", field: "behavior", value: text, source: "\u6210\u4EBA\u89C2\u5BDF" });
      continue;
    }
    if (/不赶时间|没(?:有)?赶时间/.test(text)) context("rushed", "false");
    else if (/赶时间|赶车了|赶公交|赶地铁/.test(text)) context("rushed", "true");
    if (noChance.test(text)) {
      if (steps.length === 1) stepFact(steps[0], "opportunity", "no-opportunity");
      else context("opportunity", "no-opportunity");
      lastStep = steps.length === 1 ? steps[0] : "";
      continue;
    }
    if (/没有[^，。]{0,6}(?:绳|扣|盖|带|拉链)$|没开口/.test(text)) continue;
    const named = steps.length === 1 ? steps[0] : "";
    if (steps.length > 1) {
      lastStep = "";
      continue;
    }
    if (named) lastStep = named;
    const explicitChance = /有(?:过)?机会|试着|试了|试过/.test(text);
    if (explicitChance) {
      if (named || lastStep) stepFact(named || lastStep, "opportunity", "happened");
      else context("opportunity", "happened");
    }
    const isNegatedHelp = /(?:没(?:有)?|未|不曾)(?:指|提醒|示范|用手势)/.test(text);
    const support = isNegatedHelp ? void 0 : gesture.test(text) ? "gesture" : modeled.test(text) ? "model" : told.test(text) ? "verbal" : joint.test(text) ? "joint" : void 0;
    const helpOnly = support && ["gesture", "model", "verbal"].includes(support);
    if (helpOnly) {
      const target2 = named || lastStep;
      if (target2) stepFact(target2, "support", support);
      else pendingHelp = { value: support, evidence: text };
      continue;
    }
    if (pendingHelp && named) {
      set({ subject: named, field: "support", source: "\u89C2\u5BDF\u63CF\u8FF0", value: pendingHelp.value }, pendingHelp.evidence);
      pendingHelp = void 0;
    }
    if (/[“「"]/.test(text) && !adultSpeaks.test(text)) continue;
    if (/^(?:他|她|孩子)帮我/.test(text)) {
      set({ subject: "\u5B69\u5B50", field: "behavior", value: text, source: "\u6210\u4EBA\u89C2\u5BDF" });
      continue;
    }
    const adult = adultSpeaks.exec(text);
    if (adult) {
      set({ subject: "\u6210\u4EBA", field: "response", value: adult[1], source: "\u6210\u4EBA\u81EA\u8FF0" });
      continue;
    }
    if (correcting && /(?:是|由)(?:我|大人|成人|家长|妈妈|爸爸|奶奶|爷爷|老师)/.test(text)) continue;
    if (noOutcome.test(text) && /有没有|没看|没说|没观察|没提|未记录/.test(text)) continue;
    if (/如果|可能|好像|想让|打算|希望|假如|应该|也许|\?$/.test(text)) continue;
    if ((adultActed.test(text) || /^我(?:只|刚刚|刚才|已经|才|马上|负责|也|早就)(?:开|关|换|拿|系|取|放|装|收|做|戴|穿|带|写|洗).*了/.test(text)) && support !== "joint") {
      set({ subject: "\u6210\u4EBA", field: "response", value: text, source: "\u6210\u4EBA\u81EA\u8FF0" });
      continue;
    }
    if (/不是.{0,4}自己|没有自己|没自己|不能说|不是自己|没说|未说|没观察|没看到/.test(text)) continue;
    const follows = lastStep && (negative.test(text) || positive.test(text) || /(?:动作|中途|^就).*(?:暂停|停下)/.test(text));
    const target = named || (follows ? lastStep : "") || (!labels.length ? fallbackObject.exec(text)?.[1] ?? "" : "");
    if (target) lastStep = target;
    if (pause.test(text)) {
      const pausedStep = target || (/^(?:后来|接着)暂停/.test(text) ? lastStep : "");
      if (pausedStep) {
        if (target) stepFact(pausedStep, "opportunity", "happened");
        else context("opportunity", "happened");
        lastChildFact = [stepFact(pausedStep, "outcome", "paused")];
      } else if (/当前暂停|这次暂停|当场暂停/.test(text)) context("opportunity", "happened");
      continue;
    }
    if (!target || /(?:是|由)我(?!俩|和(?:孩子|他|她)一起)|(?:妈妈|爸爸|奶奶|爷爷|老师|哥哥|姐姐)(?:自己|帮|替|[就先把]|[装拿收放搬])|我(?:自己|替|帮)/.test(text)) continue;
    if (negative.test(text)) {
      lastChildFact = [stepFact(target, "outcome", "not-completed")];
    } else if (positive.test(text)) {
      lastChildFact = [stepFact(target, "opportunity", "happened"), stepFact(target, "outcome", "completed")];
      if (support === "joint") lastChildFact.push(stepFact(target, "support", "joint"));
      else if (/(?:自己|一个人|独自|独立|没有(?:任何|额外)?提示)/.test(text)) lastChildFact.push(stepFact(target, "support", "none"));
    }
    correcting = false;
  }
  return [...facts.values()];
}
function quickNoteQuestion(facts) {
  if (facts.some((fact) => fact.field === "outcome" || fact.field === "result")) return "";
  if (facts.some((fact) => fact.field === "expression")) return "\u540E\u6765\u53D1\u751F\u4E86\u4EC0\u4E48\uFF1F\u8BB0\u4E0D\u6E05\u65F6\u53EF\u4EE5\u7559\u7A7A\u3002";
  return "\u8FD9\u6B21\u6700\u60F3\u8BB0\u4E0B\u54EA\u4E2A\u4E8B\u5B9E\uFF1F\u4E5F\u53EF\u4EE5\u53EA\u4FDD\u7559\u539F\u8BDD\u3002";
}
export {
  draftNote,
  extractNote,
  quickNoteQuestion
};
