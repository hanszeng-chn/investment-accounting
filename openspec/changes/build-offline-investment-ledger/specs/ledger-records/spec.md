## ADDED Requirements

### Requirement: Separate cash movements and balance snapshots
系统 SHALL 分别记录资金进出与资产估值，投入保存为正方向、转出保存为负方向；估值记录 SHALL 表示该日期的资产总金额，不自动变成一笔投入。

#### Scenario: Record deposit and valuation
- **WHEN** 用户分别录入一笔投入和一笔更新金额
- **THEN** 历史中保留两个不同事实，计算层不能把全部金额增长直接当作收益

### Requirement: Prompt for missing cash flows
系统 SHALL 沿用原更新分流：不关注收益时直接进入金额更新；关注收益且创建日期或最后记录日期不为今天时，询问是否有未记录资金进出；两者均为今天时，先显示录入历史记录/继续的收益引导。日期使用设备日历日期，不引入未经确认的固定时区。

#### Scenario: Choose cash-flow recording
- **WHEN** 更新提示出现且用户选择有资金进出
- **THEN** 进入该资产的资金进出录入流程并可继续更新估值

#### Scenario: Choose valuation only
- **WHEN** 用户选择没有资金进出
- **THEN** 进入估值更新流程且不生成虚假的资金流

### Requirement: Historical and batch records
系统 SHALL 支持指定业务日期录入、补录和批量录入历史记录，保留金额、备注以及适用的渠道和组成信息；日期使用本地日历日期，初次录入默认今天。首版默认：同日按业务日期、其次 createdAt 排序；同日多条估值全部保存事实、计算当天终值取最后一条；批量提交单事务全成或全败（详见 design.md）。

当前金额更新与历史编辑 SHALL 均使用“选择日期”的年/月/日三列滚轮，最早2010-01-01、最晚今天。改年月时 SHALL 修正无效月末日期并限制在范围内；滚动只改暂存值，点击“确定”才回写，关闭不提交。来源：followup-20261023/records/findings.md、ui-reminders/findings.md。

#### Scenario: Configure the current-valuation date picker
- **WHEN** 用户在当前金额更新页打开日期选择器
- **THEN** 选择器默认当前记录日期，并配置 2010-01-01 至今天的范围

#### Scenario: Cancel a historical date selection
- **WHEN** 用户在历史编辑的日期滚轮改变日期后关闭弹层
- **THEN** 记录原日期保持不变；只有确认后才将所选有效日期写回草稿

#### Scenario: Backfill history
- **WHEN** 用户录入允许日期范围内的历史资金进出和估值
- **THEN** 记录按业务日期归属到历史和报告，而不是按补录当天计算

#### Scenario: Invalid batch row
- **WHEN** 批量录入中某行金额或日期无效
- **THEN** 系统定位行级问题，并按确认的批量策略处理提交，不能将无效金额静默保存为零

### Requirement: Mode-specific record amount validation
系统 SHALL 按已恢复的flags与操作模式校验记录金额：严格正数、非负数、非正数及允许正负模式分别沿用 I0/J0/K0/L0，绝对值上限为1e9。主记录与内联组成输入 SHALL 只去除分组逗号后校验并保留有效输入精度，不套用创建页两位截断；新增组成弹窗 SHALL 沿用原原生过滤器的逐字输入与粘贴分支。完整谓词见 followup-20261023/records/findings.md。

#### Scenario: Preserve precision in record editing
- **WHEN** 用户在允许正数的主记录输入中提供123.456且其余字段有效
- **THEN** 保存草稿与提交金额保留123.456，不按创建页规则改为123.45

### Requirement: Reproduce record submission gates
系统 SHALL 按原gate区分资金流与估值有效性：估值操作检查启用的总额或组成项；资金流检查资金流字段，跨资产时还检查目的资产和金额，有资金流组成时要求各项有效且合计>0。普通新建/编辑 MUST 同时满足已启用的估值校验，CREATE_HISTORY资金流 SHALL 允许不提供有效估值。

#### Scenario: Backfill cash flow without valuation
- **WHEN** 用户在CREATE_HISTORY录入有效资金流但没有当天资产估值
- **THEN** 不因缺少估值阻断该历史资金流；普通编辑中已启用而无效的估值仍需修正

### Requirement: Warning confirmation and batch error feedback
系统 SHALL 沿用已恢复的普通提交/警告确认/强制重提交互：普通提交为非force；原响应所有错误均为E01_30000时（包括空错误列表的原分支）显示“温馨提示”及取消/确定录入，确认后重提force；其他错误按cid定位行，单条cid=-1显示全局提示。MUST NOT 声称原客户端先调用dryRun=true预检。首版离线引擎采用客户端稳定 ID 与单事务原子保存，失败重试幂等。

#### Scenario: Cancel a force warning
- **WHEN** 用户在可强制录入的警告确认中取消
- **THEN** 不进行force重提，保留草稿以便修改；确认后才进入相应强制分支

### Requirement: Edit delete and recalculate
系统 SHALL 支持历史记录修改和删除，成功后使相关资产、分组、曲线与指标基于更新后的事实刷新；关联转账 SHALL 转入关联操作规则。

#### Scenario: Correct an old record
- **WHEN** 用户成功更正一条历史投入的金额或日期
- **THEN** 详情历史与受影响的报告反映更正，重启后仍一致，不继续展示旧版本计算结果

### Requirement: Confirm accounting defaults
实现者 SHALL 直接沿用已恢复的创建/当前/历史金额与日期规则、提交gate和交互；初始本金、同日时序和重复估值采用 design.md 的“首版默认口径”，并保留口径版本。不得重新将已恢复的精度或日期当成需要用户任选的事项。后续如用原应用样本或真机测试发现差异，提升口径版本并更新规格。

#### Scenario: Same-day valuation and cash flow
- **WHEN** 同一天存在多条资金流或估值记录
- **THEN** 按业务日期与 createdAt 排序，估值取当天最后一条作为终值，全部事实记录仍保留并可追溯
