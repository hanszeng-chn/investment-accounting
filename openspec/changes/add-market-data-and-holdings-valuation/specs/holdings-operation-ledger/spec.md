## ADDED Requirements

### Requirement: Closing holdings at cutover
系统 SHALL 允许手动资产选择切换日并录入收盘后真实持仓，保存初始化操作及有效估值；SHALL 展示取价日期、与旧金额差额及收益影响。切换日前手动历史保持不变，切换日自动估值有明确优先级。初始化不得为已有账本重复生成投入，新资产初始本金只建立一次；缺初始价格不得启用。

#### Scenario: Initialize an existing asset
- **WHEN** 初始化计算金额与最后手动金额不同
- **THEN** 提交前展示差额，确认后保留原资金流、以估值修正影响收益，不制造抵销转账

### Requirement: Positions and optional channels
系统 SHALL 允许一资产持有多个真实标的，同一标的可拆成多个稳定身份的持仓。渠道 SHALL 为可选自由文本，不提供固定渠道列表；持仓分红设置可独立维护。

#### Scenario: Same fund across channels
- **WHEN** 同一基金创建两个渠道不同的持仓
- **THEN** 独立记录份额与分红方式，估值再汇总，不因代码相同合并操作

### Requirement: Confirmed operation accounting
系统 SHALL 支持买入／卖出、确认后的申购／赎回，保存生效日期、份额与实际支付总额／净到账金额；费用明细和成交价选填，费用不重复扣除。买入投影正投入、卖出投影负转出，不持有交易现金。切换日同日变化 SHALL 通过初始化表达，其后操作 SHALL 使用稳定同日顺序并禁止任一历史时点负份额。

#### Scenario: Purchase including fees
- **WHEN** 用户录入增加1000份、实际支付1205元且选填手续费5元
- **THEN** 份额增加1000，资金投入为1205元，不再扣5元

#### Scenario: Confirmed off exchange subscription
- **WHEN** 用户取得确认份额后录入申购
- **THEN** 按确认生效日重放，无申请期在途流程

#### Scenario: Existing linked transfer
- **WHEN** 买入资金来源已存在关联转账
- **THEN** 用户可关联该记录，生成投影不重复计算投入

### Requirement: Unified records and historical correction
系统 SHALL 沿用现有更新记录呈现，提供“全部／持仓操作／每日估值”筛选。初始化、买卖、分红、再投及拆分 SHALL 归入持仓操作，显示变更前后份额及资金事实。用户 SHALL 通过修改原记录纠错，不设独立校准功能；修订保留历史并原子重算。

#### Scenario: Correct old shares
- **WHEN** 用户修改历史买入的份额但未修改实际支付金额
- **THEN** 保持原实际支付额，重算后续份额、权益、估值和收益；若导致后续负份额则拒绝并指明冲突记录

### Requirement: Valuation mode boundary
系统 SHALL 在自动模式下以记录操作替代直接修改总金额，允许停用自动估值并保留此前历史，之后恢复手动更新。首版 SHALL 不提供多次启停区间的再次启用。

#### Scenario: Stop automatic valuation
- **WHEN** 用户停用自动模式
- **THEN** 保留已生成快照和操作，不再为停用之后生成自动记录，手动入口恢复
