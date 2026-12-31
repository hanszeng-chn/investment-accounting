# investment-accounting

本地离线投资记账应用。首版仅人民币单币种，支持本机记账提醒。

## 结构

- `mobile/`：Expo SDK 58 + TypeScript 应用（长钱账本）
- `openspec/`：需求、设计、规格与任务
- `.codex/`：OpenSpec 工作流技能

## 开发

```bash
cd mobile
npm install
npx expo start          # Expo Go / 模拟器
npm run typecheck
npm run lint
npm test -- --watchman=false
```

应用名：长钱账本；包名：`com.hanszeng.changqianledger`。

说明见 [`mobile/README.md`](mobile/README.md)。

## 本地文件

`data/` 中的个人 Excel、数据库和导入备份，以及 `test-results/` 中的走查截图与日志仅留在本机，不纳入 Git。测试使用合成数据，不依赖个人账本。

安卓操作见 [调试手册](docs/android-debugging.md)，页面还原说明见 [视觉验证记录](docs/visual-parity.md)。

## 本地账本与 Netlify 看板

账本唯一数据源为 Netlify Blobs 的加密 `investment-dashboard/current`；`data/personal-investment/ledger.json` 是本地工作副本。Python 标准库脚本与看板模板位于 `ledger/`，无需云端会话或服务端数据库。Netlify 只托管 AES-256-GCM 加密的只读看板，沿用现有解锁密码。

```bash
python3 tools/dashboard.py update --as-of 2026-11-16
python3 tools/dashboard.py build
python3 tools/dashboard.py serve
python3 tools/dashboard.py deploy
```

部署需要本机 Netlify CLI 登录。`data/`、`outputs/` 和 `.netlify/` 不进入 Git。发布目录仅包含加密入口和静态响应头配置。

### 每日自动估值

Netlify `daily-update` 每天北京时间 08:00 运行，以前一自然日为截止日取最近已公布收盘价/净值。函数使用 Pyodide 运行同一套 Python 估值及收益算法，不需要本机开机。加密账本副本、最新加密看板和历史版本存于 Netlify Blobs；解锁密码通过 Netlify 环境变量提供，不进入代码或部署静态文件。`dashboard-payload` 仅返回密文。

Blobs 是交易和持仓的权威来源。新增买卖前先 pull，使用账本脚本 apply 后 push；每日估值和人工记账均以版本条件提交，冲突拒绝覆盖。部署仅更新代码和静态入口，不上传旧账本覆盖云端。行情获取失败保留原价，全部失败则不替换看板。每日更新不触发生产部署。上线管理见 Netlify → Cloud compute → Functions → daily-update（可 Run now 和查看日志）。

### 结构化账本读写与备份

```bash
node tools/ledger-cloud.mjs pull    # 读取正式账本，拒绝丢弃未提交本地修改
# python3 ledger/scripts/ledger.py --root data/personal-investment apply --batch <batch.json>
node tools/ledger-cloud.mjs push    # 校验、生成看板、条件提交并读回核对
node tools/ledger-cloud.mjs export  # 加密备份，保留在忽略的 data/ 内
```

正式数据保留全部账户、标的、操作事件、历史价格、来源指纹、更正链和已解决问题。原始截图/Excel 不再是运行依赖；现有原件仅作可选本地档案。历史版本写入 `versions/`，当前指针通过 ETag 条件更新；看板只暴露加密结果，分析时在受信任本机解密使用 JSON。

分析导出：`node tools/ledger-cloud.mjs analyze` 从正式账本导出完整 JSON 和六张 CSV（账户、标的、事件、行情、来源、待处理），仅写入本机忽略的 `data/personal-investment/exports/`。注意导出文件是明文个人投资数据。

冲突处理：保留原批次，以 `LEDGER_ROOT=/绝对路径/新工作目录 node tools/ledger-cloud.mjs pull` 读取新版本，在该目录重放批次，再用相同 `LEDGER_ROOT` push。
