## ADDED Requirements

### Requirement: Create and edit investment assets
系统 SHALL 支持创建和编辑资产的名称、当前金额、活钱/稳健/长期类型、观察视角、所属汇总和备注。首版币种固定为 CNY，不提供币种选择；默认视角 SHALL 为 INVESTOR；类型 SHALL 初始未选择，用户明确选择后才能提交。

#### Scenario: Create an asset offline
- **WHEN** 用户离线提交有效的新资产表单
- **THEN** 资产保存到本机并显示在首页，重新启动后仍存在，并创建业务日期为当天、金额为当前输入的 TOTAL_ASSETS 快照；不得仅凭此流程将初始本金视为零

#### Scenario: Require an explicit asset type
- **WHEN** 名称和金额有效但用户尚未选择活钱、稳健或长期
- **THEN** 创建操作不可提交，不能自动替用户选类型

#### Scenario: Edit account settings
- **WHEN** 用户保存已有资产的名称、备注或分组设置
- **THEN** 详情和首页显示新设置，历史金额记录不会被无关设置编辑改写

### Requirement: Reproduce create-amount validation
系统 SHALL 沿用创建页当前金额大于 0 且不超过 1,000,000,000 的范围。输入变化 SHALL 先按原过滤器去除非数字/点字符，单小数点时截到最多两位小数，不四舍五入；过滤后无法解析、过大和非正数 SHALL 分别显示“格式错误”“金额过大”“请输入大于 0 的金额”。这些规则 MUST NOT 未经证据推广到所有历史记录或负债模式。来源：followup-20261022/records/findings.md。

#### Scenario: Invalid current amount
- **WHEN** 创建页过滤后的金额为零或超过 10 亿
- **THEN** 创建不可提交，并按已证实边界显示对应校验反馈

#### Scenario: Truncate excess decimal places in creation
- **WHEN** 用户在创建页输入合法数字形式的 123.456
- **THEN** 输入状态保留 123.45，不显示或保存四舍五入后的 123.46

#### Scenario: Distinguish initial valuation from initial principal
- **WHEN** 实施者实现首条估值后的净投入计算
- **THEN** 使用 design.md 的首版默认：业务日期最早的一条 TOTAL_ASSETS（同日按 createdAt 最后一条）为初始本金，不把“客户端只提交 TOTAL_ASSETS”误解为“初始本金等于零”

### Requirement: Archive without losing summary membership
系统 SHALL 支持归档与取消归档；归档资产从默认资产列表隐藏，但 SHALL 继续参与所属汇总并保留历史记录。

#### Scenario: Archive and restore
- **WHEN** 用户归档一个已有资产后查看所属汇总，再从归档列表取消归档
- **THEN** 汇总未因归档移除该资产，取消归档后原资产及历史重新显示

### Requirement: Asset ordering and filters
系统 SHALL 支持资产排序、查看归档资产以及“全部资产/汇总包含资产”筛选，并持久化排序和筛选偏好。

#### Scenario: Retain list preferences
- **WHEN** 用户调整排序和筛选后重启应用
- **THEN** 应用恢复选择且不改变账本金额和分组成员关系

### Requirement: Explicit asset deletion
系统 SHALL 将删除与归档作为独立操作，在删除前说明资产及历史记录的删除影响并请求确认；首版默认：存在关联转账时阻止删除，要求先处理关联记录。

#### Scenario: Cancel deletion
- **WHEN** 用户在删除确认中取消
- **THEN** 资产、历史和关联记录保持原状

#### Scenario: Confirm deletion of a linked asset
- **WHEN** 用户确认删除具有转账关联的资产
- **THEN** 系统按首版默认要求先处理关联转账，不留下悬空引用，并刷新相关汇总
