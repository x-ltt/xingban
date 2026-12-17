export interface KnowledgeUpdate {
  id: string;
  title: string;
  summary: string;
  category: '政策与福利' | '新闻通知' | '研究进展';
  publisher: string;
  date: string;
  url: string;
  region?: string;
}

export const KNOWLEDGE_UPDATES: KnowledgeUpdate[] = [
  {
    id: 'hunan-autism-services-2026',
    title: '湖南调研孤独症儿童关爱服务',
    summary:
      '调研走访学校、医院与康复机构，关注家庭支持和康复救助。原文还介绍了湖南孤独症儿童康复救助年龄扩展至 12 岁的进展。',
    category: '新闻通知',
    publisher: '中国残联网 · 湖南省残联',
    date: '2026-11-18',
    url: 'https://www.cdpf.org.cn/xwzx/dfdt1/60468a576ab24b19b83a51ff98646670.htm',
    region: '湖南',
  },
  {
    id: 'speech-device-school-day-2026',
    title: '用语音沟通设备聊聊在学校做了什么',
    summary:
      '一项课堂研究观察了两名孤独症儿童，分别为 5 岁和 10 岁。他们用点选图标即可发声的设备回答当天活动的问题，练习后对指定问题的回答更准确。结果来自两名儿童和特定课堂任务。',
    category: '研究进展',
    publisher: 'Education and Treatment of Children',
    date: '2026-10-27',
    url: 'https://link.springer.com/article/10.1007/s43494-026-00198-z',
  },
  {
    id: 'nhc-child-autism-guideline-2026',
    title: '国家卫生健康委发布孤独症儿童干预康复指南（2026 年版）',
    summary:
      '指南涵盖个体化计划、家庭参与、随访与社会融合，也列出了不同年龄和能力水平的支持要点。可在通知页下载指南全文。',
    category: '新闻通知',
    publisher: '国家卫生健康委 · 辽宁省卫生健康委转载',
    date: '2026-09-22',
    url: 'https://wsjk.ln.gov.cn/wsjk/zfxxgk/zc/gjjwj/2026101214493564009/index.shtml',
    region: '全国',
  },
  {
    id: 'jinan-medical-insurance-child-rehabilitation-2026',
    title: '济南居民医保的儿童康复项目怎么报销？',
    summary:
      '济南市医保局梳理了儿童康复费用的居民医保政策。符合诊断和参保条件的孤独症儿童，在定点康复机构发生的符合条件的费用可按居民门诊慢特病报销。',
    category: '政策与福利',
    publisher: '济南市医疗保障局',
    date: '2026-08-03',
    url: 'https://ybj.jinan.gov.cn/col/col119535/art/2026/art_46c9e0502d1b44cda2ea9c3922192a30.html',
    region: '山东济南',
  },
  {
    id: 'jinan-autism-education-center-2026',
    title: '济南成立孤独症教育指导中心',
    summary:
      '济南市教育局介绍了指导中心的职责。发布活动同期推出《济南市孤独症教育指导手册》，面向教师和家长梳理教育支持思路。',
    category: '新闻通知',
    publisher: '济南市教育局',
    date: '2026-04-01',
    url: 'https://jnedu.jinan.gov.cn/col/col23687/art/2026/art_f216ee11fe5c41da8798981518143687.html',
    region: '山东济南',
  },
  {
    id: 'jinan-child-rehabilitation-assistance',
    title: '济南残疾儿童康复救助怎么申请？',
    summary:
      '济南市的制度文件列出了符合条件的 0—17 岁孤独症儿童申请康复救助的材料和受理渠道。具体办理可向户籍地或居住证发放地的区县残联查询。',
    category: '政策与福利',
    publisher: '济南市人民政府',
    date: '2018-11-16',
    url: 'https://www.jinan.gov.cn/col2612/art/2018/art_2612_2689519.html',
    region: '山东济南',
  },
  {
    id: 'tongren-dejiang-family-support-2026',
    title: '铜仁「春泥计划」在德江启动',
    summary:
      '铜仁市孤独症儿童家庭支持项目于 11 月 4 日在德江县启动。贵州省残联介绍，项目包括儿童康复服务、家长培训和家庭心理支持。',
    category: '新闻通知',
    publisher: '中国残联网 · 贵州省残联',
    date: '2026-11-12',
    url: 'https://www.cdpf.org.cn/xwzx/dfdt1/4672cf1b76fb45bd8227ac96ac9edb15.htm',
    region: '贵州铜仁德江县',
  },
  {
    id: 'guangzhou-autism-resource-handbook-2026',
    title: '广州发布孤独症家庭资源手册',
    summary:
      '2026 版手册汇总了广州的诊断与康复资源、融合教育、家庭支持和社会保障信息。原文提供电子版入口，便于按需要查找本市资源。',
    category: '新闻通知',
    publisher: '广州市卫生健康委员会',
    date: '2026-04-08',
    url: 'https://wjw.gz.gov.cn/xxgk/shgysyjs/content/mpost_10813011.html',
    region: '广东广州',
  },
  {
    id: 'hangzhou-child-rehabilitation-tianyi-2025',
    title: '杭州「添翼计划」服务哪些家庭？',
    summary:
      '行动方案列出了困境儿童、流动儿童及有迫切康复需求的儿童等服务对象，孤独症儿童适用相应条件。可查看当地实施机构公布的服务计划和招募信息。',
    category: '政策与福利',
    publisher: '杭州市民政局 · 杭州市残联',
    date: '2025-05-09',
    url: 'https://zfgb.hangzhou.gov.cn/11/105220253/t119220253054/519193.shtml',
    region: '浙江杭州',
  },
  {
    id: 'shanghai-child-rehabilitation-residence-permit',
    title: '持上海居住证的孩子如何申请康复救助？',
    summary:
      '持上海居住证且未满 18 岁的孤独症儿童，可按细则核对诊断证明、监护人居住证年限及异地救助记录。集中受理为每年 4 月和 10 月，可去街镇社区事务受理中心或线上申请。',
    category: '政策与福利',
    publisher: '上海市残联等六部门',
    date: '2025-05-07',
    url: 'https://www.shdpf.org.cn/clwz/clwz/zcfg/ylkf/2025/05/07/2c9934e3965c630c0196a9b68d354954.html',
    region: '上海',
  },
  {
    id: 'beijing-child-rehabilitation-application',
    title: '北京儿童基本康复服务从哪里申请？',
    summary:
      '办法适用于符合证件或诊断评估要求、具有北京户籍的 0—15 岁儿童。家长可通过北京市残疾儿童康复服务系统提交申请，由户籍地区残联审批。',
    category: '政策与福利',
    publisher: '北京市残联等五部门',
    date: '2022-03-08',
    url: 'https://www.beijing.gov.cn/zhengce/zhengcefagui/202203/t20220308_2624302.html',
    region: '北京',
  },
];
