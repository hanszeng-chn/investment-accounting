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
