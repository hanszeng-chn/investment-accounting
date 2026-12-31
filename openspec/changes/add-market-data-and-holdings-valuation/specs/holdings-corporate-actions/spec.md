## ADDED Requirements

### Requirement: Effective dividend policies and eligibility
系统 SHALL 按持仓保存有生效日期的分红方式，默认现金；只有产品支持时提供红利再投。系统 SHALL 仅处理权益登记日严格晚于切换日的事件，按登记日有效份额和已验证产品规则判断资格。切换日前或当天登记、之后派发的事件 SHALL 不自动补记。

#### Scenario: Old entitlement paid after cutover
- **WHEN** 分红登记日在切换日以前而派发日在以后
- **THEN** 不按切换日后的新分红生成应收或转出

#### Scenario: Shares changed after registration
- **WHEN** 登记后用户卖出部分份额
- **THEN** 按登记时有效份额计算该事件，不使用刷新时剩余份额

### Requirement: Cash dividend receivable and payout
系统 SHALL 在除息时建立应收，派发时结清应收并记录资产转出，计入投资回报；登记日至除息前不得重复增加应收。资产构成 SHALL 显示“现金分红（自切换日起）”的累计已派、待到账和明细；已派金额不得再次计入当前资产。个人税额或实际净到账不明时 SHALL 待确认，不猜金额或重复扣税。

#### Scenario: Ex dividend and payout
- **WHEN** 证券市值从1000元除息为990元且应分10元，随后派发
- **THEN** 除息后总额为990证券加10应收；到账后总额990且记10元转出，收益不因这两步凭空增减

### Requirement: Reinvestment and share conversion
系统 SHALL 依据确认的再投净值、生效日期及产品精度将应收转换为份额，零外部资金流；规则缺失时显示待确认并允许在事件记录补确认份额。拆分／合并 SHALL 按实际规则调整份额，不作为投入或收益；零碎份额补偿须有明确金额规则。

#### Scenario: Reinvestment pending confirmation
- **WHEN** 已知分红金额但无法可靠确定再投份额
- **THEN** 保留应收价值，不猜份额；确认后结清应收并增加份额，不生成新投入

### Requirement: Idempotent and correctable events
系统 SHALL 以规范事件身份和持仓身份唯一生成权益操作，保留供应商修订和用户覆盖。重复刷新不得重复派发或增加份额；历史持仓或事件更正 SHALL 重算所有受影响权益及投影，用户确认值不得被抓取覆盖。

#### Scenario: Corrected distribution
- **WHEN** 供应商修订原分红金额且该事件已有记录
- **THEN** 修订同一事件并重算，不创建第二笔分红；存在用户覆盖时保留覆盖并提示来源变化
