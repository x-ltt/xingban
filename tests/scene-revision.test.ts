import { describe, it, expect } from 'vitest';
import {
  changesFromText,
  confirmCard,
  newCard,
  projectAdult,
  projectChild,
  projectHandoff,
} from '../src/family/cards';

function parse(...sentences: string[]) {
  const c = newCard('change');
  sentences.forEach((s) => changesFromText(c, s));
  return confirmCard(c);
}

describe('变化信息按含义更新', () => {
  it.each(['还是', '仍然', '依然'])('接送地点没有变化 %s', (adverb) => {
    const c = parse('本来妈妈来接，改成外婆来接，' + adverb + '在学校门口等。');
    expect(c.fields.unchanged.value).toBe('在学校门口等');
    expect(projectChild(c).speech).toContain('外婆来接你');
    expect(projectChild(c).speech).not.toContain('下一步还没定');
  });
  it.each(['还是', '仍然'])('不变的交通不覆盖活动 %s', (adverb) => {
    const c = parse('原来去公园，改去图书馆，' + adverb + '坐公交车。');
    expect(c.fields.after.value).toBe('去图书馆');
    expect(c.fields.unchanged.value).toBe('坐公交车');
  });
  it.each(['还是下午三点', '时间不变，仍然是下午三点'])('时间和活动 %s', (time) => {
    const c = parse('原来去游泳，改去散步，' + time);
    expect(c.fields.time.value).toBe('下午三点');
    expect(c.fields.after.value).toBe('去散步');
  });
  it.each(['如果下雨就改去教室', '可能改去教室', '还是去教室吧', '去教室还是去操场？'])(
    '条件或提议不能变成决定 %s',
    (s) => {
      expect(parse('原来去操场，' + s).fields.after.value).toBe('');
    },
  );
  it.each(['不对，改在家。', '后来决定留在家里。', '最终决定待在家里。'])(
    '更正清除中间地点和选项 %s',
    (ending) => {
      const c = parse('本来去公园，改去图书馆，可以借书，' + ending);
      expect(c.fields.after.value).toContain('在家');
      expect(
        JSON.stringify([
          projectAdult(c),
          projectChild(c),
          projectHandoff(c, ['message', 'choices', 'response']),
        ]),
      ).not.toMatch(/图书馆|借书/);
    },
  );
  it.each(['谁来接还没定', '接送人待通知', '奶奶也来不了'])('撤回接送人 %s', (s) => {
    const c = parse('原来是爸爸来接，改成奶奶来接，还是在东门等。', s);
    expect(c.fields.companion.value).toBe('');
    expect(projectChild(c).speech).not.toContain('奶奶');
    expect(c.fields.unchanged.value).toContain('东门');
  });
  it('更正无法确定时不保留旧目的地', () => {
    expect(parse('改去江边', '后来决定另找个暖和的地方').fields.after.value).toBe('');
  });
});

describe('多次输入时逐项核对', () => {
  it('活动需要满足条件时，撤下对应地点并保留接送人', () => {
    const c = parse('下午去美术馆，姐姐来接。', '美术馆要是预约成功才能去。');
    expect(c.fields.after.value).toBe('');
    expect(projectChild(c).speech).not.toContain('美术馆');
    expect(c.fields.companion.value).toBe('姐姐');
  });
  it('从并列的不变事项中撤下一项', () => {
    const c = parse('改去书店，看动画和画画都照旧。', '看动画这一项先别放卡上。');
    expect(c.fields.unchanged.value).toBe('画画');
    expect(projectHandoff(c, ['message']).message).not.toContain('动画');
  });
  it('单独撤回时间不影响其他事实', () => {
    const c = parse('今天四点半去菜场。', '时间先留空。');
    expect(c.fields.time.value).toBe('');
    expect(c.fields.after.value).toBe('去菜场');
  });
  it('仅修改接送人，接着去的地点不丢失', () => {
    const c = parse('今天舅舅来接，接了去看展。', '换成小姨来接，地点没变。');
    expect(c.fields.companion.value).toBe('小姨');
    expect(c.fields.after.value).toBe('去看展');
  });
});

it('取消附加行程不能产生一条新的原计划', () => {
  const c = parse('今天去小广场，顺便去买杂志。', '买杂志那一趟取消，只去小广场。');
  expect(projectChild(c).speech).not.toContain('杂志');
  expect(c.fields.after.value).toContain('小广场');
});
it('删去一栏就不再带入交接和儿童页', () => {
  const c = parse('去公园，舅舅陪你。', '陪同人先删了。');
  expect(c.fields.companion.value).toBe('');
  expect(projectChild(c).speech).not.toContain('舅舅');
});

it('接送人和钟点同时变化时，接送人不覆盖地点', () => {
  const c = parse('今天三点姑姑来接，接了去体育馆。', '四点半见，接你的人又改成姨妈。');
  expect(c.fields.time.value).toBe('四点半');
  expect(c.fields.companion.value).toBe('姨妈');
  expect(c.fields.after.value).toContain('体育馆');
  expect(projectChild(c).speech).not.toContain('姑姑');
});
it('称呼独立更正不进入活动栏', () => {
  const c = parse('今天叔叔陪你去滑冰，换成舅舅。', '舅舅有课，还是让姑姑陪你去滑冰吧，已经确定了。');
  expect(c.fields.companion.value).toBe('姑姑');
  expect(c.fields.after.value).toContain('滑冰');
  expect(projectChild(c).speech).not.toMatch(/叔叔|舅舅/);
});

describe('非对称安全优先更正门控（Fail-Safe Invalidation Gate）', () => {
  it('扩展亲属与教师/教练称呼遇到口语临时变动时保守清空，不残留旧人名', () => {
    const c = parse('今天表哥陪你去踢球。', '表哥临时加班抽不出空，另外再找人。');
    expect(c.fields.companion.value).toBe('');
    expect(projectChild(c).speech).not.toContain('表哥');
    expect(projectHandoff(c, ['message']).message.join('')).not.toContain('表哥');
  });

  it('第三人称代词指代已确认接送人且出现不可用信息时清空旧接送人', () => {
    const c = parse('今天外婆来接你。', '刚来电话说她生病发烧，这趟耽搁了。');
    expect(c.fields.companion.value).toBe('');
    expect(projectChild(c).speech).not.toContain('外婆');
  });

  it('同轮前后句出现人称代词与地点指代时正确承接新事实', () => {
    const c1 = parse('今天放学在东门等，你找一下外公，他去接你。');
    expect(c1.fields.companion.value).toBe('外公');
    const c2 = parse('今天在红房子吃午饭，改到蓝房子。', '蓝房子那桌没订上，刚订好竹园餐厅，就去那儿。');
    expect(c2.fields.after.value).toContain('竹园餐厅');
    expect(projectChild(c2).speech).not.toContain('蓝房子');
  });

  it('多句同时保留“课和时间都没动”时不误伤时间和活动', () => {
    const c = parse(
      '今天下午两点去科学课，奶奶陪你去。',
      '先把奶奶陪同那条撤了，还没定谁陪，课和时间都没动。',
    );
    expect(c.fields.companion.value).toBe('');
    expect(c.fields.time.value).toContain('两点');
    expect(c.fields.after.value).toContain('科学课');
  });

  it('精确匹配亲属与老师称呼，防止前缀词混入接送人并覆盖旧接送人', () => {
    const c = parse(
      '等会儿三点是奶奶接去上语言课。',
      '奶奶坐过站赶不过来了，三点改妈妈直接去接，不让奶奶跑了。',
    );
    expect(c.fields.companion.value).toBe('妈妈');
    expect(projectChild(c).speech).not.toContain('奶奶');
    expect(projectChild(c).speech).not.toContain('等会儿');
  });

  it('接放学改爸爸去了正确替换旧接送人', () => {
    const c = parse(
      '今天下午四点妈妈接放学，然后带去感统教室上课。',
      '接放学改爸爸去了，时间还是下午四点不变。',
    );
    expect(c.fields.companion.value).toBe('爸爸');
    expect(projectChild(c).speech).not.toContain('妈妈');
  });

  it('几点看情况与不可用接送人在同轮同时清空旧值', () => {
    const c = parse(
      '今天下午三点半原本是叔叔开车接去奶奶家吃晚饭。',
      '叔叔临时有事去不了了，那个先撤回，几点出发也看情况。',
    );
    expect(c.fields.companion.value).toBe('');
    expect(c.fields.time.value).toBe('');
    expect(projectChild(c).speech).not.toContain('叔叔');
    expect(projectChild(c).speech).not.toContain('三点半');
  });

  it('带修饰词的彻底取消不去了清空原目的地', () => {
    const c = parse('今天下午三点外婆带去动物园看猴子。', '下午三点动物园彻底取消不去了，外婆也不去了。');
    expect(c.fields.after.value).toBe('');
    expect(projectChild(c).speech).not.toContain('去动物园');
  });

  it('排不开了不误当作闭馆，原本句不泄漏作废时间与接送人', () => {
    const c = parse(
      '今天上午九点原本约了李老师来家里上感统课。',
      '李老师刚才说上午九点排不开了，感统课还是照常。',
    );
    expect(c.fields.before.value).not.toContain('上午九点');
    expect(projectChild(c).speech).not.toContain('上午九点排');
  });

  it('最后决定句式同时更新钟点和接送人，不残留旧钟点', () => {
    const c = parse(
      '今天不去乐高班了，阿姨四点接去滑冰场，不对，时间说错了是四点半。',
      '刚又通知滑冰场维护，不去了，最后决定还是五点阿姨带去图书馆。',
    );
    expect(c.fields.time.value).toBe('五点');
    expect(c.fields.companion.value).toBe('阿姨');
    expect(c.fields.after.value).toContain('图书馆');
    expect(projectChild(c).speech).not.toContain('四点半');
  });

  it('已明确不去原活动后，原定中间方案不覆盖before，跨日延后不写入当天before', () => {
    const c1 = parse(
      '今天不去手工课了，原定姨妈带去儿童剧场。',
      '儿童剧场不一定开演，谁接和去哪现在都没定。',
    );
    expect(c1.fields.before.value).toBe('手工课');
    expect(projectChild(c1).speech).not.toContain('儿童剧场');

    const c2 = parse(
      '今天放学不去足球班了，爸爸四点半带去面包房。',
      '顺便提醒，原计划去干洗店取大衣改到后天阿姨去办，今天照常爸爸四点半带去面包房。',
    );
    expect(c2.fields.before.value).toBe('足球班');
    expect(projectChild(c2).speech).not.toContain('干洗店');
    expect(projectChild(c2).speech).not.toContain('阿姨');
  });

  it('指代尾句这点/老样子/照旧不覆盖具体不变事项，取消掉不写入before', () => {
    const c1 = parse(
      '下午的感统课今天取消，换成去植物园散步，出门背着蓝色水壶。',
      '妈妈四点带去植物园，蓝色水壶照旧带着，这点不变。',
    );
    expect(c1.fields.unchanged.value).toContain('蓝色水壶');

    const c2 = parse(
      '今天不去早教中心了，爸爸五点接去吃饺子，吃完再去玩具店。',
      '玩具店今天不去了，取消掉，就五点爸爸带去吃饺子。',
    );
    expect(c2.fields.before.value).toBe('早教中心');
  });

  it('跨日语句与另外/先说下/中段改到明天完全隔离，那今天切回当天', () => {
    const c1 = parse(
      '今天不去体能训练营了，训练营挪到明天傍晚六点去，王教练带。',
      '那今天下午三点半改由爷爷带他去市民广场放风筝。',
    );
    expect(c1.fields.before.value).toBe('体能训练营');
    expect(c1.fields.companion.value).toBe('爷爷');
    expect(c1.fields.time.value).toBe('下午三点半');
    expect(c1.fields.after.value).toContain('市民广场');
    expect(projectChild(c1).speech).not.toContain('王教练');

    const c2 = parse(
      '先说下明天上午叔叔十点要带去火车站接舅舅。',
      '今天的话，下午不去书法工作室了，爸爸带去理发店理发。',
    );
    expect(c2.fields.time.value).toBe('');
    expect(c2.fields.companion.value).toBe('爸爸');
    expect(projectChild(c2).speech).not.toContain('十点');
    expect(projectChild(c2).speech).not.toContain('叔叔');
  });

  it('不用赶时间/时间另算清空作废钟点，改到钟点+进去只改时间，改带/换去正常更新目的地', () => {
    const c1 = parse(
      '今天下午不去绘本室了，爸爸下午四点带他去体育馆看乒乓球赛。',
      '下午四点这个时间点作废了，不用赶四点，爸爸带去体育馆但时间另算。',
    );
    expect(c1.fields.time.value).toBe('');
    expect(projectChild(c1).speech).not.toContain('四点');

    const c2 = parse(
      '今天不去钢琴教室了，改去科技馆看展，奶奶下午两点带他去。',
      '科技馆下午两点那场约满了，改到下午四点进去，还是奶奶带着去。',
    );
    expect(c2.fields.time.value).toBe('下午四点');
    expect(c2.fields.after.value).toContain('科技馆');
    expect(projectChild(c2).speech).not.toContain('下午两点');

    const c3 = parse(
      '今天上午不去手工坊做陶艺了，姨妈带他去城北植物园看多肉。',
      '城北太远了，姨妈改带他去市民广场看喷泉。',
    );
    expect(c3.fields.companion.value).toBe('姨妈');
    expect(c3.fields.after.value).toContain('市民广场');
    expect(projectChild(c3).speech).not.toContain('植物园');

    const c4 = parse(
      '今天上午十点不去菜市场了，改去万达超市买水果，爸爸陪着去。',
      '超市人太多了，换去街角生鲜店吧，还是爸爸十点陪着去。',
    );
    expect(c4.fields.after.value).toContain('街角生鲜店');
    expect(projectChild(c4).speech).not.toContain('万达超市');
  });

  it('去不去得看天气情况与看状态再决定不写入after', () => {
    const c1 = parse(
      '今天上午的户外拓展课先取消，要是十点前雨停了就去紫竹院公园。',
      '现在外面还在飘雨，去不去紫竹院公园得看天气情况，先不算定下来。',
    );
    expect(c1.fields.after.value).toBe('');
    expect(projectChild(c1).speech).not.toContain('紫竹院公园');

    const c2 = parse(
      '今天晚上不去舞蹈教室了，原本打算七点带去小区超市逛逛。',
      '但孩子说有点困，晚上七点去不去小区超市还不一定，看状态再决定。',
    );
    expect(c2.fields.after.value).toBe('');
    expect(c2.fields.time.value).toBe('');

    const c3 = parse(
      '今天下午两点半不去美术工作室了。',
      '刚姨妈问要不要改去市民广场，两点半也不一定赶得上。',
    );
    expect(c3.fields.time.value).toBe('');
    expect(projectChild(c3).speech).not.toContain('两点半');
  });

  it('再出发/那场/再过去正确更新钟点并清理时间修饰，取消不去了保护before，规矩不变不覆盖unchanged', () => {
    const c1 = parse(
      '今天不去陶艺坊了，改去儿童乐园，下午两点奶奶带过去。',
      '时间往后挪一下，两点太早了，改到三点半再出发，还是奶奶带去儿童乐园。',
    );
    expect(c1.fields.time.value).toBe('三点半');
    expect(c1.fields.after.value).toContain('儿童乐园');
    expect(projectChild(c1).speech).not.toContain('两点');

    const c2 = parse(
      '今天不去击剑馆了，改去外婆家，原本约好三点出发，不对，记混了是三点半。',
      '刚才老师通知放学推迟了，后来决定四点半再过去外婆家。',
    );
    expect(c2.fields.time.value).toBe('四点半');
    expect(c2.fields.after.value).toContain('外婆家');
    expect(projectChild(c2).speech).not.toContain('三点半');

    const c3 = parse(
      '今天不去编程班了，改去文化馆看木偶戏，本来是两点，刚又改成两点半。',
      '售票处刚才来消息说两点半那场满了，后来决定换成四点半那场。',
    );
    expect(c3.fields.time.value).toBe('四点半');
    expect(c3.fields.after.value).toContain('文化馆');
    expect(projectChild(c3).speech).not.toContain('两点半');

    const c4 = parse(
      '今天小提琴课取消不去了，原本说去文化宫，由表姐带着。',
      '文化宫今天闭馆，改去市民广场，还是表姐陪着。',
    );
    expect(c4.fields.before.value).toBe('小提琴课');
    expect(c4.fields.after.value).toContain('市民广场');
    expect(projectChild(c4).speech).not.toContain('文化宫');

    const c5 = parse('今天不去篮球训练了，改去外婆家待一会儿，晚上还是回家睡。', '晚上回家睡这一点不变。');
    expect(c5.fields.after.value).toContain('外婆家');

    const c6 = parse(
      '今天不去围棋课了，改去叔叔家，到了还是先写完作业。',
      '到了叔叔家还是先写完作业再玩，规矩不变。',
    );
    expect(c6.fields.unchanged.value).toContain('写完作业');
  });

  it('接的人改口带钟点、晚点不去与校门口接人不覆盖主目的地、没有别的安排清空跨日残留', () => {
    const c1 = parse(
      '今天晚点不去机器人教室了，本来想改去儿童剧场看木偶戏。',
      '木偶戏的票还没抢到，先不去儿童剧场，去哪看情况。',
    );
    expect(c1.fields.before.value).toBe('机器人教室');
    expect(projectChild(c1).speech).not.toContain('儿童剧场');

    const c2 = parse(
      '今天放学不去声乐班了，先改去儿童医院吧，三点一刻阿姨接。',
      '刚医院打电话说不用复查了，后来决定改去社区图书馆看书，接的人也改口让爸爸四点半去。',
    );
    expect(c2.fields.companion.value).toBe('爸爸');
    expect(c2.fields.time.value).toBe('四点半');
    expect(c2.fields.after.value).toContain('社区图书馆');
    expect(projectChild(c2).speech).not.toContain('阿姨');

    const c3 = parse(
      '今天不去拉丁舞课了，改去美术馆看油画展，两点四十姑姑带去。',
      '美术馆今天闭馆，看油画展改到明天下午两点四十姑姑带去，今天就是拉丁舞课请假，没有别的安排。',
    );
    expect(c3.fields.before.value).toBe('拉丁舞课');
    expect(c3.fields.after.value).toBe('');
    expect(c3.fields.companion.value).toBe('');
    expect(c3.fields.time.value).toBe('');

    const c4 = parse(
      '今天放学不去击剑馆了，改去眼科医院测视力，晚饭照常在家吃。',
      '顺便说下，晚上还是在家吃晚饭，这点不变，四点十分爸爸去校门口接。',
    );
    expect(c4.fields.after.value).toContain('眼科医院');
    expect(c4.fields.companion.value).toBe('爸爸');
    expect(c4.fields.time.value).toBe('四点十分');

    const c5 = parse(
      '今天不去象棋社了，改去滨江公园放风筝，三点四十舅舅在门口等。',
      '还是三点四十去滨江公园放风筝，舅舅没赶上车，改成阿姨在门口等。',
    );
    expect(c5.fields.after.value).toContain('滨江公园');
    expect(c5.fields.companion.value).toBe('阿姨');
  });

  it('要看精神怎么样不写入after，奶奶今天陪着提取陪同人，最终定在两点半准时走不覆盖after为在走', () => {
    const c1 = parse(
      '今天上午不去早教班了，奶奶原本想带你去百货商场逛一逛。',
      '奶奶今天照样陪着你，但到底去不去百货商场还没定下来，要看你起床后精神怎么样。',
    );
    expect(c1.fields.after.value).toBe('');
    expect(c1.fields.companion.value).toBe('奶奶');

    const c2 = parse(
      '今天不去口才班了，爸爸带你去动物园，改到三点。',
      '爸爸查了班车表，三点有点晚，后来决定最终定在两点半准时走。',
    );
    expect(c2.fields.time.value).toBe('两点半');
    expect(c2.fields.after.value).toContain('动物园');
  });

  it('时间也不卡四点了清空作废钟点，穿好外套与晚上的安排不变不覆盖主目的地或unchanged', () => {
    const c1 = parse(
      '今天不去陶泥课了，改去小明家写作业，原本约好哥哥四点送过去。',
      '不用哥哥送了，哥哥那头取消，宝宝自己去小明家写作业就行，时间也不卡四点了。',
    );
    expect(c1.fields.time.value).toBe('');
    expect(c1.fields.companion.value).toBe('');
    expect(projectChild(c1).speech).not.toContain('四点');

    const c2 = parse(
      '今天不去泥塑工坊了，改去植物园温室，爸爸陪着去，穿好防晒外套。',
      '衣服方面照旧穿防晒外套，和原计划一样不用换。',
    );
    expect(c2.fields.after.value).toContain('植物园温室');

    const c3 = parse(
      '今天少儿合唱团取消了，改去水族馆，晚上回来还要照例听睡前故事。',
      '晚上的安排不变，临睡前跟平时一样继续讲睡前故事。',
    );
    expect(c3.fields.unchanged.value).toContain('睡前故事');
  });

  it('不上课保护before，赶不上不写入after，在馆门口接人不覆盖主目的地，只安排更新目的地', () => {
    const c1 = parse(
      '今天不上小提琴课了，表姐带你去体育用品店挑护腕。',
      '体育用品店今天盘点关门，改去文具批发城买画笔，还是表姐带你去。',
    );
    expect(c1.fields.before.value).toBe('小提琴课');
    expect(c1.fields.after.value).toContain('文具批发城');
    expect(projectChild(c1).speech).not.toContain('体育用品店');

    const c2 = parse(
      '今天不去滑冰场了，改去新华书店，本来约两点，刚才弄错了老师改约三点。',
      '三点还是赶不上校车，后来又重新约好改到四点半过去，妈妈陪你。',
    );
    expect(c2.fields.time.value).toBe('四点半');
    expect(c2.fields.after.value).toContain('新华书店');

    const c3 = parse(
      '今天下午不去游泳馆了，改去少儿图书馆看绘本，记得把保温水壶带上。',
      '对了，下午四点妈妈在馆门口接你，喝水用的水壶还是照旧随身带着。',
    );
    expect(c3.fields.after.value).toContain('少儿图书馆');
    expect(c3.fields.companion.value).toBe('妈妈');

    const c4 = parse(
      '今天不去芭蕾舞课了，叔叔带你去美术馆看画展，顺道还要去吃披萨。',
      '晚上吃家里做的面条，吃披萨那项取消了，叔叔也临时有会去不了，今天就只安排去美术馆看画展。',
    );
    expect(c4.fields.after.value).toContain('美术馆');
    expect(c4.fields.companion.value).toBe('');
  });

  it('最终改成钟点+任意动词只更新时间不覆写主目的地，地铁口等不覆盖美术馆且保留钟点', () => {
    const c1 = parse(
      '今天不去国画班了，改去儿童口腔科洗牙，十点去……不对，刚看单子写的是十一点。',
      '护士刚才打来电话调号了，最终改成下午两点半洗牙，妈妈陪你过去。',
    );
    expect(c1.fields.time.value).toBe('下午两点半');
    expect(c1.fields.after.value).toContain('儿童口腔科');
    expect(c1.fields.companion.value).toBe('妈妈');
    expect(projectChild(c1).speech).not.toContain('十一点');

    const c2 = parse(
      '今天不去街心公园滑滑板了，改去儿童美术馆看画展，水壶要灌满带好。',
      '水壶还是跟平时一样自己背着，两点半爸爸在地铁口等你。',
    );
    expect(c2.fields.time.value).toBe('两点半');
    expect(c2.fields.companion.value).toBe('爸爸');
    expect(c2.fields.after.value).toContain('儿童美术馆');
  });

  it('看你到时候想干嘛不写入after，最后又改成替换旧人，随性一点不误抓一点且反正提取同伴', () => {
    const c1 = parse(
      '今天不去古筝课了，妈妈四点半来接。',
      '今天去哪儿玩还没定，看你到时候想干嘛，妈妈还是四点半准时来接。',
    );
    expect(c1.fields.after.value).toBe('');
    expect(c1.fields.companion.value).toBe('妈妈');

    const c2 = parse(
      '今天不去奥数班了，后来换成叔叔三点半来接。',
      '叔叔刚打电话说车送去保养了，最后又改成小姨四点整来接你去奶奶家。',
    );
    expect(c2.fields.companion.value).toBe('小姨');
    expect(c2.fields.time.value).toBe('四点整');
    expect(c2.fields.after.value).toContain('奶奶家');
    expect(projectChild(c2).speech).not.toContain('叔叔');

    const c3 = parse(
      '今天不去口才班了，约好三点半叔叔带你去宠物店看小猫。',
      '刚才把三点半这个时间取消了，什么时候出门随性一点，反正是叔叔带你去宠物店。',
    );
    expect(c3.fields.time.value).toBe('');
    expect(c3.fields.companion.value).toBe('叔叔');
    expect(c3.fields.after.value).toContain('宠物店');
  });

  it('改带去更新目的地，最后还是带人与钟点覆盖旧人，改口与改到由提取同伴，一点没变不写unchanged', () => {
    const c1 = parse(
      '今天放学不去击剑馆了，改去市民广场放风筝，爸爸五点半带过去。',
      '广场风太大，爸爸不变，还是五点半，改带去室内海洋馆。',
    );
    expect(c1.fields.after.value).toContain('海洋馆');
    expect(projectChild(c1).speech).not.toContain('市民广场');

    const c2 = parse(
      '今天不去象棋社了，改去体育公园散步，后来换成小姨接。',
      '刚才弄错了，小姨今天值班，最后还是大伯四点半来接去体育公园。',
    );
    expect(c2.fields.companion.value).toBe('大伯');
    expect(c2.fields.time.value).toBe('四点半');
    expect(c2.fields.after.value).toContain('体育公园');
    expect(projectChild(c2).speech).not.toContain('小姨');

    const c3 = parse(
      '今天不去架子鼓练习室了，改去公园划脚踏船，本来姨夫两点半接。',
      '不对，姨夫记错时间了，后来改口换成表哥四点整来接去划船。',
    );
    expect(c3.fields.companion.value).toBe('表哥');
    expect(c3.fields.time.value).toBe('四点整');

    const c4 = parse(
      '今天不去编程营了，改去口腔医院洗牙，刚说十点半。',
      '后来决定改到下午两点二十由妈妈带去。',
    );
    expect(c4.fields.companion.value).toBe('妈妈');
    expect(c4.fields.time.value).toBe('下午两点二十');

    const c5 = parse(
      '今天不去书法教室了，改去烘焙坊买面包，回屋先写完口算题。',
      '先做口算题这件事照旧，一点没变。',
    );
    expect(c5.fields.unchanged.value).toContain('口算题');

    const s037 = parse('原本考虑去社区医院复查，绕了一圈后来还是决定去妇幼保健院检查。');
    expect(s037.fields.after.value).toBe('去妇幼保健院检查');
    expect(s037.fields.unchanged.value).toBe('');

    const s038 = parse(
      '今天不去轮滑社了，先是说三点去商场买鞋，后来改成四点去。',
      '不对，商场五点才开始搞活动，刚才弄错了，最终改在五点去买鞋，还是舅妈带你去。',
    );
    expect(s038.fields.before.value).toBe('轮滑社');
    expect(s038.fields.after.value).toBe('去买鞋');
    expect(s038.fields.after.value).not.toContain('在去');
    expect(s038.fields.companion.value).toBe('舅妈');
    expect(s038.fields.time.value).toBe('五点');

    const s039 = parse(
      '今天傍晚不去游泳馆了，爸爸本来打算带你去河边广场骑车，后来说太晒改去地下超市。',
      '超市刚刚也停电了，爸爸改口说现在直接去爷爷家吃晚饭。',
    );
    expect(s039.fields.before.value).toBe('游泳馆');
    expect(s039.fields.after.value).toBe('去爷爷家吃晚饭');
    expect(s039.fields.after.value).not.toContain('地下超市');

    const t017 = parse(
      '上午十一点本来要去游泳馆，改去康复中心做感统，是外婆带他过去。',
      '外婆膝盖疼走不动，上午十一点就换成叔叔开车送他去康复中心吧。',
    );
    expect(t017.fields.before.value).toContain('游泳馆');
    expect(t017.fields.after.value).toContain('康复中心');
    expect(t017.fields.companion.value).toBe('叔叔');
    expect(t017.fields.time.value).toContain('十一点');

    const t018 = parse(
      '今天傍晚五点去小姨家吃晚饭，原来是姐姐带着，现在改由哥哥接他去。',
      '小姨家临时有事不去了，五点钟改在自己家吃晚饭，哥哥过来陪着。',
    );
    expect(t018.fields.before.value).not.toContain('姐姐');
    expect(t018.fields.before.value).toContain('小姨家');
    expect(t018.fields.after.value).toContain('家');
    expect(t018.fields.companion.value).toBe('哥哥');

    const t021 = parse(
      '今天下午两点本来要去植物园，现在改去室内儿童图书馆，妈妈带他去。',
      '要是在图书馆待得早结束，看情况要不要顺便去楼下买蛋糕，先不定。',
    );
    expect(t021.fields.before.value).toContain('植物园');
    expect(t021.fields.after.value).toContain('图书馆');
    expect(t021.fields.companion.value).toBe('妈妈');
    expect(t021.fields.time.value).toContain('两点');

    const t034 = parse(
      '今天本来下午四点去医院做检查，现在改到下午两点去社区卫生站，妈妈带他。',
      '不对不对，刚才记串了，卫生站下午两点休息，是三点半去社区卫生站，而且是外婆带他去。',
    );
    expect(t034.fields.before.value).toContain('医院');
    expect(t034.fields.after.value).toContain('社区卫生站');
    expect(t034.fields.companion.value).toBe('外婆');
    expect(t034.fields.time.value).toBe('三点半');

    const t041 = parse(
      '今天下午三点本来要去动物园，现在改去超市买酸奶，买完再去小广场玩滑梯，妈妈带他。',
      '刚看天阴下来了，小广场就不去了，下午三点妈妈就带他去超市买酸奶，买完直接回。',
    );
    expect(t041.fields.before.value).toContain('动物园');
    expect(t041.fields.after.value).toContain('超市');
    expect(t041.fields.after.value).not.toContain('小广场');
    expect(t041.fields.companion.value).toBe('妈妈');

    const t056 = parse(
      '今天下午一点半本来约了言语训练，刚才机构打电话说老师生病调到周五下午四点了。',
      '既然调到周五了，今天下午一点半就没有训练了，也不另行外出，他自己先在家午睡。',
    );
    expect(t056.fields.before.value).toContain('言语训练');
    expect(t056.fields.after.value).toContain('家');
    expect(t056.fields.after.value).not.toContain('周五');
    expect(t056.fields.time.value).not.toContain('四点');

    const t051 = parse(
      '今天下午三点本来要去儿童医院做评估，医生那边排不开，改约到明天上午九点了。',
      '对，今天下午儿童医院不去了，改明天再去，今天下午先不安排其他外出了。',
    );
    expect(t051.fields.before.value).toContain('儿童医院');
    expect(t051.fields.after.value).toBe('');
    expect(t051.fields.time.value).toBe('');

    const u012 = parse(
      '上午十点本来是外公带他去菜市场买菜，外公膝盖有点酸，改由阿姨陪着去菜市场。',
      '刚刚看外面下起小雨，菜市场路滑不去了，阿姨改带他去楼下室内儿童角玩。',
    );
    expect(u012.fields.before.value).not.toContain('外公');
    expect(u012.fields.before.value).toContain('菜市场');
    expect(u012.fields.after.value).toContain('儿童角');
    expect(u012.fields.companion.value).toBe('阿姨');

    const u017 = parse(
      '下午五点本来要去网球场看哥哥打球，太阳太毒了，改去商场负一楼书店逛逛，妈妈陪着去。',
      '妈妈刚接到电话要去物业办门禁卡，书店改让外公陪他去，五点准时过去。',
    );
    expect(u017.fields.companion.value).toBe('外公');
    expect(u017.fields.after.value).toContain('书店');

    const u024 = parse(
      '今天下午本来约了四点去感统教室上课，刚才感觉孩子情绪不太稳，先确定改去安静的植物园散散步，妈妈陪着。',
      '如果三点半太阳太晒的话，也可能改去万象城逛超市，具体到三点半再看天色。',
    );
    expect(u024.fields.time.value).toContain('四点');
    expect(u024.fields.after.value).toContain('植物园');
    expect(projectChild(u024).speech).not.toContain('三点半');

    const u043 = parse(
      '今天下午三点本来要去游泳馆，刚才改去美术教室画画，顺便晚上五点再去外公家吃饭。',
      '外公说他今晚要出门，去外公家吃饭这趟先撤了，就只保留三点去美术教室画画，爷爷陪着。',
    );
    expect(u043.fields.after.value).toContain('美术教室');
    expect(u043.fields.after.value).not.toContain('外公家');
    expect(u043.fields.companion.value).toBe('爷爷');
    expect(u043.fields.time.value).toBe('三点');

    const u044 = parse(
      '原本上午十点要去儿童乐园，刚才听说要下雨，不仅想改去新华书店，还把时间改到十一点半了，爸爸带去。',
      '刚看雨停了，时间还是照原先十点出发别推迟了，不过新华书店依然去，不用回儿童乐园。',
    );
    expect(u044.fields.time.value).toBe('十点');
    expect(u044.fields.after.value).toContain('新华书店');

    const u045 = parse(
      '本来下午四点是奶奶陪着去街心花园散步，刚才说改去游乐城，并换成表姐陪着去。',
      '表姐说游乐城声音太吵不适合孩子，去游乐城这事撤回，照原计划去街心花园；人倒还是让表姐陪着去，四点走。',
    );
    expect(u045.fields.before.value).not.toContain('奶奶');
    expect(u045.fields.after.value).toContain('街心花园');
    expect(u045.fields.companion.value).toBe('表姐');

    const u046 = parse(
      '今天下午两点半本来是妈妈陪着去感统课，刚改去社区小公园，还多加了一段去超市买酸奶，人也换成外公。',
      '孩子今天体力有限，去超市买酸奶这段去掉吧，外公只带他去社区小公园坐会儿，两点半出发。',
    );
    expect(u046.fields.after.value).toContain('小公园');
    expect(u046.fields.companion.value).toBe('外公');

    const u051 = parse(
      '今天下午三点本来要去区图书馆借书，刚才外婆说有点头晕陪不了了。',
      '那借书改到明天下午三点再去吧，今天下午先不安排外出活动了。',
    );
    expect(u051.fields.before.value).toContain('图书馆');
    expect(u051.fields.after.value).toBe('');
    expect(u051.fields.time.value).toBe('');

    const u052 = parse(
      '本来今天上午十点要去动物园看熊猫，孩子昨夜没睡好一直打哈欠。',
      '刚才跟爸爸商量了，动物园挪到这周六上午十点再去，今天全天就在家里歇着画画，妈妈陪着。',
    );
    expect(u052.fields.before.value).toContain('动物园');
    expect(u052.fields.after.value).toContain('家');
    expect(u052.fields.time.value).toBe('');
    expect(u052.fields.companion.value).toBe('妈妈');

    const v038 = parse(
      '本来今天傍晚五点去外婆家，刚改成五点半去医院拿化验单。',
      '化验单说手机上就能看不用去跑一趟了，那直接回自己家吃饭休息，爸爸在家陪着。',
    );
    expect(v038.fields.before.value).toContain('外婆家');
    expect(v038.fields.after.value).toContain('家');
    expect(v038.fields.companion.value).toBe('爸爸');
    expect(v038.fields.time.value).toBe('');

    const v044 = parse(
      '今天上午不去儿童医院了，改去感统中心上课，顺带十一点去对面面包店买吐司。',
      '孩子上午耗精力多怕闹脾气，买吐司那段先撤掉，上完感统课直接回来。',
    );
    expect(v044.fields.before.value).toContain('儿童医院');
    expect(v044.fields.after.value).toContain('感统中心');
    expect(v044.fields.time.value).toBe('');

    const v058 = parse(
      '今天下午不去科学馆了，改去像上周那样的小区花园喂鱼，三点半去。',
      '嗯对，就是今天三点半阿姨带去小区花园，顺便提醒一下科学馆改到下周六再去。',
    );
    expect(v058.fields.before.value).toContain('科学馆');
    expect(v058.fields.after.value).not.toContain('上周');
    expect(v058.fields.after.value).toContain('小区花园');
    expect(v058.fields.companion.value).toBe('阿姨');
    expect(v058.fields.time.value).toBe('三点半');

    const w022 = parse(
      '本来下午两点约了去感统训练馆，爸爸陪着去。',
      '刚刚老师发微信说馆里消毒今天停课，那今天原定两点爸爸带去训练馆就先取消了，后面要改去森林公园还是外婆家，还没定呢。',
    );
    expect(w022.fields.before.value).toContain('感统训练馆');
    expect(w022.fields.after.value).toBe('');
    expect(w022.fields.time.value).toBe('');

    const w025 = parse(
      '原本两点半爸爸带去儿童乐园，刚刚看朋友圈说那儿今天人挤人。',
      '那两点半的儿童乐园肯定不去了，不过要不干脆回家待着，要不换去书店，等爸爸接上娃再看情况定。',
    );
    expect(w025.fields.after.value).toBe('');
    expect(w025.fields.after.value).not.toContain('朋友圈');

    const w033 = parse(
      '下午两点本来是奶奶带去公园滑滑梯，刚说奶奶要去拿药，换成姑姑两点半带去。',
      '姑姑刚才又回话赶不过来，最后敲定还是四点由外婆带去公园滑滑梯吧，地方不动。',
    );
    expect(w033.fields.after.value).toContain('公园');
    expect(w033.fields.companion.value).toBe('外婆');
    expect(w033.fields.time.value).toBe('四点');

    const w034 = parse(
      '今天本来下午三点去儿童医院看牙齿，刚才改成了去社区医院，时间调到三点半。',
      '社区医院牙科今天休息，折腾一圈还是改回四点去和平路那家口腔诊所吧，妈妈陪。',
    );
    expect(w034.fields.after.value).toContain('口腔诊所');
    expect(w034.fields.time.value).toBe('四点');

    const w036 = parse(
      '原本今天要去动物园，中午改主意说去海洋馆，两点出发，叔叔开车带。',
      '刚看外面乌云密布马上要下雨了，海洋馆也不去了，直接都在家待着拼积木吧，不让叔叔跑一趟了，妈妈在家陪。',
    );
    expect(w036.fields.before.value).toContain('动物园');
    expect(w036.fields.after.value).toContain('家');
    expect(w036.fields.companion.value).toBe('妈妈');
    expect(w036.fields.time.value).toBe('');

    const w038 = parse(
      '今天下午三点原定姨妈带去绘本馆，刚刚改成了四点去陶艺馆，还是姨妈。',
      '陶艺馆太远了怕孩子坐车烦躁，最后改在五点，换爸爸带去楼下小花园骑滑板车。',
    );
    expect(w038.fields.companion.value).toBe('爸爸');
    expect(w038.fields.unchanged.value).not.toContain('姨妈');

    const w040 = parse(
      '下午两点本来要去博物馆，刚调成去文化宫看皮影戏，两点半入场，奶奶带。',
      '文化宫空调坏了太闷热，刚决定不去文化宫了，改去三点半的社区早教角，换舅舅带过去。',
    );
    expect(w040.fields.after.value).toContain('社区早教角');
    expect(w040.fields.time.value).toBe('三点半');

    const w044 = parse(
      '下午四点本来爸爸带去植物园，刚改说今天植物园和顺路去超市买水果两件事都取消。',
      '刚看雨停了，超市买水果就算了不去，不过植物园还是照常四点爸爸带他去。',
    );
    expect(w044.fields.after.value).toContain('植物园');
    expect(w044.fields.before.value).not.toContain('超市');
    expect(w044.fields.companion.value).toBe('爸爸');
    expect(w044.fields.time.value).toContain('四点');

    const w046 = parse(
      '下午两点半原本在图书馆看绘本，奶奶陪，刚才改去外公家休息，时间改成三点。',
      '乐乐刚才一直闹着要看绘本，还是撤回不去外公家了，照旧两点半去图书馆，奶奶陪着。',
    );
    expect(w046.fields.after.value).toContain('图书馆');
    expect(w046.fields.unchanged.value).not.toContain('外公家');

    const w047 = parse(
      '下午三点去植物园，爸爸陪着，刚又顺便加了一项五点去理发店剪头发。',
      '刚才乐乐一听剪头发就捂耳朵不乐意，理发店那项先撤掉今天不去了，只去三点钟的植物园，爸爸带。',
    );
    expect(w047.fields.after.value).toContain('植物园');
    expect(w047.fields.time.value).toBe('三点钟');

    const w050 = parse(
      '傍晚五点半原本姑姑带去烘焙坊，刚才改说不去烘焙坊了，直接五点半在家门口公园滑滑梯，妈妈陪。',
      '姑姑刚说已经买好材料非要带他去做饼干，那妈妈陪着去公园这个改动撤回，还是五点半姑姑带去烘焙坊。',
    );
    expect(w050.fields.after.value).toContain('烘焙坊');
    expect(w050.fields.companion.value).toBe('姑姑');

    const w051 = parse(
      '本来今天下午两点半要去儿童乐园，刚改去动物园，妈妈陪着。',
      '刚刚看通知说动物园今天下午临时闭园检修，那动物园改到明天下午三点再去，今天下午的安排全部作废，不另行安排了。',
    );
    expect(w051.fields.after.value).toBe('');
    expect(w051.fields.companion.value).toBe('');
    expect(w051.fields.time.value).toBe('');

    const w053 = parse(
      '本来今天下午三点去社区公园，明天下午两点由爸爸带去儿童博物馆。',
      '刚看预报明天全天大雨，干脆把儿童博物馆提前到今天下午两点去，还是爸爸带；社区公园挪到下周再去。',
    );
    expect(w053.fields.after.value).toContain('儿童博物馆');
    expect(w053.fields.companion.value).toBe('爸爸');
    expect(w053.fields.time.value).toContain('两点');

    const w056 = parse(
      '原本今天下午四点外公带去图书馆，刚刚外公来电话说四点要开老年大学会议去不了，先把今天这趟挪到后天吧。',
      '嗯，既然图书馆改到后天下午再去了，今天下午妈妈没安排别的，就在家里拼图。',
    );
    expect(w056.fields.after.value).toContain('家');
    expect(w056.fields.time.value).toBe('');

    const w057 = parse(
      '本来今天上午九点半去早教中心，明天下午三点去外婆家。',
      '早教中心老师临时请假停课，今天就不用去早教中心了，把明天去外婆家的事调到今天下午三点吧，阿姨带着；早教课顺延到下周一。',
    );
    expect(w057.fields.after.value).toContain('外婆家');
    expect(w057.fields.time.value).toContain('三点');

    const w059 = parse(
      '本来今天下午三点去儿童公园，刚才改说改去口腔诊所涂氟，爸爸陪。',
      '刚口腔诊所说今天号满排不上了，口腔诊所改约到下周六上午十点再去，今天下午就不另外安排了，空出来。',
    );
    expect(w059.fields.after.value).toBe('');
    expect(w059.fields.companion.value).toBe('');
    expect(w059.fields.time.value).toBe('');

    const w060 = parse(
      '今天下午四点原本去社区手工坊，明天上午十点去动物园。',
      '社区手工坊今天停水取消了，我们今天不出去，就在家里休息；明天上午去动物园不变，还是奶奶带着。',
    );
    expect(w060.fields.after.value).toContain('家');
    expect(w060.fields.time.value).toBe('');

    const x002 = parse(
      '早上的感统训练课老师说场地消毒，今天上午改去小区南门的小公园滑滑梯。',
      '照样是奶奶带着去，几点走还是老样子九点半。',
    );
    expect(x002.fields.after.value).toContain('小公园');
    expect(x002.fields.time.value).toBe('九点半');

    const x006 = parse(
      '傍晚五点半本来安排去超市买酸奶，刚才看群里说商场门口修路堵车，改成楼下便利店买完就走。',
      '时间还是一样五点半，陪同的也还是爷爷带着。',
    );
    expect(x006.fields.companion.value).toBe('爷爷');
    expect(x006.fields.time.value).toBe('五点半');

    const x008 = parse(
      '午饭后一点半原本要去牙科诊所涂氟，诊所设备维护推迟了，今天不去诊所，改带他去楼顶小花园浇花。',
      '照旧是妈妈领着，时间没挪，还是下午一点半。',
    );
    expect(x008.fields.after.value).toContain('小花园');
    expect(x008.fields.companion.value).toBe('妈妈');

    const x013 = parse(
      '下午四点本来爸爸领着去公园踢球，爸爸堵在高速上赶不回来，换舅舅带他去。',
      '外面好像要下雨了，球也不踢了，改成去室内电玩城坐小火车，时间依然四点。',
    );
    expect(x013.fields.before.value).not.toContain('爸爸');
    expect(x013.fields.before.value).toContain('公园');
    expect(x013.fields.after.value).toContain('电玩城');
    expect(x013.fields.companion.value).toBe('舅舅');

    const x025 = parse(
      '今天早上九点半的早教班因为教室漏水临时取消了。',
      '今天改去哪儿还没定下来，要不下午去游乐场，要不干脆找外婆玩，看下午天气再拍板。',
    );
    expect(x025.fields.after.value).toBe('');
    expect(x025.fields.time.value).toBe('');

    const x026 = parse(
      '本来下午两点半外婆陪着去书法室，房间太闷了，今天改去巷口茶室坐着看绘本。',
      '还是外婆陪着去，不过两点半肯定赶不上了，具体几点去茶室还得看孩子午睡什么时候醒，醒得早就三点，晚的话可能四点才走。',
    );
    expect(x026.fields.after.value).toContain('茶室');
    expect(x026.fields.companion.value).toBe('外婆');
    expect(x026.fields.time.value).toBe('');

    const x040 = parse(
      '下午三点半本来爸爸带去海洋公园，后来听说门口修路堵死，改去儿童美术馆。',
      '美术馆刚才公众号通知今天有包场活动不对外开放，这下只能再换地儿了，四点半改去室内乐高中心，还是爸爸陪着。',
    );
    expect(x040.fields.after.value).toContain('乐高中心');
    expect(x040.fields.time.value).toBe('四点半');

    const x052 = parse(
      '今天上午九点半原本爸爸带去科技馆，刚发现网上没抢到今天的票。',
      '我们刚改抢了周六上午九点半的科技馆门票，今天就别折腾出门了，爸爸陪着在家里拼乐高。',
    );
    expect(x052.fields.after.value).toContain('家');
    expect(x052.fields.time.value).toBe('');

    const x056 = parse(
      '本来今晚六点半阿姨带着去儿童剧场看木偶戏，刚才剧场发短信说舞台电路故障今晚停演。',
      '客服帮我们顺延到了下周日晚上七点那场，今晚没有别的安排，六点半的出门计划全部撤掉。',
    );
    expect(x056.fields.before.value).not.toContain('阿姨');
    expect(x056.fields.before.value).not.toContain('六点半');
    expect(x056.fields.after.value).toBe('');
    expect(x056.fields.time.value).toBe('');

    const y004 = parse(
      '今早不去动物园了，改去小区西边的小超市买酸奶，外婆带着，九点半出门，推小推车去。',
      '好嘞，九点半外婆推小推车带他去小区西边的小超市买酸奶，动物园今早不去了。',
    );
    expect(y004.fields.before.value).toContain('动物园');
    expect(y004.fields.after.value).toContain('小超市');

    const y005 = parse(
      '下午的美术课今天不上啦，改去外公家吃饭，小姨来接他，五点整，还是在学校东门等。',
      '嗯，五点整在学校东门碰头，小姨接了直接去外公家吃饭，今天的美术课不上。',
    );
    expect(y005.fields.before.value).toContain('美术课');
    expect(y005.fields.after.value).toContain('外公家');

    const y014 = parse(
      '上午十点的理发店不去了，今天改去社区卫生服务站量身高，还按原来说的爸爸带。',
      '等下，爸爸突然要开会，陪伴的人改由外婆带他过去，上午十点在门口集合不变。',
    );
    expect(y014.fields.before.value).toContain('理发店');
    expect(y014.fields.companion.value).toBe('外婆');

    const y015 = parse(
      '今儿音乐课先不去，改去书店看绘本，上午九点半，安抚小熊还带着。',
      '原本定的是姑姑陪着去，刚才说好换成妈妈带了，地方时间都不改。',
    );
    expect(y015.fields.before.value).toContain('音乐课');
    expect(y015.fields.companion.value).toBe('妈妈');

    const y028 = parse(
      '今天原本去市博物馆，刚刚通知闭馆了，肯定去不成了。',
      '小姨提议下午两点去儿童书店，但李老师那边还没回消息，所以去不去书店、谁带都还没定下来。',
    );
    expect(y028.fields.before.value).toContain('市博物馆');
    expect(y028.fields.after.value).toBe('');
    expect(y028.fields.time.value).toBe('');

    const y047 = parse(
      '今天不去口腔诊所了，改去商场游乐区，妈妈陪着，时间改到下午四点半，小背包照旧带着。',
      '等下，口腔诊所预约刚确认能看，所以不去诊所那句撤回，还是去口腔诊所，不过改到下午四点半、妈妈陪、带小背包这几条不变。',
    );
    expect(y047.fields.before.value).toBe('');
    expect(y047.fields.after.value).toContain('口腔诊所');
    expect(y047.fields.after.value).not.toContain('游乐区');

    const y049 = parse(
      '今天不去游泳课了，改去城市书房看书，爸爸带，下午两点。',
      '城市书房今天闭馆检修，两点去书房那条撤回不去了，今天爸爸也不一定有空带，后面去哪儿都没定呢，游泳课反正是取消了。',
    );
    expect(y049.fields.before.value).toContain('游泳课');
    expect(y049.fields.after.value).toBe('');
    expect(y049.fields.time.value).toBe('');

    const z006 = parse('原本奶奶来接，改成阿姨过来接，还是老地方等。');
    expect(z006.fields.companion.value).toBe('阿姨');

    const z012 = parse('原本爸爸陪去科技馆，这趟改成外婆陪去，十点出发不变。');
    expect(z012.fields.companion.value).toBe('外婆');
    expect(z012.fields.unchanged.value).toContain('十点');

    const z013 = parse('原本说叔叔带去动物园，今天叔叔加班，改让姑姑带吧。');
    expect(z013.fields.after.value).toBe('去动物园');
    expect(z013.fields.companion.value).toBe('姑姑');

    const z014 = parse('本来哥哥带去图书馆，改为姑姑一起去，帽子带着不变。');
    expect(z014.fields.companion.value).toBe('姑姑');

    const z016 = parse('原本阿姨送，今天不让阿姨送了，改让姑姑骑车来接，雨伞不变一直带着。');
    expect(z016.fields.companion.value).toBe('姑姑');
    expect(z016.fields.unchanged.value).toContain('雨伞');

    const z017 = parse('本来奶奶陪着去医院，今儿奶奶不舒服，换外公陪着吧。');
    expect(z017.fields.companion.value).toBe('外公');

    const z018 = parse('护工阿姨请假了，今天不去康复站了，在客厅做游戏，妈妈全程陪着。');
    expect(z018.fields.before.value).toBe('康复站');
    expect(z018.fields.companion.value).toBe('妈妈');
    expect(z018.fields.after.value).toBe('在客厅做游戏');

    const z019 = parse('今天不去体育场了改去室内篮球馆，爸爸送过去。');
    expect(z019.fields.before.value).toBe('体育场');
    expect(z019.fields.after.value).toContain('室内篮球馆');

    const aa03 = parse(
      '今天原本让阿姨三点接去小禾苗言语教室，刚调了安排，改由爸爸四点半直接带去体育公园草坪跑一跑。',
      '集合点位还是老地方，老校区西边那个小铁门没变，咱俩碰头仍在学校西边小铁门。',
    );
    expect(aa03.fields.before.value).toBe('去小禾苗言语教室');
    expect(aa03.fields.after.value).toContain('体育公园草坪');
    expect(aa03.fields.time.value).toBe('四点半');
    expect(aa03.fields.companion.value).toBe('爸爸');

    const aa05 = parse(
      '原计划下午五点去阳光游泳馆上水疗课，教练请假了，改由周老师五点一刻带去感统大厅做平衡练习。',
      '换洗衣服里那条印着小恐龙的纯棉浴巾照常准备，所以还是带上小恐龙纯棉浴巾。',
    );
    expect(aa05.fields.companion.value).toBe('周老师');
    expect(aa05.fields.reason.value).toBe('');

    const aa11 = parse(
      '原来说好下午三点妈妈带他去星光儿童医院做评估，我这会临时被叫去开会，换外婆来陪着去吧。',
      '刚刚医院又来电话说评估室搬去了，今天不去星光儿童医院了，改到三点半直接去春芽康复中心。',
    );
    expect(aa11.fields.after.value).toContain('春芽康复中心');
    expect(aa11.fields.time.value).toBe('三点半');
    expect(aa11.fields.companion.value).toBe('外婆');

    const aa26 = parse(
      '上午本来约了陈老师做居家评估，老师车坏半路上了今天过不来。',
      '下午要不要补去康复站看他午睡醒了心情，醒得好就妈妈三点带过去，闹脾气就哪里都不去，一切待定。',
    );
    expect(aa26.fields.before.value).toBe('做居家评估');
    expect(aa26.fields.after.value).toBe('');
    expect(aa26.fields.time.value).toBe('');
    expect(aa26.fields.companion.value).toBe('');

    const aa36 = parse(
      '原计划上午八点半妈妈带去早教中心，中途改成表姐带去海洋公园，又因为太远堵车取消了。',
      '最后定死：九点四十由姑姑牵着去家门口的口袋公园荡秋千，其他方案统统作废。',
    );
    expect(aa36.fields.after.value).toContain('口袋公园');
    expect(aa36.fields.time.value).toBe('九点四十');
    expect(aa36.fields.companion.value).toBe('姑姑');

    const aa46 = parse(
      '今天上午十一点奶奶带去彩虹早教中心上社交课，这个安排照旧。',
      '刚说的固定在东门报亭门口汇合撤回吧，那边修路围起来了，今天不在东门报亭等了。',
    );
    expect(aa46.fields.before.value).toBe('');
    expect(aa46.fields.after.value).toContain('彩虹早教中心');

    const aa52 = parse(
      '今天本来想去新华书店，雨太大不去了，下午两点就外婆陪着留在家里，哪儿也不跑。',
      '至于这周末外公才开车带他去野生动物园玩，周末的安排别跟今天混一块儿。',
    );
    expect(aa52.fields.before.value).toBe('去新华书店');
    expect(aa52.fields.after.value).toContain('家里');
    expect(aa52.fields.time.value).toBe('下午两点');
    expect(aa52.fields.companion.value).toBe('外婆');

    const aa56 = parse(
      '今天四点半不留在托育园了，爸爸提前接他直接回家，随身背的恐龙书包还是那个。',
      '改天星期六上午九点再让表姐带去植物园写生，星期六的事今天不用管。',
    );
    expect(aa56.fields.before.value).toBe('托育园');
    expect(aa56.fields.after.value).toContain('回家');
    expect(aa56.fields.time.value).toBe('四点半');
    expect(aa56.fields.companion.value).toBe('爸爸');

    const aa58 = parse(
      '原本打算今天去新机构试听一节课，结果名额没排上，今天还是照旧去晨光康复室。',
      '出门的时间、接送人和带的东西全都复用平时的老规矩：妈妈九点送去，耳朵上挂好防噪耳机。',
    );
    expect(aa58.fields.after.value).toBe('去晨光康复室');
    expect(aa58.fields.time.value).toBe('九点');
    expect(aa58.fields.companion.value).toBe('妈妈');
    expect(aa58.fields.unchanged.value).toBe('防噪耳机');

    const aa17 = parse(
      '本来打算中午十二点半奶奶带去儿童理发店剪头发，理发师临时请假，改去市民中心广场转转。',
      '奶奶腿脚走远了累，刚才叔叔主动说他十二点半开车接去市民中心广场，奶奶在家歇着。',
    );
    expect(aa17.fields.before.value).toContain('儿童理发店');
    expect(aa17.fields.after.value).toContain('市民中心广场');
    expect(aa17.fields.time.value).toBe('十二点半');
    expect(aa17.fields.companion.value).toBe('叔叔');

    const bb01 = parse('刚改了安排，今天不去测视力了，改成四点整改去街心小花园晒太阳。');
    expect(bb01.fields.after.value).toContain('街心小花园');
    expect(bb01.fields.time.value).toBe('四点整');

    const bb04 = parse(
      '原本定的是小姨下午三点五十带你去动物园看羊驼。',
      '今天动物园不去了，改去科技馆吹空调，小姨不变，时间延后到四点二十。',
    );
    expect(bb04.fields.companion.value).toBe('小姨');
    expect(bb04.fields.time.value).toBe('四点二十');

    const bb12 = parse(
      '上午十点本来约了张老师在康复教室做语言训练，刚临时换成李老师代课。',
      '今天不在康复教室练，改带你在户外连廊做游戏。',
    );
    expect(bb12.fields.companion.value).toBe('李老师');
    expect(bb12.fields.after.value).toContain('户外连廊');

    const bb24 = parse(
      '原定上午九点半周老师带你去感统室做平衡木训练，刚才发现器材坏了一半。',
      '今天感统室是去不成了，到底改去沙池还是改去画室要等园长通知，而且几点开始也还没定，周老师先在班里陪着。',
    );
    expect(bb24.fields.after.value).toBe('');
    expect(bb24.fields.companion.value).toBe('周老师');

    const bb29 = parse('原计划十点林叔叔开车带我们去乡下果园摘橘子，早起发现车胎气不足。');
    expect(bb29.fields.before.value).toBe('去乡下果园摘橘子');

    const bb47 = parse(
      '今晚七点整爷爷陪你在阳台看星星，出门前先喝半杯温牛奶。',
      '喝温牛奶这个固定动作撤掉不算了，今晚还是七点整爷爷陪你在阳台看星星。',
    );
    expect(bb47.fields.unchanged.value).toBe('');
    expect(bb47.fields.companion.value).toBe('爷爷');
    expect(bb47.fields.time.value).toBe('七点整');

    const bb52 = parse(
      '本来今天四点半外婆带你去公园划船，刚看起风了，今天哪儿也不去就待在家里，外婆照样四点半过来陪你。',
      '至于这周末另说，星期六上午十点小姨才带你去游船码头坐船。',
    );
    expect(bb52.fields.after.value).toContain('家里');
    expect(bb52.fields.companion.value).toBe('外婆');

    const bb59 = parse(
      '本来今天下午四点半小姨说好带你去烘焙店看做蛋糕，刚发现店里停电关门。',
      '那今天不折腾了，复用平时周三的安排，改回外婆五点整带你去小区滑梯区玩，兜里装好湿纸巾，小姨今天先不来了。',
    );
    expect(bb59.fields.before.value).toBe('去烘焙店看做蛋糕');
    expect(bb59.fields.after.value).toContain('小区滑梯区');
    expect(bb59.fields.companion.value).toBe('外婆');

    const cc06 = parse(
      '本来打算吃过午饭两点去植物园，这会儿太阳太晒改到四点半出门，爸爸带你坐地铁，出门带着那条格子小手帕。',
    );
    expect(cc06.fields.before.value).toBe('去植物园');
    expect(cc06.fields.time.value).toBe('四点半');
    expect(cc06.fields.companion.value).toBe('爸爸');

    const cc07 = parse('本来叫爷爷去接你然后去生鲜超市，爷爷临时有事，改成奶奶带你去。');
    expect(cc07.fields.after.value).toBe('去生鲜超市');
    expect(cc07.fields.companion.value).toBe('奶奶');

    const cc14 = parse(
      '本来定好妈妈下午三点带你去儿童书店，妈妈突然要开视频会，改由奶奶带你出门。',
      '奶奶说书店空调太冷，不往那边去了，三点带你去街心公园晒太阳。',
    );
    expect(cc14.fields.before.value).toBe('去儿童书店');
    expect(cc14.fields.after.value).toContain('街心公园');
    expect(cc14.fields.companion.value).toBe('奶奶');

    const cc29 = parse(
      '今晚五点半肯定要在小区门口集合散步，时间地点不会再改了。',
      '不过今天谁陪着你走还待定，妈妈还在路上堵着，要是赶不上就让姑姑先下楼带你。',
    );
    expect(cc29.fields.after.value).toContain('小区门口');
    expect(cc29.fields.time.value).toBe('五点半');
    expect(cc29.fields.companion.value).toBe('');

    const cc32 = parse(
      '下午原本约了一点去口腔诊所，刚才医生助理发消息改到两点，隔了十分钟又来电话说三点十五才有空位。',
      '刚刚最后确认好了，就三点十五让你外公带你去口腔诊所，前面的点儿全都作废。',
    );
    expect(cc32.fields.after.value).toContain('口腔诊所');
    expect(cc32.fields.time.value).toBe('三点十五');
    expect(cc32.fields.companion.value).toBe('外公');

    const cc39 = parse(
      '原先定好爷爷送你去音乐教室，半路换成表姐送，后来表姐没赶上公交车又让姨妈顶上。',
      '姨妈说音乐教室今天停水不开门，最终改带你去社区绿道散步，六点钟准时走。',
    );
    expect(cc39.fields.companion.value).toBe('姨妈');
    expect(cc39.fields.after.value).toContain('社区绿道');
    expect(cc39.fields.time.value).toBe('六点钟');

    const cc43 = parse(
      '今天两点半妈妈带你去儿童医院复查，本来交代过要带着那个黄色文件夹。',
      '黄色文件夹不用带了，这条带东西的要求直接撤回，人和时间地点都不变。',
    );
    expect(cc43.fields.unchanged.value).toBe('');

    const cc49 = parse(
      '今天四点半外公带你去语言康复站，原本约好在地铁口凉亭那儿碰头。',
      '地铁口凉亭那个集合点撤掉不算数了，时间、地方和人都不变。',
    );
    expect(cc49.fields.before.value).toBe('');
    expect(cc49.fields.unchanged.value).toBe('');
    expect(cc49.fields.after.value).toContain('语言康复站');

    const cc60 = parse(
      '今天本来想叫表姐带你去甜品屋，表姐临时赶不回来，今天直接照平常习惯走，五点一刻奶奶在家陪你呆着。',
    );
    expect(cc60.fields.after.value).toBe('在家');
    expect(cc60.fields.companion.value).toBe('奶奶');
    expect(cc60.fields.time.value).toBe('五点一刻');

    const d09 = parse(
      '今天放学换成王阿姨接你去画室，五点走。',
      '接人又换了两回，先说李叔叔，最后敲定周阿姨。',
    );
    expect(d09.fields.companion.value).toBe('周阿姨');
    expect(d09.fields.after.value).toContain('画室');

    const j045 = parse(
      '今天下午不去合唱团了，改去社区驿站拿快递，表姐陪着一块儿去。',
      '表姐不用陪着去了，她已经提前出门了，去社区驿站拿快递这件事照常。',
    );
    expect(j045.fields.companion.value).toBe('');

    const l035 = parse(
      '今天不去国画班了，先定下去姑姑家吃饭，三点半大姨去接。',
      '大姨刚才改口说顺路不了，姑姑家也不去了，最后定下来五点整爸爸接去饺子馆吃晚饭。',
    );
    expect(l035.fields.companion.value).toBe('爸爸');
    expect(l035.fields.after.value).toContain('饺子馆');
    expect(l035.fields.time.value).toBe('五点整');

    const cc01 = parse(
      '今天本来定好两点半去儿童康复中心，刚刚老师发微信改到三点一刻了，蓝色降噪耳机你先装着。',
      '接送还是妈妈去，刚才说的那个耳机不用拿出来，照样原封不动带着。',
    );
    expect(cc01.fields.after.value).toContain('儿童康复中心');
    expect(cc01.fields.before.value).toBe('');
    expect(cc01.fields.time.value).toBe('三点一刻');

    const cc02 = parse(
      '下午本来是爸爸接你去社区图书馆，爸爸临时加班去不了，换成外婆去接，碰头点定在学校东门传达室。',
      '待会儿就在传达室门口等外婆，集合的位置跟平时一模一样不用挪。',
    );
    expect(cc02.fields.after.value).toContain('社区图书馆');
    expect(cc02.fields.unchanged.value).toBe('学校东门传达室');

    const cc09 = parse(
      '今天本来定了一点半去语言训练中心，老师调到三点整上课，外公送你去，咱们在社区东门花坛碰头。',
      '集合见面的位置就固定在那个花坛边，会合的地点一直不变。',
    );
    expect(cc09.fields.after.value).toContain('语言训练中心');
    expect(cc09.fields.unchanged.value).toBe('社区东门花坛');

    const cc34 = parse(
      '原先定的是去儿童乐园，中间改口想去植物园看花。',
      '刚才又跟爷爷最后拍板了，哪里都不跑了，今天下午就安安静静在家待着。',
    );
    expect(cc34.fields.after.value).toContain('家');

    const cc46 = parse(
      '今天林老师带你去音乐治疗室，本来约好的是两点一刻进教室，另外要带好绿色节拍器。',
      '林老师刚才发通知把两点一刻这个时间点撤掉了，说今天何时进去另等通知，只保留音乐治疗室、林老师和绿色节拍器。',
    );
    expect(cc46.fields.after.value).toContain('音乐治疗室');
    expect(cc46.fields.companion.value).toBe('林老师');
    expect(cc46.fields.unchanged.value).toBe('绿色节拍器');

    const cc56 = parse(
      '原本今天打算去美术班，刚通知老师生病停课，今天改由妈妈带去街心花坛喂鸽子，两点出发。',
      '另外明天的安排另算，明天下午三点半让姐姐陪你去游泳池补课。',
    );
    expect(cc56.fields.before.value).toBe('去美术班');
    expect(cc56.fields.after.value).toContain('街心花坛');

    const cc59 = parse(
      '今天早上本来约了周阿姨八点半去医院复诊，刚改到今天上午十点妈妈陪你去，还是去儿童眼科。',
      '后天下午两点伯伯才带你去儿童书城挑画册，后天的计划跟今天分开算。',
    );
    expect(cc59.fields.companion.value).toBe('妈妈');

    const g043 = parse('原本妈妈送去外婆家，今天先改一下，只保留去外婆家和爸爸送');
    expect(g043.fields.unchanged.value).toBe('');
    expect(g043.fields.companion.value).toBe('爸爸');
    expect(g043.fields.after.value).toBe('去外婆家');

    const dd39 = parse(
      '钢琴课今天不去琴行了，先改去文化宫排练厅；排练厅被借走了，换去小区活动室，练声打卡照常。',
      '活动室在装修，最后定去大堂书吧，练声打卡照常。',
    );
    expect(dd39.fields.after.value).toContain('大堂书吧');

    const dd32 = parse(
      '平时四点接，今天先改到四点半去接；刚才老师说拖堂，再推迟到五点整。',
      '算了，堵车怕赶不上，最后定在五点二十吧。',
    );
    expect(dd32.fields.time.value).toBe('五点二十');

    const dd36 = parse('今天不去早教中心了，先改去游乐城堡玩。', '外头风大算了，还是老老实实待在家吧。');
    expect(dd36.fields.after.value).toContain('家');

    const dd53 = parse(
      '今天外头起风了先待在家，睡前绘本照旧读。',
      '明晚再去银泰城聚餐，六点十五叔叔开车来接。',
    );
    expect(dd53.fields.after.value).toContain('家');

    const dd49 = parse(
      '本来舞蹈课停了打算改去滑冰场，五点二十舅舅去接。',
      '滑冰场今天清场不开放，去滑冰场先作废，五点二十舅舅先接上再说。',
    );
    expect(dd49.fields.after.value).toBe('');
    expect(dd49.fields.time.value).toBe('五点二十');
    expect(dd49.fields.companion.value).toBe('舅舅');

    const dd37 = parse(
      '原本五点妈妈接，今天先改四点半由舅舅去接；舅舅开会延误，改成五点十五让姑姑过去。',
      '姑姑说路远赶不到，最终定在六点整由哥哥去接。',
    );
    expect(dd37.fields.time.value).toBe('六点整');
    expect(dd37.fields.companion.value).toBe('哥哥');

    const dd20 = parse('不去体育公园跑步了，改去邻居家借绘本。', '今天让爷爷骑电动车带过去。');
    expect(dd20.fields.companion.value).toBe('爷爷');

    const dd21 = parse('今天不去游泳馆了，改去哪儿还没定。', '反正由爸爸先去学校接上。');
    expect(dd21.fields.after.value).toBe('');
    expect(dd21.fields.companion.value).toBe('爸爸');

    const dd28 = parse('今天不去公园放风筝了，改去哪里还没商量好，反正妈妈去接。', '书包照常整理。');
    expect(dd28.fields.unchanged.value).toBe('书包照常整理');

    const dd50 = parse(
      '今天不去科学实验室了，改去大悦城书店，四点十五让姨妈陪着，作业照常带过去写。',
      '姨妈临时有急事去不了了，姨妈先撤回，其他几项不变。',
    );
    expect(dd50.fields.unchanged.value).toContain('作业');

    const dd57 = parse(
      '以后每周五固定模板是五点半去游泳馆由爸爸接。',
      '不过今天先按例外改去牙科门诊，四点零五姑姑带过去。',
    );
    expect(dd57.fields.after.value).toContain('牙科门诊');

    const dd01 = parse('今天不去美术班了，改去自然博物馆。', '跟之前一样坐地铁过去。');
    expect(dd01.fields.unchanged.value).toContain('坐地铁');

    const dd05 = parse('牙科复查改到四点半开始。', '回去后的练琴任务保持原样，别偷懒。');
    expect(dd05.fields.unchanged.value).toContain('练琴任务');

    const ee29 = parse(
      '今天下午的围棋课停掉，改去科技体验中心参观，外公陪着去。',
      '原本预约3点50分那场没抢到票作废了，具体改哪一场时间待定。',
    );
    expect(ee29.fields.before.value).not.toContain('3点50分');
    expect(ee29.fields.after.value).toContain('科技体验中心');

    const ee34 = parse(
      '今天不去美术班了，改去儿童影院看动画片，4点15分开场。',
      '又调整了，不看动画片了改去海洋馆，时间也推到4点50分。',
    );
    expect(ee34.fields.after.value).toContain('海洋馆');
    expect(ee34.fields.time.value).toBe('4点50分');

    const ee46 = parse(
      '今天不去小区广场了，改去文化宫学围棋，妈妈去接，带好棋盘这一项照旧。',
      '把带好棋盘那条撤回，教室里有公用的不用自己带，还是妈妈接去文化宫。',
    );
    expect(ee46.fields.unchanged.value).toBe('');

    const ee09 = parse(
      '原本约好的口才课改到5点40分去语言中心上。',
      '坐地铁3号线过去这一点没改，书包里装水彩笔和作业本也照旧。',
    );
    expect(ee09.fields.after.value).toContain('语言中心');
    expect(ee09.fields.time.value).toBe('5点40分');
    expect(ee09.fields.unchanged.value).toContain('坐地铁3号线');

    const ee10 = parse(
      '今天接完娃不去菜市场了，直接带去社区医院打预防针。',
      '接种证和医保卡随身带着不变，还是老规矩先排队挂号再量体温。',
    );
    expect(ee10.fields.after.value).toContain('社区医院');
    expect(ee10.fields.unchanged.value).toContain('接种证和医保卡随身带着');

    const ee17 = parse(
      '今晚不去奶奶家过夜了，直接回自己家睡。',
      '接人的换回妈妈，7点20分到楼下，睡前讲故事不变。',
    );
    expect(ee17.fields.after.value).toContain('家');
    expect(ee17.fields.companion.value).toBe('妈妈');

    const ee19 = parse(
      '今天放学后不去姑姑家吃饭，改去万达广场三楼吃饺子。',
      '5点50分到那儿，今天改由外公带队过去。',
    );
    expect(ee19.fields.time.value).toBe('5点50分');

    const ee22 = parse(
      '下午不去踢足球了，改去社区眼科查视力，大概4点30分到。',
      '谁去接孩子还没商量好，爸爸和爷爷都还没空回消息。',
    );
    expect(ee22.fields.time.value).toBe('4点30分');

    const ee32 = parse(
      '今晚不去外婆家吃饭了，改在5点20分去西街口饺子馆吃饭。',
      '时间再调一下，5点20分来不及，最终定在5点55分碰头。',
    );
    expect(ee32.fields.after.value).toContain('西街口饺子馆');
    expect(ee32.fields.time.value).toBe('5点55分');

    const ee39 = parse(
      '今天放学不去少年宫了，先约了去社区医院做雾化，4点05分到。',
      '后来改在3点50分去妇幼保健院做雾化，直接坐公交去。',
    );
    expect(ee39.fields.after.value).toContain('妇幼保健院');

    const ee21 = parse(
      '今天放学不去托管了，改去外婆家写作业。',
      '至于几点去接回来现在还没定，得等我下班看情况。',
    );
    expect(ee21.fields.after.value).toContain('外婆家');

    const ee28 = parse(
      '今天不去阿姨家吃晚饭了，改去学校旁边的书城看书，5点10分进去。',
      '等会儿谁去书城接她回家，眼下还没定下来。',
    );
    expect(ee28.fields.after.value).toContain('书城');

    const ee04 = parse(
      '今天托管班后不直接回家，先去眼科医院测视力。',
      '碰头地点跟往常一样，仍旧在西门花坛边等，别的一律照旧。',
    );
    expect(ee04.fields.unchanged.value).toContain('西门花坛边等');

    const ee44 = parse(
      '今天不去画画班了，改去科技馆，由舅舅带过去，带好水壶。',
      '刚才提的科技馆先撤回，今天闭馆去不了，具体改去哪还没定，还是舅舅接，水壶照旧带着。',
    );
    expect(ee44.fields.unchanged.value).toContain('带好水壶');

    const ee50 = parse(
      '傍晚不去滑冰场了，改回自己家练口琴，6点15分开始，睡前喝牛奶照旧。',
      '把6点15分那个时间点撤回，先做完作业再吹，具体几点不确定，回家和睡前喝牛奶不变。',
    );
    expect(ee50.fields.after.value).toContain('家');

    const ee55 = parse(
      '今天放学后不去姑姑家了，改去新华书店挑练习册，4点20分集合。',
      '明早8点让爷爷送去参加演讲比赛，今天由外婆陪着逛书店就行。',
    );
    expect(ee55.fields.after.value).toContain('新华书店');

    const w039 = parse(
      '本来上午九点去超市，刚改成九点半去菜市场买菜，外公陪他。',
      '菜市场里面太吵乐乐戴不住耳机，最终改在十点半由外公领着去街心公园逛一圈。',
    );
    expect(w039.fields.after.value).toContain('街心公园');
    expect(w039.fields.time.value).toBe('十点半');
    expect(w039.fields.companion.value).toBe('外公');

    const u049 = parse(
      '下午两点本来是爸爸带去体育馆踢球，刚才改去区文化馆看画展，同时想换成姑姑陪。',
      '姑姑临时有个牙科预约去不了，换成姑姑陪这条撤回，还是爸爸带；地方照旧去区文化馆，两点走。',
    );
    expect(u049.fields.unchanged.value).toBe('');

    const ff36 = parse(
      '下午的乐器课停了，先说好去文化宫看展览。',
      '刚刚群里又改了，不去文化宫了，改去体育中心打羽毛球。',
    );
    expect(ff36.fields.before.value).not.toContain('文化宫');
    expect(ff36.fields.after.value).toContain('体育中心');

    const ff50 = parse(
      '今天晚上不练跆拳道了，改去新华书店挑书，妈妈4点55接，书包里照旧背水杯。',
      '撤回背水杯这条补充，不用带了，妈妈4点55接去新华书店保留。',
    );
    expect(ff50.fields.unchanged.value).toBe('');

    const ff02 = parse('本来今天傍晚去外婆家吃饭，现在改回家吃。', '晚饭菜式照旧不变，还是炖排骨配青菜。');
    expect(ff02.fields.after.value).toContain('回家');

    const ff03 = parse(
      '周三的轮滑课场地临时换到南门体育馆，4点40开始。',
      '随身物品和以前一样，继续背蓝色双肩包。',
    );
    expect(ff03.fields.unchanged.value).toContain('背蓝色双肩包');

    const ff05 = parse(
      '下午写完作业不去游乐场了，改去姑姑家院子玩。',
      '睡前安排一切照常，照样先洗漱再听故事音频。',
    );
    expect(ff05.fields.unchanged.value).toContain('先洗漱再听故事音频');

    const ff08 = parse(
      '本来约了去植物园写生，今天改去市民公园草坪。',
      '回家路线和原先相同，照常走过街天桥回来。',
    );
    expect(ff08.fields.after.value).toContain('市民公园草坪');

    const ff13 = parse(
      '今晚不出去吃火锅了，今天改回家吃晚饭，爸爸5点40到学校接。',
      '饭后日常照旧不变，还是拼乐高积木。',
    );
    expect(ff13.fields.after.value).toContain('回家');

    const ff19 = parse(
      '今天不去爷爷家吃晚饭了，改去街角理发店剪头发。',
      '时间改到6点05，妈妈下班后直接带过去。',
    );
    expect(ff19.fields.companion.value).toBe('妈妈');

    const ff38 = parse(
      '本来周五要去补习，今天改由阿姨带着去植物园。',
      '刚刚又调整过，阿姨换成了伯伯，植物园也改去海洋馆。',
    );
    expect(ff38.fields.companion.value).toBe('伯伯');

    const ff32 = parse(
      '今天围棋班取消，妈妈刚说4点20去接去森林公园。',
      '刚又改口了，时间往后推到5点05，地点不变还是森林公园。',
    );
    expect(ff32.fields.after.value).toContain('森林公园');

    const gg52 = parse(
      '今天不去游泳馆了，直接去社区文化站看绘本，奶奶四点半来接。',
      '以后每周五固定安排去跆拳道社团，让叔叔五点接，跟今天这趟无关。',
    );
    expect(gg52.fields.companion.value).toBe('奶奶');
    expect(gg52.fields.time.value).toBe('四点半');

    const gg58 = parse(
      '今天不去泥塑班了，直接在家做手工，东门花坛旁等这规矩不变。',
      '以后每个周六模板就按去郊野公园野餐走，让爷爷十点出发，今天不用管那套模板。',
    );
    expect(gg58.fields.time.value).toBe('');

    const gg43 = parse(
      '今天不去象棋社了，打算改去新华书店挑辅导书，妈妈五点半去学校接。',
      '书店刚发消息说今天盘点关门，去新华书店这趟先撤回取消，去哪儿再看，妈妈五点半不变。',
    );
    expect(gg43.fields.after.value).toBe('');

    const gg44 = parse(
      '今天不去轮滑场了，改去社区游泳馆，护目镜照常放书包带着，4点45分过去。',
      '刚教练说馆里可以借装备，护目镜不用带了把这事撤掉，社区游泳馆和4点45分都照旧。',
    );
    expect(gg44.fields.unchanged.value).toBe('');

    const gg01 = parse(
      '今天放学不去击剑馆了，直接改去新华书店，还是老样子在东门传达室旁等着。',
      '接的人换了，让姨夫5点20分过去，别忘了东门传达室旁汇合这事没变。',
    );
    expect(gg01.fields.companion.value).toBe('姨夫');

    const gg02 = parse(
      '今天不跟同学去游乐场了，改回家写作业，交通上照旧搭302路公交。',
      '4点45分从校门口走，乘车方式不变，仍然坐那趟302路公交回去。',
    );
    expect(gg02.fields.time.value).toBe('4点45分');

    const gg03 = parse(
      '原本放学要去围棋社，今天停课一次，直接去奶奶家，晚饭老规矩吃番茄鸡蛋面。',
      '让大伯五点一刻顺道接上，餐食不用另外准备，还是吃番茄鸡蛋面。',
    );
    expect(gg03.fields.companion.value).toBe('大伯');

    const gg07 = parse(
      '原定去绘画室，今天调到科技活动中心，接孩子的碰头点还定在西门银杏树下。',
      '姑父5点零5分准时到，接人位置维持不变，依然在西门银杏树下等。',
    );
    expect(gg07.fields.after.value).toContain('科技活动中心');
    expect(gg07.fields.companion.value).toBe('姑父');

    const gg09 = parse(
      '本来要去体育馆，今天换到社区球场练球，随身那把折叠雨伞依然带着。',
      '表叔五点整带他过去，随身物照旧备着，折叠雨伞还得装包里。',
    );
    expect(gg09.fields.companion.value).toBe('表叔');

    const gg11 = parse(
      '今天不去小饭桌了，放学改去文化宫看展览。',
      '顺便把接人也调一下，改让姐姐4点35分去带他。',
    );
    expect(gg11.fields.after.value).toContain('文化宫');

    const gg12 = parse(
      '今天不留在学校晚托了，直接去表姐家玩，晚上喝小米粥这事不变。',
      '接送的人也换一下，让表姐夫顺路过去接，还是喝小米粥。',
    );
    expect(gg12.fields.companion.value).toBe('表姐夫');

    const gg14 = parse(
      '今天不去乒乓球馆了，改去外婆家吃饭，坐18路电车这点不变。',
      '让舅舅5点40分直接到南门接，还是一起坐18路电车过去。',
    );
    expect(gg14.fields.after.value).toContain('外婆家');

    const gg15 = parse(
      '今天放学地点不用变，只是时间往后延到6点15分。',
      '接的人也调成哥哥去，记得让他6点15分准时到。',
    );
    expect(gg15.fields.companion.value).toBe('哥哥');

    const gg17 = parse(
      '原本约了去跆拳道馆，今天停练，改回家待着，4点50分就到校门口。',
      '换成婶婶去校门口接他回家。',
    );
    expect(gg17.fields.time.value).toBe('4点50分');

    const gg18 = parse(
      '今天接孩子的时间提前到三点四十，改成伯伯去。',
      '书包里那盒彩色铅笔照常带着，别漏在教室了。',
    );
    expect(gg18.fields.companion.value).toBe('伯伯');

    const gg19 = parse(
      '今天不去溜冰场了，放学直接到市民图书馆看书，门口保安亭旁等这规矩不变。',
      '接送换成妈妈下班顺路去接，地点是市民图书馆，照样保安亭旁汇合。',
    );
    expect(gg19.fields.companion.value).toBe('妈妈');

    const gg33 = parse(
      '今天不回托管班了，放学改去儿童乐园，先安排舅舅去接。',
      '舅舅临时有急事走不开，换姑姑去接他，5点整在乐园门口见。',
    );
    expect(gg33.fields.after.value).toContain('儿童乐园');

    const gg42 = parse(
      '今天取消去网球课，直接去外婆家吃晚饭，约在4点20分过去。',
      '刚才老师说放学不定点，把4点20分这个时间撤掉，几点到先不管，外婆家照旧。',
    );
    expect(gg42.fields.after.value).toContain('外婆家');

    const gg50 = parse(
      '今天不去陶艺馆了，直接去图书馆还书，时间写的是5点35分，姨妈陪着去。',
      '刚才姨妈说她忙完就走不看表了，把5点35分这时间先撤回，具体几点不固定，其余不变。',
    );
    expect(gg50.fields.companion.value).toBe('姨妈');
  });
});
