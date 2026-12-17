import { child, childName, conditionalPlan, unrealized, nonFactual, doubt, quotation, stripTime } from '../noteLanguage';

export const thirdParty =
  /^(?:听说|据说|据他人|听.+说)|(?:妈妈|爸爸|老师|爷爷|奶奶|家长|哥哥|姐姐|弟弟|妹妹|大人|别人|阿姨|外婆|外公)(?:告诉|说|提到|觉得|问|喊)|(?:电视|视频|故事|绘本|动画|广播|录音|玩偶|玩具|电影|台词|角色|书里|屏幕).*(?:说|讲|喊|问|写)/;
export const otherActor =
  /(?:是|由)我(?!俩|们|和)|我(?:自己|替|帮|来|给[他她]做)|妈妈|爸爸|爷爷|奶奶|大人|成人|家长|老师|哥哥|姐姐|弟弟|妹妹|叔叔|阿姨|外婆|外公/;
const speech =
  /说的是|喊的是|问的是|说了(?:一句|声)?|说|问我|问|喊|讲|告诉我|回答|答道|回我|回了句|嘟囔(?:着说)?|叫道|念叨|嚷(?:着说)?|补充(?:说)?|补了(?:一)?句|嘱咐我|嘱咐|跟我讲|提醒我|请求|接话说|开口道|叫了声|答了一句|重复道|接了句|小声道/;
const silence =
  /^(?:没|未|不)|(?:没(?:有)?|不曾|未曾?|别|不|不能|不肯|没有再|并非|并没(?:有)?|不是|没听.{0,3}|让.{0,3}|想|打算|希望|准备|会|可能|学着|试着|假装|模仿)(?:亲口|大声|小声|再|真|真的)?$/;
const emptySpeech = /^(?:话|过|了|的|什么|一句话|了一句|一声|完|了声|着|起来)$/;
const attributed = /^(?:说|喊|讲|问|告诉我|回答|答道|叫道|回我|回了句)/;
export function childSpeech(text: string, previousChild: boolean) {
  const quote = new RegExp(quotation).exec(text);
  const prefix = quote ? text.slice(0, quote.index) : text;
  const hit = speech.exec(prefix);
  if (!hit) return;
  const before = prefix.slice(0, hit.index);
  if (
    silence.test(before) ||
    /听|转述|复述|学着|学我|代替|重复|如果|下次|要是|假如|假装|别人|别人家|录音|模仿|让我|要他|让[他她]|想让|(?:猜|觉得|希望)|叫[他她]|教[他她]|梦见|梦到|据说|[他她]们|的孩子/.test(
      before,
    )
  )
    return;
  if (
    nonFactual.test(before.replace(/想了想/g, '')) ||
    unrealized.test(before) ||
    /学我|别人|[他她]的(?:爸|妈|老师)|跟读|想说|还会|^(?:孩子|他|她)会/.test(before)
  )
    return;
  const speaker = childName.exec(before);
  if (speaker) {
    const lead = before.slice(0, speaker.index);
    // Temporal and scene adjuncts can precede the subject. For indirect
    // speech require a subject at the beginning or a known temporal adjunct.
    if (
      lead &&
      (!quote ||
        /[我你他她]|家长|大人|老师|姐姐|妹妹|哥哥|弟弟|[爸妈爷奶叔姨]|别人|外婆|外公|让|对|跟|问|叫|教|请|看见|见到|据|听|写|等(?=[他她我])|以为|说|的$/.test(
          lead,
        ))
    )
      return;
    if (/^(?:我|大人|老师|妈妈|爸爸)/.test(before)) return;
  } else if (
    !previousChild ||
    !quote ||
    /^(?:我|妈妈|爸爸|老师|别人|大人|[他她]人|[他她]们|阿姨|叔叔|姐姐|妹妹|哥哥|弟弟)|(?:别人|大人|[他她]人|[他她]们|阿姨|叔叔|姐姐|妹妹|哥哥|弟弟)/.test(
      before,
    )
  )
    return;
  const tail = prefix.slice(hit.index + hit[0].length).replace(/^[：:\s]*|[：:\s]+$/g, '');
  if (quote && tail && !/^(?:了|的|了一句|一句|了一声|了句|着|道|我|我说|是|的是|了声)$/.test(tail)) return;
  if (
    quote &&
    /^(?:了?[吗么]|了?[?？]|了?没有|是.{1,5}说的|是假的|这句话)/.test(text.slice(quote.index + quote[0].length))
  )
    return;
  if (
    !quote &&
    (!speaker ||
      emptySpeech.test(tail) ||
      /^(?:要是|过|了没有|没|的是谁|的是啥|的什么|的是不是|了什么)/.test(tail) ||
      /[“「『"‘']/.test(tail) ||
      /[?？]$/.test(tail) ||
      !attributed.test(hit[0]))
  )
    return;
  const words = quote?.[1] ?? tail.replace(/^(?:想|要)(?=\S)/, '');
  if (!words.trim()) return;
  const action = before.replace(
    /(?:跟|对|冲|向)(?:着)?我$|(?:又|轻轻|小声|大声|轻声|低声|忽然|突然|然后|接着)+$/,
    '',
  );
  const movement =
    child.test(action) &&
    /(?:指着|拉着|抱着|捂着|举着|拿着|看着|望着|盯着|扯着|摸着|端着|抓着|攥着|递着|抬着|侧过|转过|摇头|点头|伸手|摇了|抬手|招手|挥手|拉住|指向|靠近|凑近|指了|拿起|看了|举起|捂住|(.)了\1|把.+(?:推|放|举|拿|递))/.test(
      action,
    ) &&
    !/(?:对着我|看着我轻声)$/.test(before)
      ? action
      : '';
  return { words, movement, quoted: !!quote };
}

// Resolve a quotation followed by its speaker only when attribution is
// explicit. Never take words from a previous sentence, question or denial.
export function trailingSpeaker(s: string) {
  const q = new RegExp(quotation).exec(s);
  if (!q || q.index !== 0 || !q[1].trim()) return;
  const tail = stripTime(s.slice(q[0].length).trim()).replace(
    /^(?:这|那)?(?:句话|句|话|一声)?(?:正是|就是|是)?/,
    '',
  );
  if (
    !child.test(tail) ||
    nonFactual.test(tail) ||
    doubt.test(tail) ||
    conditionalPlan(tail) ||
    /[爸妈爷奶]|老师|同学|别人|转述|电视|绘本|故事|视频|播音|台词|写|问我说|学我|跟读/.test(tail)
  )
    return;
  if (/(?:说|讲|喊|问|回答|告诉我|嚷|叫)(?:的|道|了我|我|了|过|出来的|的话)?(?:原话|话|一声)?$/.test(tail))
    return q[1];
}
