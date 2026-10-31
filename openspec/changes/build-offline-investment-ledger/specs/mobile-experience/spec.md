## ADDED Requirements

### Requirement: Android React Native application
系统 SHALL 提供可安装运行的 Android React Native 应用，包含首页、资产创建与设置、记录录入、详情图表、分组管理、归档和备份入口；工程及设备兼容范围 MUST 经 D1 确认。首版不包含提醒入口。

#### Scenario: Navigate through the main journey
- **WHEN** 用户首次启动并依次创建资产、录入记录、查看详情和返回首页
- **THEN** 所有页面可通过应用内导航到达，返回行为和当前数据保持一致

### Requirement: Evidence-grounded visual reproduction
系统 SHALL 依据视觉规格、tokens 和资源清单复现已证实的布局、主题色、字号、卡片、表单及提示；证据冲突和缺失交互 MUST 通过进一步调查或设备验收解决。

已恢复的主题、记录行、输入和日期交互 SHALL 直接采用 followup-20261023/ui-reminders/findings.md；最终字体密度、安全区和触摸效果 SHALL 列入设备验收，不以尚无运行对照为由让用户另选控件设计。

#### Scenario: Review the home screen
- **WHEN** 在约定 Android 设备上展示有数据首页
- **THEN** 分组卡、资产卡、更新按钮和金额隐藏呈现可追溯的视觉参数，并明确记录尚未完成实机对照的差异

### Requirement: Persistent appearance mode
系统 SHALL 提供“跟随系统 / 深色 / 浅色”的外观模式，默认跟随系统；选择后立即应用并持久保存，重启后恢复。其行为对应原darkMode=system/on/off及启动应用链，不依赖登录。

#### Scenario: Restore a manual appearance choice
- **WHEN** 用户选深色后关闭重开应用
- **THEN** 恢复深色；改为跟随系统后随系统外观变化

### Requirement: Reproduce record cards and editing entry
详情 SHALL 先展示3条记录，超过3条提供“查看更多”；记录卡 SHALL 按已提取样式展示日期、对应资金流/估值、适用组成/渠道和最多两行备注，点击进入记录编辑。批量待提交卡 SHALL 点击克隆编辑，长按红色“删除”仅移除该草稿，不删除已保存账本事实。

#### Scenario: Remove an unsaved draft row
- **WHEN** 用户长按批量草稿卡并选择删除
- **THEN** 当前草稿行移除，其他草稿及已保存历史记录保持不变

### Requirement: Forms work with mobile system UI
系统 SHALL 处理安全区、系统返回、滚动、金额键盘、日期选择与提交状态，提供字段错误和保存失败反馈；不得以资料未确定为由省略关键输入流程。

普通金额输入 SHALL 使用已恢复的Decimal键盘与Done动作；日期 SHALL 采用原三列滚轮及确定/关闭语义，控件参数按来源映射。平台实际输入法与系统栏表现须在约定Android设备实测。

#### Scenario: Edit while the keyboard is open
- **WHEN** 用户在目标设备打开键盘编辑金额或备注
- **THEN** 关键输入和提交操作可到达，错误定位清楚，无重复提交

### Requirement: Empty and failure experiences
系统 SHALL 提供首次使用空态、添加第一笔资产入口、存储失败和计算数据不足等相应反馈，只有持久化成功才能显示保存成功。

#### Scenario: Local persistence fails
- **WHEN** 用户提交有效表单但本地保存失败
- **THEN** 页面明确显示失败并保留可修正的输入，不展示虚假的成功账目
