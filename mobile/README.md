# 长钱账本

本地离线的投资记账 Android 应用。首版仅支持人民币（CNY）单币种，支持本机记账提醒，不含多币种。

## 技术栈

- Expo SDK 58 + TypeScript + Expo Router
- `expo-sqlite` + 手写版本化迁移/仓储层
- Zustand、zod、big.js
- React Native Paper Menu（菜单/Portal）、@gorhom/bottom-sheet（底部面板/遮罩/键盘适配）
- `react-native-svg`（收益率与累计收益曲线）
- `expo-file-system` / `expo-document-picker` / `expo-sharing`（备份）

## 开发

```bash
# Expo 58 要求 Node ^22.13 或 ^24.3
npm install
npx expo start
```

- `npx expo start --ios`：iOS 模拟器（需 Xcode）
- `npx expo start --android`：Android 模拟器/真机（需 Android SDK）
- Expo Go 真机扫码可直接运行；Android APK 建议用 EAS Build

## 检查

```bash
npm run typecheck
npm run lint
npm test -- --watchman=false
npx expo export --platform android
```

本机 watchman 当前有动态库问题，Jest 需要加 `--watchman=false`。

Android 模拟器/真机连接、ADB 操作与卡顿排查见[操作手册](../docs/android-debugging.md)。

## 目录

- `src/app`：Expo Router 页面
- `src/domain`：金额、日期、账本汇总、MWR/TWR、校验
- `src/data`：SQLite schema、迁移、仓储、备份
- `src/state`：Zustand store
- `src/ui`：主题、组件

## 数据

设置 → 备份与恢复 → Excel 导入与导出：支持多选有知有行人民币账户 `.xlsx` 文件；同名资产合并，已有重复记录跳过，整个批次校验失败不会写入。导出所有资产为一个 Excel 文件，每个资产一个工作表，沿用账户信息及七列记录格式，可以再次导入本应用。账户目标、预期年化和投资时间保存在资产备注中。Excel 用于交换记录；分组、偏好、归档状态和转账关联等完整数据请使用 JSON 备份。

- 数据库：`changqian.db`
- 备份：版本化 JSON，`format: changqian-ledger`，带 SHA-256 校验和；首版不加密，整账本覆盖恢复。
- 首版口径：期初本金为最早一条 TOTAL_ASSETS；同日按业务日期 + createdAt 排序；重复估值保留事实、计算取当日最后一条；MWR 用 Modified Dietz，TWR 要求资金流日有估值；年化 365 天。

## UI（2026-10-25）

界面按原应用实机采样还原。运行必需的 OPPO Sans、Fustat Finance 字体、图标和介绍插图保存在 `assets/`；独立设计参考目录不纳入版本控制。

- 首页：浅蓝汇总卡、添加汇总入口、金额隐藏、资产三列指标、筛选与管理弹出菜单。
- 添加汇总：参考名称、包含资产和更多设置；保存后显示所选资产的金额、累计收益与可计算的年化收益。
- 汇总详情/设置：点击汇总卡查看本地记录汇总，编辑成员、名称、观察视角、预期年化及未来展示时间，或删除汇总（保留资产记录）。
- 新增资产：底部进入的浮层、参考名称、资产类型、更多设置。
- 更新收益：先选择有无资金进出；支持多条进出暂存，与最新估值在同一事务中保存。
- 日期：年/月/日三列滚动选择，取消保留原日期，确定后应用。
- 详情：收益率/累计收益切换、时间范围、年度收益、资产构成、更新记录。
- 历史编辑：顶部取消与保存，独立删除确认浮层。
- 资产管理：名称/备注/类型/观察视角编辑、长按拖动排序、归档与恢复。
- 保留外观设置和备份恢复入口；底部按钮固定，并适配键盘与安全区域。

图表基于本地记录绘制。数据不足时显示空态或“暂无”；比较指数、家庭记账、多币种和系统提醒仍在首版范围之外。年度收益按当年已有估值区间计算。

## 后续

比较基准历史数据导入、Android 物理真机验收。

本轮 iOS 模拟器检查与截图见 [`../test-results/2026-10-25-ui-rewrite/report.md`](../test-results/2026-10-25-ui-rewrite/report.md)。此前的备份导入和删除操作仍需要专项验收。

安卓真实 App 对照与同一模拟器检查见 [`../test-results/2026-10-25-android-parity/report.md`](../test-results/2026-10-25-android-parity/report.md)。归档资产继续参与所属汇总，列表中可查看详情与取消归档。

## 视觉与交互补齐（2026-10-31）

更多设置采用独立页面；所属汇总使用可取消的多选面板。资产详情包含连线构成图、按日分组的更新记录、年度收益独立页面、指数选择和未来/自定义时间范围。资产预期年化、投资时间和目标金额保存在偏好表，随 JSON 备份保存。账户设置可单独导出 Excel。

记账提醒支持每周/每月本地通知；保存时申请系统通知权限，通知被拒绝时明确提示失败。提醒日期与时刻可调整并可关闭。系统实际投递仍需设备验证。跨账户转出会事务性保存等额反向记录并建立关联，修改金额和日期同步另一边；失败整批回滚。

对比指数使用本地 `benchmark_points`；没有历史数据时显示“暂无”，不生成模拟行情。未来曲线是预期收益估算。新增数据测试使用 Node 22.13+ 的 SQLite 模块；本机验收使用 Node 25 执行 Jest。

## 持仓自动估值（试用）

资产详情 → 开启持仓自动估值，按切换日份额初始化；以后记录实际买卖／确认后的申赎。手机前台每日检查行情，也可立即更新。更新记录支持持仓操作／每日估值筛选，现金分红计转出、再投和折算支持确认。免费数据源覆盖、未齐净值的处理及导入说明见 [试用说明](../docs/market-data.md)。备份已升级v2，原v1可恢复。
