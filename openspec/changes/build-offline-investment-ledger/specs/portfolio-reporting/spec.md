## ADDED Requirements

### Requirement: Group management
系统 SHALL 支持创建、重命名、删除汇总分组及多选资产成员，一个资产可属于多个分组；删除分组 SHALL 不删除资产和历史。

#### Scenario: Edit group membership
- **WHEN** 用户调整分组成员后查看该分组
- **THEN** 汇总按新成员范围刷新，归档资产仍按成员关系参与

### Requirement: CNY-only reporting
首版 SHALL 仅支持人民币（CNY）单币种；资产、记录、转账和汇总的金额单位均为 CNY。系统 MUST NOT 提供币种选择器、汇率输入/缓存、原币/元切换或多币种换算；数据层可保留 currency 字段并固定为 CNY，为后续迁移留余地。多币种/汇率证据保留在参考目录，不属于首版验收。

#### Scenario: No currency selector
- **WHEN** 用户创建或编辑资产
- **THEN** 不显示币种选择或汇率设置，所有金额按 CNY 记录和展示

#### Scenario: Reporting stays single-currency
- **WHEN** 用户查看资产、分组或首页汇总
- **THEN** 所有金额直接以 CNY 汇总，不执行汇率换算

### Requirement: Defined investment metrics
系统 SHALL 提供总资产、累计收益、年化与观察视角相关指标；计算方式、起始本金、现金流时点、区间、费用和异常策略按 design.md 的“首版默认口径”实现，并保留口径版本。

观察视角 SHALL 沿用个人投资者→MWR、基金经理→TWR、未知→INVESTOR/MWR；对应服务端年化错误非空时原getter返回null。映射已恢复，不重新请求用户选择映射关系。

原生账户/分组帮助中的 Modified Dietz 文案已有可达路径证据，但实现者 MUST NOT 用帮助文字替代后台计算证据；离线计算口径确定后，帮助说明 SHALL 与实际算法相符，不能在使用其他算法时机械复用原文。来源：followup-20261022/returns/findings.md。

#### Scenario: Reproduce approved examples
- **WHEN** 本机输入用户认可的资产、资金流与估值样例
- **THEN** 计算结果符合对应版本的预期值和精度，不声称未经对照的原服务端一致性

### Requirement: Asset and return charts
系统 SHALL 提供资产与净投入、累计收益和收益率历史展示。详情和汇总 SHALL 提供本年、近一年、全部、自定义，默认全部；MUST NOT 将XML编号range3误作近三年按钮。未来规划仍按原功能/规划条件处理，不由历史数据凭空外推。自定义上限今天，下限按确定后的账本初始日期语义取得；本年/近一年预选沿用已恢复客户端方法。原始点采样、估值填补和年化仍归D2/D3。

累计收益曲线点 SHALL 在v/ac任缺时为null，否则按v-ac展示，与服务端账户累计收益口径区分。绘图 SHALL 沿用点索引X布局、直线段、原样式及选点：200ms长按/横移进入，抬起/取消退出。首版默认不采样、不填补缺失估值、年化按365天；来源：followup-20261023/charts/findings.md。

#### Scenario: Inspect a historical point
- **WHEN** 用户选择曲线上的有效数据点
- **THEN** 展示对应日期及该曲线的金额或收益信息，区间和指标含义明确

#### Scenario: Change range
- **WHEN** 用户切换时间范围或自定义起止日期
- **THEN** 曲线和对应区间指标按同一确认口径刷新

### Requirement: Reproduce comparison-index presentation
系统 SHALL 沿用原十种比较基准及默认中证全指全收益，按资产/分组保存选择。已有基准原始点 SHALL 依code取整数值/10^4，并以当前序列首点归一化展示；缺点处理沿用原客户端。基准代码表及边界见 charts/findings.md。首版采用本地 JSON/CSV 导入并缓存，按日期精确匹配、缺失日期不前向填充；缺数据显示“暂无基准数据”，不得内置伪造行情。

#### Scenario: Restore a selected benchmark
- **WHEN** 用户为某资产选择一个比较基准后重开该详情
- **THEN** 保留该资产的选择，原始行情可用时按已恢复的解码/归一化显示，不影响其他资产的偏好

### Requirement: Distinct reporting states
系统 SHALL 区分无数据、仅一个有效点、数据不足、计算中、失败和有效零收益，并提供适合状态的说明。

#### Scenario: Undefined annualized return
- **WHEN** 当前数据无法按已确认算法求得年化收益
- **THEN** 显示对应状态及原因，不以 0% 替代未知值

### Requirement: Hide monetary display
系统 SHALL 支持隐藏首页及详情中的资产和收益金额，并保留用户偏好。

#### Scenario: Hidden amounts after restart
- **WHEN** 用户隐藏金额后重启进入首页或详情
- **THEN** 相关金额保持遮盖，底层账本和计算结果不被改写
