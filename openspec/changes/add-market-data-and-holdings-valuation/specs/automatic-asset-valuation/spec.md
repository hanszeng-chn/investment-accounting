## ADDED Requirements

### Requirement: Daily valuation records with provenance
系统 SHALL 为切换日及后续有效交易／净值日、操作和权益生效日生成唯一每日估值，逐项保存份额、原始价格、价格日期、来源版本和应收。纯休市且无事件不新增重复记录。每次重复更新 SHALL 修订同日记录而非新增；历史详情不得依赖当前持仓临时重建。

#### Scenario: Repeated update on unchanged data
- **WHEN** 同一资产同一日期已经有有效自动估值且依赖未变
- **THEN** 保留原记录，无重复更新行、份额或资金流

#### Scenario: Weekend with an entitlement event
- **WHEN** 休市日有已确认分红到账
- **THEN** 该日生成事件及估值，沿用允许的最近价格并注明日期

### Requirement: Missing data and independent dates
系统 SHALL 区分 COMPLETE、PARTIAL 和 INSUFFICIENT；可靠休市／停牌可沿用最近价格并注明日期，未公布净值或未知日历只可形成带标记暂估。没有有效历史价格时总额 SHALL 不可计算，不按零或忽略持仓。同步失败不等于休市，刷新日期不等于价格／收益日期。

#### Scenario: Mixed ETF and delayed fund
- **WHEN** A股资产内ETF当日价格已到而007751净值未到
- **THEN** 当前金额可暂用007751前值并标部分待更新，显示各自日期；正式收益截止于最近完整快照，补齐后修订对应估值日

### Requirement: Accounting projections and return recalculation
系统 SHALL 从操作与快照生成唯一 TRANSFER／TOTAL_ASSETS 报表投影，保留手工事实并避免重复本金。编辑、删除或来源修订 SHALL 从最早受影响日重放，成功后原子发布资产、分组、年度与曲线。收益 SHALL 沿用已定义 MWR／TWR 观察视角，完整端点、现金流和年化语义一致；TWR按完整估值日链接、使用日终现金流，清仓无本金区间不得生成虚假收益，无法计算显示原因。

#### Scenario: Edit during refresh
- **WHEN** 同步计算期间用户修正历史操作
- **THEN** 旧事实版本计算结果不得覆盖用户新版本，重新计算后一次性发布一致记录与曲线

#### Scenario: Full liquidation
- **WHEN** 用户卖出全部持仓并记录实际净到账
- **THEN** 份额和证券估值归零，到账作为转出计回报；无本金期间不生成收益，后续重新买入按新有效分段处理

### Requirement: Versioned migration and portable backup
系统 SHALL 对现有数据库非破坏迁移，旧资产默认手动；备份v2 SHALL 包含持仓、操作修订、策略历史、行情及权益依赖、快照和计算版本。v1备份 SHALL 可导入为手动账本，未来不支持版本 SHALL 拒绝且不改变当前账本。恢复 SHALL 校验引用、唯一性及一致性，事务全成或全败。

#### Scenario: Offline restore and refresh
- **WHEN** v2备份在离线设备恢复后重新联网更新
- **THEN** 离线能重现已保存估值明细和收益，联网不会重复分红、份额或资金流

#### Scenario: No implicit user holdings import
- **WHEN** 安装升级或执行数据库迁移
- **THEN** 不将讨论或测试中的代码与份额写入真实账本，只有用户提交初始化才开启自动估值
