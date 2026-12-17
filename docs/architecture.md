# 代码地图

入口在 [main.ts](../src/main.ts) 和 [router.ts](../src/router.ts)。先确定问题发生在家庭、儿童活动还是合成演示中，再沿数据流查找。

| 路径                                                          | 职责                                   |
| ------------------------------------------------------------- | -------------------------------------- |
| [src/family](../src/family)                                   | 家庭界面、授权、生活记录和儿童模式     |
| [src/family/language](../src/family/language)                 | 中文分句、语境、修正和字段证据         |
| [src/family/play](../src/family/play)                         | 游戏会话、预演、作品及家庭原声         |
| [src/components/town](../src/components/town)                 | 可复用的活动组件和交互                 |
| [src/views](../src/views)、[src/stores](../src/stores)        | 原有页面、课程和演示状态               |
| [server](../server)                                           | 本机演示对话和讨论服务                 |
| [build](../build)、[public](../public)                        | 构建期离线清单、服务工作线程和公开素材 |
| [tests](../tests)、[e2e](../e2e)、[evaluation](../evaluation) | 单元测试、浏览器回归、算法评测         |

## 三条常改的路径

**家长说明变化。** [FamilyApp.vue](../src/family/FamilyApp.vue) 调度页面与授权。[cards.ts](../src/family/cards.ts) 保留制卡和投影接口。[changes.ts](../src/family/language/changes.ts) 依次匹配语境、否定、撤销与目的地等规则，保留原句供成人确认。修改顺序会改变结果，需复验旧信息是否误用。

**儿童暂停游戏。** [ChildPresent.vue](../src/family/ChildPresent.vue) 持有表达状态和全屏根节点，[FamilyIsland.vue](../src/family/FamilyIsland.vue) 选择当前游戏。画纸高度见 [gameLandscape.css](../src/family/gameLandscape.css)，底栏和安全区见 [world.css](../src/family/world.css)。[横屏测试](../e2e/landscape.spec.ts) 用实际命中位置检查首屏、继续和尺寸变化后的操作空间。

**家庭确认写入。** [vault.ts](../src/family/vault.ts) 管理解锁和保存，[data.ts](../src/family/data.ts) 处理版本和关联资料。[useRemoval.ts](../src/family/useRemoval.ts) 准备删除范围和提示，等待确认后才执行。离线公开素材与家庭资料分开，禁止将家庭数据加入公共资源清单。

## 历史评测与当前实现

[回放脚本](../evaluation/verify-refactor.mjs) 在临时目录用 [ac63ec8 快照](../evaluation/history/ac63ec8) 重放旧实验，再验证当前构建的摘要和逐条预测。旧源码副本仅供实验，不进入网页。9 批快记和 28 批情境对照用于回归，新增盲测须独立留出。原始结果和历史限制见[使用手册](guide.md)。

## 修改入口

| 要改什么             | 从哪里开始                         | 不能破坏的行为                                       |
| -------------------- | ---------------------------------- | ---------------------------------------------------- |
| 家庭和演示模式切换   | src/router.ts、src/family/modes.ts | 旧链接先走模式守卫                                   |
| 成人确认与待写内容   | src/family/useFamilyWrites.ts      | 取消时清除口令，迟到的解锁结果不得继续待写操作       |
| 临时会话             | src/family/useFamilySession.ts     | 草稿按创建时限到期，儿童内容按闲置时长或卡片日期清理 |
| 儿童等待             | src/family/useWaiting.ts           | 未知时长不计时，按截止时间计算剩余秒数               |
| 家庭页面与解锁条件   | src/family/navigation.ts           | 明确每一页的访问条件，锁定时仍可表达和进入隐私设置   |
| 演示导航、活动和锚点 | src/routing/                       | 导航可达，浏览器后退优先恢复滚动位置                 |
| 演示数据读写         | src/stores/demoStorage.ts          | 损坏副本可恢复，写入失败可重试                       |
| 演示业务操作         | src/stores/demo.ts                 | 与家庭资料分开保存                                   |
| 中文事实抽取         | src/family/language/               | 保持纯函数，不依赖界面状态                           |

运行 npm test 会检查源码依赖方向、导航目标及历史文件摘要。摘要以 LF 计算，发布回放还会检查当前提取器构建和预测结果。改动快记表单时，旧实验使用归档表单，当前界面走浏览器测试。
