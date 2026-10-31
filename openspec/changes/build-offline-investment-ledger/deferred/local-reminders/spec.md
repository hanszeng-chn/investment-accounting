## ADDED Requirements

### Requirement: Configure local bookkeeping reminders
系统 SHALL 支持查看、启用、编辑和关闭本地记账提醒，不依赖服务器推送。设置 SHALL 沿用原客户端每周/每月、小时 0–23 整点、周一至周日、每月 1–28 日及月末选项；首次设置默认 SHALL 为每周六 20:00，默认值不等于自动开启。切换周/月 SHALL 将日期重置为 1 并保留小时。设置弹层 SHALL 使用“设置提醒”及取消/保存操作。通知正文、时区和重启策略仍须完成 D7 确认。来源：followup-20261022/reminders-ui/findings.md。

#### Scenario: First-time reminder defaults
- **WHEN** 没有既有提醒配置的用户打开提醒设置
- **THEN** 显示每周、周六、20:00，只有用户保存并获得必要权限后才建立本机调度

#### Scenario: Change reminder frequency
- **WHEN** 用户将每周提醒切换为每月提醒
- **THEN** 日期重置为每月 1 日、小时保持原选择，可进一步选择 1–28 日或月末

#### Scenario: Offline reminder scheduling
- **WHEN** 用户在允许通知的 Android 设备上离线保存有效提醒
- **THEN** 应用保存配置并建立对应本机调度，界面显示实际启用状态

### Requirement: Permission-aware reminder state
系统 SHALL 根据实际 Android 通知权限显示提醒状态，权限被拒绝或关闭时提供可恢复引导且不阻断记账。

权限行为 SHALL 沿用已恢复的系统边界：Android13+请求POST_NOTIFICATIONS，更早版本或相应跳转路径进入系统通知/应用设置；原应用引导受通知关闭、永久抑制和距上次7天条件控制。“暂不开启”写抑制偏好，场景已提示标记本身不得另加为此入口拦截条件。原登录门槛不引入本项目无登录流程，文章模块文字的独立应用适配归D7。来源：followup-20261023/ui-reminders/findings.md。

#### Scenario: Deny notification permission
- **WHEN** 用户拒绝通知权限
- **THEN** 应用不宣称提醒已正常生效，资产与记录编辑仍可使用

#### Scenario: Suppress the permission guide
- **WHEN** 用户在开启通知引导选择“暂不开启”
- **THEN** 保存抑制偏好，不因仅经过7天又自动弹出同一被抑制引导，用户仍可从系统或相关设置管理权限

### Requirement: Update and cancel existing schedules
系统 SHALL 在编辑或关闭提醒时更新或移除旧调度；重启、时区变化及恢复备份后的调度策略 MUST 按 D6/D7 执行。

关闭已有提醒 SHALL 显示“温馨提示 / 关闭后无法收到记账提醒通知，确定要关闭吗？”及取消/确定，用户取消 SHALL 保留当前提醒。

#### Scenario: Disable a reminder
- **WHEN** 用户关闭此前生效的提醒
- **THEN** 后续旧计划不再产生该提醒，重开应用后仍为关闭状态

#### Scenario: Restore backed-up reminder settings
- **WHEN** 用户导入含提醒设置的备份
- **THEN** 应用按确认的恢复政策处理权限与调度，不重复建立多个相同计划
