// The same span boundaries and structural features are used at training and inference.
const closing: Record<string, string> = { '“': '”', '「': '」', '『': '』', '"': '"', '‘': '’', "'": "'" };
export interface Segment {
  text: string;
  start: number;
  end: number;
  boundary: boolean;
  incomplete: boolean;
}
export function segments(raw: string) {
  const parts: Segment[] = [];
  let start = 0,
    boundary = true;
  const stack: string[] = [];
  function emit(end: number) {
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
      if (
        !stack.length &&
        /^(?:我|孩子|儿子|女儿|[他她]|然后|接着|后来|又说|又问|妈妈|爸爸)/.test(raw.slice(i + 1).trimStart()) &&
        !/^[“「『"‘']/.test(raw.slice(start, i).trimStart())
      )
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
export const quotation = /[“「『"‘']([^”」』"’']*)[”」』"’']/gu;
export const childName =
  /(?:他|她|孩子|小朋友|宝宝|小孩|娃娃?|儿子|女儿|小家伙|小不点|小宝|小姑娘|小男孩|小女孩|闺女|小伙子|大宝|二宝)(?!们|人|家|爸|妈|的同学)/;
export const child = new RegExp('^' + childName.source);

// Evaluate modality before the actor or action classifier. Retain conditional
// scope across commas and speaker transitions, never through a sentence end.
export function conditionalPlan(text: string) {
  return /如果|假如|假设|要是|只要|等到|万一|假使|倘若|到时候|下回|下次|下一回|下一次|改天|再过几天|明[天早晚]|后天|下周|明年|回头再|计划|打算|准备让|^等(?:[他她]|孩子|小朋友|宝宝|儿子|女儿)|^等(?!.*(?:时|的时候)).+(?:之后|再|才|就)|^待.+再|以后再|想让|希望|一旦|说好下|预想|想象|假装|模拟/.test(
    text,
  );
}
export const unrealized =
  /正要|刚要|本想|原本要|将要|本来想|原打算|还没|差点|差一点|险些|还得|有空再|^(?:我|[他她]|孩子)(?:再|会|将|准备|就要|待会|一会儿要|打算|应该|得先|决定要)|只是(?:个)?想法/;
export const nonFactual =
  /(?:没(?:有)?|未|不曾|并非|不是|本来|只想|想要|想(?!了)|打算|计划|准备|也许|会不会|能不能|可能|不确定|好像|大概|估计|似乎|难道|是不是|不敢|不知道|不清楚|据说|以为|听说|听见|听到|没听|不记得|忘了|复述|模仿|教[他她]|让[他她]|请[他她]|别人|跟读|学着|假装|练习说|转述|梦见|梦到)/;
export function plain(text: string) {
  return text.replace(quotation, '◇');
}
export function stripTime(text: string) {
  return text.replace(
    /^(?:(?:但|可是|然后|后来|最后|接着|刚才|刚刚|今天|这时|当时|一开始|这次|过了一会儿?|结果|其实|随后|于是|当场|随即))+/,
    '',
  );
}
export const doubt =
  /不确定|不能确定|能不能|愿不愿意|没核实|没确认|没弄清|不敢确定|似乎|是不是|会不会|有没有|到底(?!还是)|是否|不清楚|不知道|不记得|不太记得|记不清|好像|可能|也许|才怪|似乎|据说|应该|大概|估计|猜测|不一定|说不准|(?:了|好|完|过)没(?:有)?$|[吗么?？]$|(\p{Script=Han})(?:没|不)\1/u;
// Missing metadata about an adult prompt must not suppress the child's
// separately stated result, or invent the type of prompt.
export const uncertainSupport =
  /谁|哪(?:个|位|种)|什么人|什么方式|什么提示|忘记|忘了|记不得|记不(?:清|住|得|起)|没(?:有)?(?:记|留意|注意|看到|听清|听见|弄清|看清)|不(?:知道|清楚|确定|记得|晓得)|有无|是否|有没有|怎么(?:帮|提示|提醒)|说不(?:清|准)|不详|未知|不明|不详|不敢说|未提及|没提|没注意|不太清楚|没注意到|没法确认|未记录|没记录|没听到|记不太清|不晓得|记不真切|有人说|似乎|应该|也许|可能|没弄明白/;
export const notWitnessed =
  /(?:没(?:有)?|未(?:能)?|不曾)(?:亲眼|实际|去|仔细|再|能)?(?:看|听|留意|注意|观察|核实|确认|记录|听说|提到|说|讲|喊|回答|开口|出声|作答|回应|选择)|不知情|没在场/;
export const speculative =
  /如果|假如|假设|要是|只要|等到|下次|明[天早晚]|以后|改天|打算|准备让|计划|希望|想让|本来想|等.+再|(?:好了|完了)再|还要|将要|假装|模拟|练习说|万一|明后天|后天|将来|下一次|想象|假使|倘若/;
export const inference =
  /^(?:(?:我|刚才我|刚)(?:原先|本来|原本|之前|起初|刚才|刚|一开始|最初|一直)?(?:猜想?|觉得|还?以为|推测|怀疑|估摸着?|估计|感觉|猜测|琢磨|担心|在想|想(?=[他她孩]))|看起来)[，,:：\s]*(.+)$/;
// No vocabulary of objects, people, test IDs, or token n-grams enters the model.
export function actionFeatures(text: string, hasSteps: boolean, continuation: boolean) {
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
    /看见|看到|听见|听到|发现/.test(t),
  ].map(Number);
}
