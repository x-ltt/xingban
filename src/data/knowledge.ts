export interface KnowledgeArticle {
  id: string;
  title: string;
  summary: string;
  category: string;
  art: string;
  artAlt?: string;
  takeaway?: string;
  minutes: number;
  sections: { title: string; paragraphs: string[] }[];
  sources: { title: string; url: string }[];
  action: { label: string; to: string };
  prompt: string;
}

export const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: 'change-of-plan',
    title: '体育课临时换地方，怎么提前说？',
    summary: '把「变了什么、什么照旧、下一步去哪」说清楚，也给孩子留一个可以求助的办法。',
    category: '生活过渡',
    art: '/knowledge/scene-sport.webp',
    artAlt: '下雨时，老师带着背运动包的孩子走向室内体育馆。',
    takeaway: '把变化说具体，再告诉孩子可以去哪里、可以找谁。',
    minutes: 3,
    sections: [
      {
        title: '先说孩子马上用得上的信息',
        paragraphs: [
          '如果学校说下雨要换场地，可以等地点确认后尽早告诉孩子：「今天还上体育课，地点从操场换到体育馆。下课后还是回教室。」有体育馆的照片、熟悉的路线图，或孩子看得懂的简笔画，也可以指给孩子看。',
          '英国 NHS 建议尽早告知日程变化，尽可能保留熟悉的安排。莱斯特郡 NHS 的资料也建议按孩子熟悉的方式，选用照片、文字或图示来呈现信息。',
        ],
      },
      {
        title: '给孩子留一句可以用的话',
        paragraphs: [
          '可以一起选一条在学校用得上的求助语，比如「体育馆怎么走？」或「我想和老师一起过去」。孩子可以自己说，也可以指着卡片请老师看。',
          '如果暂时不知道新地点，可以说「老师确认后会告诉我们，到时候一起看」。大人和老师提前说好由谁带路，孩子也有个熟悉的人可以找。',
        ],
      },
    ],
    sources: [
      {
        title: '英国 NHS｜怎样支持孤独症儿童',
        url: 'https://www.nhs.uk/conditions/autism/supporting-a-child/',
      },
      {
        title: '莱斯特郡 NHS 信托｜理解视觉支持',
        url: 'https://www.leicspart.nhs.uk/autism-space/health-and-lifestyle/understanding-visual-support-for-autistic-people/',
      },
    ],
    action: { label: '体验《体育课换地方了》', to: '/child-space/story/sport' },
    prompt: '生活里哪种临时变化最难提前说？孩子更喜欢看照片、听一句话，还是先走一遍路线？',
  },
  {
    id: 'offer-a-choice',
    title: '给孩子选的时候，先把选项摆出来',
    summary: '出门穿哪双鞋、先带哪本书，可以给两个都可行的选项，再留点时间等孩子发出信号。',
    category: '沟通表达',
    art: '/knowledge/scene-choice.webp',
    artAlt: '出门前，孩子在并排摆放的蓝色和橙色水杯之间做选择。',
    takeaway: '孩子用哪种方式选都可以。选好了，就让选择真的发生。',
    minutes: 2,
    sections: [
      {
        title: '从出门前一个真实的小选择开始',
        paragraphs: [
          '比如这两双鞋都适合今天，就把鞋放在孩子面前，问「穿蓝色这双，还是白色这双？」孩子也可以指照片、伸手拿鞋，或用自己惯用的说法来选。',
          '英国 Alder Hey 儿童医院言语与语言治疗团队建议同时展示并说出两个选项，再等孩子回应。目光、伸手、声音和动作都可能传达意愿。意思不清楚时，可以简单确认一次：「你指的是蓝色这双吗？」',
        ],
      },
      {
        title: '选完，让选择在生活里发生',
        paragraphs: [
          '如果孩子选了蓝色，就递给他蓝色那双。如果两个都不想选，可以请孩子指给你看想穿哪双，或约好等一会儿再决定。赶时间时可以先和孩子商量今天能选哪一件事。',
          '一天挑一个顺手的选择就可以。留意孩子用哪种方式表达时最自在，下次接着用这个方式。',
        ],
      },
    ],
    sources: [
      {
        title: 'Alder Hey 儿童医院言语与语言治疗团队｜在日常中创造沟通机会',
        url: 'https://www.alderhey.nhs.uk/conditions/patient-information-leaflets/developing-early-communication-skills-and-creating-opportunities/',
      },
      {
        title: '贝德福德郡与卢顿 NHS 言语与语言治疗服务｜沟通的基础',
        url: 'https://bedslutonchildrenshealth.nhs.uk/services/bedfordshire-and-luton-childrens-speech-and-language-therapy-service/foundations-for-communication/',
      },
    ],
    action: { label: '打开《出门前的小准备》', to: '/courses/C02-A01' },
    prompt: '你家孩子平时会怎么表示「我选这个」或「我都不想要」？哪个时刻最方便让孩子自己选？',
  },
  {
    id: 'ask-for-a-break',
    title: '孩子想休息，怎么让他有办法说？',
    summary: '选一句话、一个手势或一张暂停卡，再约好大人看到信号后怎么回应。',
    category: '感官与休息',
    art: '/knowledge/scene-break.webp',
    artAlt: '孩子在安静的阅读角向大人出示暂停卡。',
    takeaway: '商量好怎么表示想暂停，也商量好大人收到信号后怎么接应。',
    minutes: 3,
    sections: [
      {
        title: '和孩子选一个顺手的信号',
        paragraphs: [
          '可以在平静的时候一起试试「我想休息一下」、挥手示意，或出示写着「暂停一下」的小卡片。挑孩子愿意用的方式，再让常陪伴他的家长和老师知道这个信号。',
          '莱斯特郡 NHS 的学校支持资料建议，可以让孩子以卡片请求暂时离开活动，并约定可使用的安静空间。位置和陪伴方式可以结合孩子的喜好及学校环境商量。',
        ],
      },
      {
        title: '收到信号，先让休息发生',
        paragraphs: [
          '家里可以先关小声音，或一起到孩子熟悉的地方坐一会儿。在学校可以请老师按约好的方式接应。孩子已经捂耳朵、退到一旁，或明显想离开时，大人也能主动提供休息。',
          '等孩子舒服一些，再问「还想待一会儿，还是准备回去？」回头可以记一句什么帮助最顺手，例如「关小声音后，孩子愿意继续留在房间里」。',
        ],
      },
    ],
    sources: [
      {
        title: '莱斯特郡 NHS 信托｜学校里的感官支持与休息卡',
        url: 'https://www.leicspart.nhs.uk/autism-space/education/sensory-processing-issues-in-school/',
      },
      {
        title: '英国 NHS｜怎样支持孤独症儿童',
        url: 'https://www.nhs.uk/conditions/autism/supporting-a-child/',
      },
    ],
    action: { label: '打开《我可以说暂停》', to: '/courses/C04-A01' },
    prompt: '孩子想休息时，你通常会看见什么信号？家里或学校有什么办法接得住这个信号？',
  },
  {
    id: 'shopping-when-it-is-noisy',
    title: '超市太吵，购物计划可以怎么改？',
    summary: '人声、广播和推车声可能叠在一起。出门前先选个合适的时段，到了也可以随时改计划。',
    category: '感官与休息',
    art: '/knowledge/scene-shopping.webp',
    artAlt: '孩子和家长在超市里，孩子指向靠窗的安静角落',
    takeaway: '把休息和提前离开也写进计划，孩子有办法说停，大人也知道怎么接。',
    minutes: 3,
    sections: [
      {
        title: '出门前，把购物任务缩小',
        paragraphs: [
          '例如今天只买苹果和牛奶，先看两张实物照片，再一起选人少的时间去。东伦敦 NHS 儿童作业治疗服务的购物资料提醒，广播、推车声和灯光都可能影响孩子的体验。家长可以和孩子一起想一想，店铺大小、人流、停留时间，哪一项最值得先调整。',
        ],
      },
      {
        title: '到了现场，留一个能用的退路',
        paragraphs: [
          '可以提前指给孩子看出口，商量用什么方式表示「我想出去一下」。孩子可以说、指一指，或拉一下大人的手。听见需要休息，就陪孩子去约好的人少处。买了一件就回家，也可以是今天合适的安排。',
          '回家后，如果孩子愿意聊，可以问「广播一响，你想我们下次怎么做？」回顾时把环境和大人的做法一起记下来。比如「换到上午、走靠墙的通道」比只记「孩子完成了购物」更能帮下次安排。',
        ],
      },
    ],
    sources: [
      {
        title: '东伦敦 NHS 信托儿童作业治疗服务｜购物时如何适配感官需求',
        url: 'https://www.elft.nhs.uk/sites/default/files/2023-08/Everyday%20Situations_Shopping.pdf',
      },
      {
        title: '莱斯特郡 NHS 信托｜更友好的公共空间',
        url: 'https://www.leicspart.nhs.uk/autism-space/getting-out-and-about/autism-friendly-public-spaces/',
      },
    ],
    action: { label: '一起看《走廊有点吵》', to: '/child-space/story/quiet' },
    prompt: '你家孩子在哪里更容易觉得吵？换时间、换路线或先休息，哪一个更好用？',
  },
  {
    id: 'two-steps-after-school',
    title: '放学进家门，先把接下来的两件事摆出来',
    summary: '把「现在做什么、接下来做什么」画在两张小卡上，从孩子愿意参与的安排开始。',
    category: '生活过渡',
    art: '/knowledge/scene-after-school.webp',
    artAlt: '放学回家的孩子把水杯放到玄关，书包挂在旁边。',
    takeaway: '安排只写眼下用得上的两步。顺序变了，就一边换卡一边说。',
    minutes: 3,
    sections: [
      {
        title: '两格就够了',
        paragraphs: [
          '比如左边是放下书包，右边是坐一会儿。可以拍自己家书包挂钩和椅子的照片，也可以用便笺写下两个短词。英国 Whittington NHS 的家长资料介绍了「现在／接下来」两格板，可以指着图片说短句，等当前活动结束，再把下一张移到前面。',
        ],
      },
      {
        title: '顺序由当天的需要决定',
        paragraphs: [
          '如果孩子回来就想休息，也可以把休息摆在前面。等孩子准备好了，再一起看书包要放在哪里。孩子独立完成的部分可以留给他，卡住时再指图或示范一步。',
          '试两三次之后，看看是照片帮助更大，还是熟悉的短句已经够用。孩子愿意自己移卡，可以让他接手。',
        ],
      },
    ],
    sources: [
      {
        title: 'Whittington NHS｜让孩子了解现在与接下来要做什么',
        url: 'https://www.whittington.nhs.uk/default.asp?c=44966',
      },
      {
        title: '莱斯特郡 NHS 信托｜理解视觉支持',
        url: 'https://www.leicspart.nhs.uk/autism-space/health-and-lifestyle/understanding-visual-support-for-autistic-people/',
      },
    ],
    action: { label: '看看《出门前的小准备》里的视觉清单', to: '/courses/C02-A01' },
    prompt: '回家之后，你家最想把哪两步摆清楚？孩子喜欢照片、文字还是实物？',
  },
  {
    id: 'ask-my-teacher-for-help',
    title: '在教室卡住时，孩子可以怎样请老师帮忙？',
    summary: '和孩子约一个轻松的求助方式，再把大人的回应也约好。',
    category: '沟通表达',
    art: '/knowledge/scene-teacher.webp',
    artAlt: '孩子在课桌前举起求助卡，老师指给他看作业本上的内容',
    takeaway: '孩子把信号给出来之后，老师知道什么时候走近、怎么帮，这个办法才用得上。',
    minutes: 3,
    sections: [
      {
        title: '挑一个常见的小难题',
        paragraphs: [
          '例如看不懂作业的第一步。家长可以和孩子试一句「请指一下我先做哪题」，也可以约定把「需要帮忙」小卡摆在桌面角上。北柴郡及默西 NHS 儿童言语与语言治疗资料提到，教室可以用求助卡或桌面信号让老师看见求助。',
        ],
      },
      {
        title: '和老师把回应约具体',
        paragraphs: [
          '可以约好，老师看到卡片时走近一点，指给孩子看从哪一题开始。再和孩子确认，老师轻声说还是只用手指会让他更舒服。当天老师没看见时，也可以商量熟悉的备用方式，比如把作业本和求助卡一起拿给老师。',
          '在家试一遍就可以，家长做老师，孩子用自己选的方式发出信号。正式用过之后，可以问「老师那样来帮你，感觉怎么样？」再和老师一起决定保留或调整。',
        ],
      },
    ],
    sources: [
      {
        title: '北柴郡及默西 NHS｜儿童言语与语言治疗团队的教室沟通资料',
        url: 'https://northcheshireandmersey.nhs.uk/media/hr4jtkjl/communication-friendly-environment-for-schools.pdf',
      },
      {
        title: '莱斯特郡 NHS 信托｜和孩子及学校一起商量支持',
        url: 'https://www.leicspart.nhs.uk/autism-space/education/communicating-with-your-child-and-your-childs-school/',
      },
    ],
    action: { label: '试试星伴小城的情境求助卡', to: '/child-space/builder/sport' },
    prompt: '孩子在熟悉的大人面前最常用哪种求助方式？学校里可以怎样接上？',
  },
  {
    id: 'first-library-visit',
    title: '第一次去图书馆，出门前可以一起看什么？',
    summary: '先看入口、儿童区和离开的路线。第一次可以只进去看看，也可以找一本感兴趣的书。',
    category: '生活过渡',
    art: '/knowledge/scene-library.webp',
    artAlt: '孩子拿着路线图，和家长一起看图书馆儿童区的书架',
    takeaway: '先知道会发生什么，也知道自己可以怎么玩、可以什么时候走。',
    minutes: 3,
    sections: [
      {
        title: '做一个能看懂的图书馆预告',
        paragraphs: [
          '可以找一张图书馆入口照片，再画两幅小图，分别表示儿童区的书架和离开时走的出口。配上短句，比如「从这扇门进去。我们可以先去找恐龙书。想出去时给我看看这张离开卡」。Whittington NHS 的家庭资料介绍过用孩子能理解的图片和短句准备陌生场景，选材时也可以把孩子的兴趣放进去。',
        ],
      },
      {
        title: '把第一次的目标交给孩子一起选',
        paragraphs: [
          '可以先商量「进去看看就出来」或「找一本书看几页」，到了再决定。哪些信息还没确认，就直接说「借书台在哪儿，我们可以到门口问」。如果需要安静处，可以提前向场馆查询人少时段和休息位置。',
          '回来后一起选一张下次还想留着的图。孩子说入口照片最有用，下次可以先保留这一张。',
        ],
      },
    ],
    sources: [
      {
        title: 'Whittington NHS｜帮助孩子了解新情境会发生什么',
        url: 'https://www.whittington.nhs.uk/default.asp?c=44968&print=1',
      },
      {
        title: '莱斯特郡 NHS 信托｜公共场所的视觉指引与休息空间',
        url: 'https://www.leicspart.nhs.uk/autism-space/getting-out-and-about/autism-friendly-public-spaces/',
      },
    ],
    action: { label: '用星伴小城的出门清单想一想带什么', to: '/child-space/bag' },
    prompt: '去陌生地方之前，你家孩子最想知道的是什么？一起看照片、听听安排，或先去踩点，哪个更合适？',
  },
  {
    id: 'join-a-playground-game',
    title: '课间想和同学一起玩，第一步可以有多小？',
    summary: '先问孩子想不想加入，再和老师、同伴商量一件马上能一起做的小事。',
    category: '一起玩',
    art: '/town/join.webp',
    takeaway: '孩子愿意加入时，给他一个清楚的小角色，也请同伴给他一点回应的时间。',
    minutes: 3,
    sections: [
      {
        title: '问一问孩子想怎么玩',
        paragraphs: [
          '放学聊天时可以指着操场照片问：「下次想看他们传球，还是想传一下？」可以指一指、说一句，或过会儿再答。喜欢站在旁边看，也是孩子自己的选择。',
          '孩子想一起玩时，可以请老师在课间安排一小段熟悉的活动。比如三个人在场边传球，孩子先把球传给认识的同学。同伴可以把球举一下问「你想接吗？」然后等一等。',
        ],
      },
      {
        title: '让同伴也知道怎么接话',
        paragraphs: [
          '萨尔福德 NHS 儿童言语与语言治疗团队提到，球、积木或一张大家一起画的大纸，都可以给孩子提供共同参与的机会。成人可以在旁边帮大家理解玩法，等孩子们接上了再退一点。',
          '纽卡斯尔医院 NHS 的资料提醒，互动中的理解是双向的。成人可以帮同伴辨认孩子表示想加入或想退出的信号，也给孩子留出离开后再回来的空间。',
        ],
      },
    ],
    sources: [
      {
        title: '萨尔福德 NHS 儿童言语与语言治疗团队｜和其他孩子一起玩',
        url: 'https://www.speakupsalford.nhs.uk/media/Staff%20and%20professionals/SRFT-%20Playing%20with%20other%20children.pdf',
      },
      {
        title: '纽卡斯尔医院 NHS｜理解与支持孤独症儿童的社交互动',
        url: 'https://www.newcastle-hospitals.nhs.uk/resources/understanding-and-supporting-the-social-interaction-of-autistic-children-and-young-people/',
      },
    ],
    action: { label: '打开星伴小城的同伴情境', to: '/child-space/story/join' },
    prompt: '孩子想加入时，哪种小游戏最容易一起开始？大人和同伴可以分别做哪一小步？',
  },
  {
    id: 'find-a-comfortable-lunch-spot',
    title: '学校午餐吃得不舒服，可以先改哪一步？',
    summary: '先和孩子找出最费力的地方，再跟老师试一个贴近学校实际的调整。',
    category: '感官与休息',
    art: '/town/school.webp',
    takeaway: '先弄清孩子在排队、找座位、打开餐盒或用餐时哪里费力，再只试一项调整。',
    minutes: 3,
    sections: [
      {
        title: '把午餐拆成几个看得见的场景',
        paragraphs: [
          '孩子说「不想去食堂」时，可以一起在纸上画排队、找座位、打开餐盒、吃饭四个小格，问哪一步最费力。可能是排队时别人挨得太近，也可能是打开餐盒时不知道能请谁帮忙。孩子也可以圈出一个位置，或改用自己惯用的方式表达。',
          '英国诺福克 NHS 的家庭资料建议留意用餐场地的声音、人群和同桌安排。可以问孩子，在靠边的座位吃、和熟悉的同学坐一起，或在另一个较安静的地方吃，哪种更愿意试。',
        ],
      },
      {
        title: '先和学校试一个可行的安排',
        paragraphs: [
          '例如和老师商量试几天桌边座位，并让孩子知道餐盒打不开可以找哪位老师。英国诺森布里亚 NHS 的建议也包括预先看菜单、熟悉食堂流程，以及在有适当照看的情况下商量较安静的用餐空间。',
          '回家可以简单问一句：「那个位置怎么样？」下次根据孩子的体验决定保留座位、改排队方式，或请老师帮着看另一处困难。',
        ],
      },
    ],
    sources: [
      {
        title: '诺福克 NHS 儿童健康服务｜用餐时的支持',
        url: 'https://www.justonenorfolk.nhs.uk/nd-digital-library/everyday-needs/mealtimes/',
      },
      {
        title: '诺森布里亚 NHS 感官处理服务｜学校午餐和环境调整',
        url: 'https://sensoryot.northumbria.nhs.uk/resources/',
      },
    ],
    action: { label: '看看《走廊有点吵》里的学校情境', to: '/child-space/story/quiet' },
    prompt: '学校午餐里，哪一步最值得先和孩子聊聊？老师方便一起试哪项调整？',
  },
  {
    id: 'say-no-to-a-hug',
    title: '见到亲友时，孩子可以怎样说「我不想抱」？',
    summary: '和孩子选一个舒服的打招呼方式，提前让亲友知道怎样问、怎样回应。',
    category: '沟通表达',
    art: '/knowledge/scene-choice.webp',
    takeaway: '侧身、摆手、出示文字卡和说「不想抱」，都值得得到大人的回应。',
    minutes: 3,
    sections: [
      {
        title: '把可以选的做法先讲清楚',
        paragraphs: [
          '亲友来之前，可以问孩子：「想挥挥手、说声你好，还是先在旁边待一会儿？」也可以写一张「我想挥手」的小卡，孩子想用时再拿。等到真的见面了，让孩子按当时的感受再决定。',
          '美国沟通需求联合委员会的《沟通权利声明》强调，人有权拒绝动作、活动或接触，也有权让表达得到回应。诺福克 NHS 的沟通资料建议，大人留心孩子通过指、点头、发声或口语传递的意思。',
        ],
      },
      {
        title: '由熟悉的大人帮孩子把话接住',
        paragraphs: [
          '有人伸手想抱，孩子往后退时，照顾者可以先请对方停一下，再对孩子说：「你想离远一点吗？可以挥手，也可以先待在这里。」如果孩子用常用的沟通板，就把它放在拿得到的地方。',
          '提前和亲友约好，想拥抱可以先问孩子，等到有清楚的回应再靠近。孩子摇头或退开时，可以笑着挥挥手说「好，很高兴见到你」。',
        ],
      },
    ],
    sources: [
      {
        title: '美国沟通需求联合委员会（NJC）｜《沟通权利声明》第三版',
        url: 'https://www.asha.org/NJC/Communication-Bill-of-Rights/',
      },
      {
        title: '诺福克 NHS 儿童健康服务｜辅助与替代沟通方式',
        url: 'https://www.justonenorfolk.nhs.uk/speech-and-language/augmentative-and-alternative-communication-aac/',
      },
    ],
    action: { label: '看《一起搭个小车站》怎样留出拒绝和结束的选择', to: '/courses/C01-A01' },
    prompt: '亲友见面时，孩子喜欢怎样打招呼？你准备怎样把他的选择提前告诉家人？',
  },
  {
    id: 'wind-down-before-bed',
    title: '从玩到睡，和孩子约一个看得懂的收尾',
    summary: '和孩子挑两三件熟悉的睡前小事，用短句、照片或清单让接下来发生的事更清楚。',
    category: '生活过渡',
    art: '/knowledge/scene-after-school.webp',
    takeaway: '睡前安排可以很短，先从孩子已经熟悉、做起来舒服的两三步试起。',
    minutes: 3,
    sections: [
      {
        title: '一起选哪几步最顺手',
        paragraphs: [
          '比如「把玩具停进车库 → 刷牙 → 选一本书翻几页」。孩子自己选最后的安静活动，想看画册或者听家长讲一段熟悉的故事都可以。需要提示时，在便笺上写三个短词，也可以贴孩子认得的实物照片。',
          '英国布莱克浦教学医院 NHS 的学龄儿童睡眠指导提到，部分孩子能从睡前的图片或清单中获得提示。贝德福德郡与卢顿 NHS 的资料也建议把孩子对刷牙、光线或触感的真实体验考虑进去。',
        ],
      },
      {
        title: '留一处可以商量的调整',
        paragraphs: [
          '如果孩子最难的是停下正在建的积木，可以一起把作品放在固定位置，留到明天接着做。刷牙或洗脸时若明显觉得不适，也可以问清是哪一步费力，再调整顺序、光线或环境里的声音。',
          '试过几次后，问问孩子想留下哪张图、哪一步想换一换。如果短句就能让孩子知道接下来做什么，也可以用短句来收尾。',
        ],
      },
    ],
    sources: [
      {
        title: '布莱克浦教学医院 NHS｜学龄儿童睡眠指导',
        url: 'https://www.blackpoolteachinghospitals.nhs.uk/patients/patient-leaflets/PL1669',
      },
      {
        title: '贝德福德郡与卢顿 NHS｜神经多样性儿童和青少年的睡眠支持',
        url: 'https://bedslutonchildrenshealth.nhs.uk/neurodiversity-support/a-whole-person-approach/sleep-for-neurodivergent-children-and-young-people/',
      },
    ],
    action: { label: '参考《出门前的小准备》里的步骤清单', to: '/courses/C02-A01' },
    prompt: '你家孩子最愿意用哪件熟悉的小事来结束一天？睡前哪一步可以一起重新商量？',
  },
];
