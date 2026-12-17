# 一起维护童屿同行

开始前先读[代码地图](docs/architecture.md)。涉及儿童表达或家庭资料的改动，请在合并请求里写清楚谁能看到什么、什么时候落盘、退出后保留什么。

## 准备环境

使用根目录 .nvmrc 指定的 Node 主版本。在仓库根目录执行以下命令。

```sh
npm ci
npx playwright install --only-shell chromium
npx playwright install webkit
npm run verify
```

Linux 上缺少系统依赖时可使用 `npx playwright install --with-deps chromium webkit`。端到端测试会启动独立预览服务，请留出 5191 端口。测试使用合成数据，不需要外部账号、模型密钥或家庭备份。

## 日常改动

1. 从最新 main 建短分支，例如 `fix/resume-drawing`。一个分支解决一个问题，功能修改和纯格式整理分开提交。
2. 先复现，再加回归用例。提交信息可以写成 `fix: 暂停后保留画纸位置`。说明具体行为和原因，避免只写“优化”。
3. 推送分支并发起合并请求。附复现步骤、影响范围、检查结果和回退办法。涉及家庭数据迁移时，请熟悉存储逻辑的同伴复核旧备份恢复路径。
4. 合并前核对差异与验证日志。不要提交 .env、家庭原声、真实儿童照片、浏览器资料、测试追踪包或本机路径。

## 代码约定

- Vue 组件负责呈现和输入，领域规则优先写成不依赖浏览器的 TypeScript 函数。新增抽象要有明确的调用方。注释解释业务约束，避免逐行复述。
- 沿用所在目录的命名。组件使用 PascalCase，组合函数使用 use 开头的动词短语。用领域词区分儿童表达、成人回应和现场结果。
- 在根目录运行 `npm run format:check`，新模块自动纳入。`npm run format` 会重排全仓可格式化文件，日常修改建议用 `npx prettier --write 文件路径`。历史实验输入按 `.prettierignore` 排除并由测试校验摘要，变更算法需独立版本和新评测。
- 界面改动检查空白家庭、长文本、键盘和触控。儿童活动至少检查 667×320、844×390 和竖屏。实际点击暂停、继续和退出，检查操作区是否被固定栏挡住。
- 记录没有机会、拒绝或未观察时，保留原意。提取器不得自动确认事实。新增规则必须说明证据和反例。

## 如何复验

| 检查 | 命令 |
| --- | --- |
| 逻辑与类型 | `npm test`、`npm run typecheck` |
| 生产资源及算法 | `npm run build`、`npm run test:eval`、`npm run test:notes`、`npm run test:scene` |
| 横屏专项 | 构建后运行 `npx playwright test e2e/landscape.spec.ts` |
| 完整复验 | `npm run verify` |

算法回放对源码和产物执行摘要校验。遇到差异先找出具体变化，保留失败结果。若确实修改算法，另立版本、重新冻结和独立评测。不要覆盖旧协议、改答案或仅更新哈希来消除报错。

浏览器日志写入本机 docs/acceptance/evidence。公开讨论只附经人工检查的合成样例和必要截图。涉及隐私的问题优先使用仓库提供的私密报告渠道，若未启用请私下联系维护者。
