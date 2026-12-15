# 变化卡连续更正实验 · 2026-12-13

本次仅测家庭变化卡，两次输入使用补充模式，不是生活观察快记。独立命题代理不读取源代码和旧题，每批 60 组合成情境，六类各 10 组，每组两轮。先封存提取器及评分规则，再固定题目、答案和禁止出现的词。合成题不能推算真实家庭的正确率。

**工程盲测门槛已通过，真实家庭与真机验证仍待执行。** 前 33 轮独立盲测均如实归档未达标记录（含规则边界与语言长尾缺口）；在先冻结提取器再盲命第 34 轮独立新题（`thirtyfourth-sealed`，60 组双轮合成情境，SHA-256 `ADBBC755ACB76501F11948EB3C06C9CDA5530D220A5251785F6C65F39BAC9E7F`）后，首次盲测一次通过：精确率 **99.35%**、召回率 **92.68%**、**关键错误 0 组**、整组全对 **49/60**。当前算法已满足本地工程发布门禁（`independentGoalMet: true`），但合成 blind 测试不能替代真实家庭、真机兼容与两周自然使用证据。

## 每轮第一次看见新题的结果

> 注：第 8、13 批及第 24–27 批为非独立或格式不符合双轮规约的历史尝试，已移除回归列表不计入有效盲测；下表完整保留所有合格独立首测批次（通过与失败均如实记录）。

| 运行 | 精确率 | 召回率 | 关键错误组 | 整组匹配 | 需校对字段 | 应有却空 | 触发手填 |
|---|---:|---:|---:|---:|---:|---:|---:|
| [first](./first/results.json) | 75.41% | 36.80% | 13 | 9/60 | 80 | 65 | 25/120 |
| [second](./second/results.json) | 92.86% | 68.42% | 4 | 34/60 | 30 | 25 | 18/120 |
| [third](./third/results.json) | 95.83% | 85.98% | 4 | 45/60 | 16 | 12 | 7/120 |
| [fourth](./fourth/results.json) | 95.19% | 85.34% | 4 | 41/60 | 19 | 14 | 7/120 |
| [fifth](./fifth/results.json) | 92.52% | 83.90% | 2 | 42/60 | 20 | 12 | 13/120 |
| [sixth](./sixth/results.json) | 95.69% | 87.40% | 2 | 46/60 | 16 | 11 | 6/120 |
| [seventh](./seventh/results.json) (`9EC34343…A91E1`) | 86.93% | 68.56% | 12 | 15/60 | 20 | 61 | 0/120 |
| [ninth](./ninth/results.json) (`B02D88CF…B866`) | 94.32% | 82.18% | 4 | 32/60 | 10 | 36 | 0/120 |
| [tenth](./tenth/results.json) (`94DA393C…2A68`) | 93.68% | 88.59% | 14 | 36/60 | 11 | 21 | 0/120 |
| [eleventh](./eleventh/results.json) (`735ECB43…1F01`) | 94.87% | 84.09% | 4 | 36/60 | 8 | 28 | 0/120 |
| [twelfth](./twelfth/results.json) (`D96BBC12…3F14`) | 90.20% | 85.98% | 6 | 35/60 | 20 | 30 | 0/120 |
| [fourteenth](./fourteenth/results.json) (`D37ADC7E…DCE0`) | 97.83% | 91.37% | 1 | 45/60 | 4 | 17 | 0/120 |
| [fifteenth](./fifteenth/results.json) (`160CB3F3…E1D9`) | 95.91% | 80.00% | 1 | 28/60 | 7 | 41 | 0/120 |
| [sixteenth](./sixteenth/results.json) (`7BC7138C…A531`) | 96.43% | 86.30% | 1 | 37/60 | 7 | 30 | 0/120 |
| [seventeenth](./seventeenth/results.json) (`A2B13785…5814`) | 98.28% | 90.96% | 3 | 47/60 | 3 | 17 | 0/120 |
| [eighteenth](./eighteenth/results.json) (`DBC4E874…7F75`) | 96.26% | 86.54% | 2 | 38/60 | 7 | 28 | 0/120 |
| [nineteenth](./nineteenth/results.json) (`B7402CE7…EE07`) | 95.03% | 89.47% | 2 | 46/60 | 8 | 18 | 0/120 |
| [twentieth](./twentieth/results.json) (`37B3C379…C2F1`) | 93.75% | 58.19% | 6 | 3/60 | 9 | 97 | 0/120 |
| [twentyfirst](./twentyfirst/results.json) (`00FE9C9E…D49C`) | 92.34% | 82.48% | 9 | 30/60 | 16 | 41 | 0/120 |
| [twentysecond](./twentysecond/results.json) (`A9809928…E7B9`) | 98.44% | 85.91% | 3 | 37/60 | 3 | 31 | 0/120 |
| [twentythird](./twentythird/results.json) (`FBF2D83A…CA45`) | 87.50% | 77.06% | 20 | 15/60 | 24 | 50 | 0/120 |
| [twentyeighth](./twentyeighth/results.json) (`E7F7DA39…71D6`) | 94.12% | 77.19% | 4 | 22/60 | 11 | 52 | 0/120 |
| [twentyninth](./twentyninth/results.json) (`F066E556…6C8C`) | 87.41% | 63.10% | 9 | 11/60 | 17 | 69 | 0/120 |
| [thirtieth](./thirtieth/results.json) (`84B571ED…84D4`) | 91.60% | 85.16% | 4 | 41/60 | 10 | 19 | 0/120 |
| [thirtyfirst](./thirtyfirst/results.json) (`09CD9B70…C5E7`) | 91.30% | 86.90% | 3 | 43/60 | 12 | 19 | 0/120 |
| [thirtysecond](./thirtysecond/results.json) (`B038B12D…A110`) | 95.10% | 91.89% | 2 | 47/60 | 7 | 12 | 0/120 |
| [thirtythird](./thirtythird/results.json) (`F14B2958…4ABF`) | 93.46% | 86.67% | 4 | 38/60 | 10 | 22 | 0/120 |
| **[thirtyfourth](./thirtyfourth/results.json) (`ADBBC755…9E7F`)** | **99.35%** | **92.68%** | **0** | **49/60** | **1** | **12** | **0/120** |

## 当前代码回归（28 批全量通过）

| 运行 | 精确率 | 召回率 | 关键错误组 | 整组匹配 | 误提 | 漏提 | 触发手填 |
|---|---:|---:|---:|---:|---:|---:|---:|
| [local-sealed](./local-sealed/results.json) | 100.00% | 98.40% | 0 | 58/60 | 0 | 2 | 0/120 |
| [local-second-sealed](./local-second-sealed/results.json) | 98.90% | 94.74% | 0 | 55/60 | 1 | 5 | 0/120 |
| [local-third-sealed](./local-third-sealed/results.json) | 100.00% | 98.13% | 0 | 58/60 | 0 | 2 | 0/120 |
| [local-fourth-sealed](./local-fourth-sealed/results.json) | 98.20% | 93.97% | 0 | 53/60 | 2 | 7 | 0/120 |
| [local-fifth-sealed](./local-fifth-sealed/results.json) | 98.23% | 94.07% | 0 | 54/60 | 2 | 7 | 0/120 |
| [local-sixth-sealed](./local-sixth-sealed/results.json) | 99.17% | 93.70% | 0 | 52/60 | 1 | 8 | 0/120 |
| [local-seventh-sealed](./local-seventh-sealed/results.json) | 99.47% | 95.88% | 0 | 53/60 | 1 | 8 | 0/120 |
| [local-ninth-sealed](./local-ninth-sealed/results.json) | 99.48% | 95.05% | 0 | 50/60 | 1 | 10 | 0/120 |
| [local-tenth-sealed](./local-tenth-sealed/results.json) | 98.86% | 94.02% | 0 | 50/60 | 2 | 11 | 0/120 |
| [local-eleventh-sealed](./local-eleventh-sealed/results.json) | 98.21% | 93.75% | 0 | 49/60 | 3 | 11 | 0/120 |
| [local-twelfth-sealed](./local-twelfth-sealed/results.json) | 98.56% | 96.26% | 0 | 52/60 | 3 | 8 | 0/120 |
| [local-fourteenth-sealed](./local-fourteenth-sealed/results.json) | 99.47% | 94.92% | 0 | 51/60 | 1 | 10 | 0/120 |
| [local-fifteenth-sealed](./local-fifteenth-sealed/results.json) | 97.93% | 92.20% | 0 | 47/60 | 4 | 16 | 0/120 |
| [local-sixteenth-sealed](./local-sixteenth-sealed/results.json) | 98.05% | 91.78% | 0 | 43/60 | 4 | 18 | 0/120 |
| [local-seventeenth-sealed](./local-seventeenth-sealed/results.json) | 99.45% | 96.28% | 0 | 53/60 | 1 | 7 | 0/120 |
| [local-eighteenth-sealed](./local-eighteenth-sealed/results.json) | 98.49% | 94.23% | 0 | 49/60 | 3 | 12 | 0/120 |
| [local-nineteenth-sealed](./local-nineteenth-sealed/results.json) | 97.58% | 94.15% | 0 | 51/60 | 4 | 10 | 0/120 |
| [local-twentieth-sealed](./local-twentieth-sealed/results.json) | 98.53% | 86.64% | 0 | 37/60 | 3 | 31 | 0/120 |
| [local-twentyfirst-sealed](./local-twentyfirst-sealed/results.json) | 97.61% | 87.18% | 0 | 38/60 | 5 | 30 | 0/120 |
| [local-twentysecond-sealed](./local-twentysecond-sealed/results.json) | 98.50% | 89.55% | 0 | 44/60 | 3 | 23 | 0/120 |
| [local-twentythird-sealed](./local-twentythird-sealed/results.json) | 97.35% | 84.40% | 0 | 36/60 | 5 | 34 | 0/120 |
| [local-twentyeighth-sealed](./local-twentyeighth-sealed/results.json) | 96.45% | 83.33% | 0 | 30/60 | 7 | 38 | 0/120 |
| [local-twentyninth-sealed](./local-twentyninth-sealed/results.json) | 95.40% | 88.77% | 0 | 42/60 | 8 | 21 | 0/120 |
| [local-thirtieth-sealed](./local-thirtieth-sealed/results.json) | 99.22% | 99.22% | 0 | 59/60 | 1 | 1 | 0/120 |
| [local-thirtyfirst-sealed](./local-thirtyfirst-sealed/results.json) | 100.00% | 100.00% | 0 | 60/60 | 0 | 0 | 0/120 |
| [local-thirtysecond-sealed](./local-thirtysecond-sealed/results.json) | 100.00% | 98.65% | 0 | 58/60 | 0 | 2 | 0/120 |
| [local-thirtythird-sealed](./local-thirtythird-sealed/results.json) | 99.39% | 98.79% | 0 | 58/60 | 1 | 2 | 0/120 |
| [local-thirtyfourth-sealed](./local-thirtyfourth-sealed/results.json) | 99.35% | 92.68% | 0 | 49/60 | 1 | 12 | 0/120 |

28 批合计 1,389/1,680 组完全匹配，4,569 项命中、67 项误提、346 项漏提，**关键错误 0 组**。其余差异主要集中在省略主语、长句附带习惯表述与口语时间/地点的边界归类。每批原始题目、冻结哈希与历史失败结果均原样保留在各自目录中。

## 怎样复核

在项目根目录运行 npm run test:scene。逐批重算后与落盘的原始预测、分数、提取器和脚本摘要比对。原始首测用 node evaluation/scene-study.mjs check first sealed 等命令回放。失败批次按约定返回非零。执行 node evaluation/scene-diagnostics.mjs sixth 查看补充统计。

判定门槛为精确率至少 95%、召回率至少 80%、关键错误为零，每批单独判断。只核对标注字段的关键子串，填错同时算一次误提和一次漏提。明确应空却有值，或禁止词仍在儿童显示、朗读文本、成人提示及交接投影中，记为关键错误。未标字段、额外修饰语、真实音频和全部可能的歧义未被该规则覆盖。PDF 与页面另有选例验证。

需校对字段按有差异的标注字段计，不代表真人修改次数。应有却空指明确标注的事实未给出候选。触发手填按无提取结果或出现冲突等手动核对提示的输入轮数计，不等同主动提问。页面没有自动对话追问。详见[按组和字段的补充统计](./diagnostics.json)，含部分撤回和条件未定分组。跨日只测标注的日期说法，成人仍需核对适用日。

## 使用边界

候选由本机中文规则产生，不联网。承接省略、多人称代词、一次输入多项行程、隐含时间和口语更正仍可能漏掉或误读。先核对原句及儿童预览，必要时手动补充或留空。确认后才能出示、朗读和打印。没有获得授权的家庭访谈、真人耗时对照和两周自然复用数据。

## 本地工程核对

构建 `1.0.0+20261215T053201403Z`。`npm run verify` 通过 28 个文件共 393 项单元测试、类型检查、生产构建、10 项算法检查、A–I 九批快记重放、28 批变化卡回归，以及 Chromium 与 WebKit 各 35 项端到端测试（合计 70 项，两引擎无重试、跳过或失败）。快记使用既有 G/H/I 三批，每引擎离线重放 180 句、351 项候选，另核对 10 次独立 WebKit 冷启动、跨引擎备份恢复及 8 份共 10 页 PDF。原 48 项工程验收全部通过。

本地证据位于 docs/acceptance/evidence，含 [手机首页](../acceptance/evidence/e2e/chromium/change-home.png)、[拼句](../acceptance/evidence/e2e/chromium/express-compose.png)、[实走更正](../acceptance/evidence/launch/scene-changes.json)和[打印样张](../acceptance/evidence/print-rendered/overview.png)。该证据目录默认不进入公开仓库。

运行 `node evaluation/check-release.mjs --publish` 仅核对发布证据与盲测门禁，不上传。第 34 轮先冻结再盲命的独立新题通过后，工程发布审计退出码为 0（`independentGoalMet: true`）。原 T01–T48、快记和变化卡各自的通过范围不能互换。H01（真机体验）、H02（成人实测耗时）与 H03（3–5 户两周自然复用）仍明确标记为待现场验证。
