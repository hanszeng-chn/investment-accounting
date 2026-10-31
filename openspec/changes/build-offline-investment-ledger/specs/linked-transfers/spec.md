## ADDED Requirements

### Requirement: Linked cross-asset transfer
系统 SHALL 支持从源资产向目标资产转账，保存源端转出、目标端投入与稳定关联；首版两端均为 CNY，金额独立表达。

#### Scenario: Transfer between two assets
- **WHEN** 用户从资产 A 转出并明确资产 B 的转入金额
- **THEN** 两端分别显示对应方向与金额，详情可追踪关联；首版不涉及币种选择或汇率

### Requirement: Scope of linked changes
系统 SHALL 对关联转账的修改显示“仅修改此条/同时修改”，删除显示“仅删除此条/同时删除”。原 crossUpdate/crossDelete 的 false/true 映射已证实，单边不得修改/删除另一端的金额记录。首版默认：单边修改保留关联且不传播日期/备注/渠道等非金额字段；单边删除解除对端关联，对端保留为普通记录。证据见 followup-20261022/transfers-currency/findings.md。

#### Scenario: Update both ends
- **WHEN** 用户选择同时修改并提交两端的有效金额
- **THEN** 两端按各自方向保存并刷新对应资产和汇总

#### Scenario: Delete only one end
- **WHEN** 用户选择仅删除此条
- **THEN** 系统按首版默认解除对端关联并保留对端为普通记录，不能悄悄按双端删除执行

### Requirement: Consistent transfer persistence
系统 SHALL 对一次双端创建、修改或删除提供原子提交或等效一致性保证，重试不得重复产生转账。

#### Scenario: Write failure between ends
- **WHEN** 双端转账保存过程中发生故障
- **THEN** 操作不会被报告为成功，也不会留下仅一端成功的已完成转账；恢复后可安全重试

### Requirement: Internal-flow cancellation
系统 SHALL 在包含转账双端的汇总中抵销内部资金流，对只包含一端的汇总保留相应外部流入或流出；首版均为 CNY，不涉及跨币种抵销。

#### Scenario: Compare group boundaries
- **WHEN** 一笔转账的两个资产同时属于分组甲，而分组乙只含源资产
- **THEN** 甲不将该内部转账重复计为外部本金，乙按源端资金流反映，原始两端记录均保留
