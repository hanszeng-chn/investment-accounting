## ADDED Requirements

### Requirement: Canonical instruments and quote semantics
系统 SHALL 以市场、代码、份额类别及估值口径识别标的，支持人民币境内股票、ETF、LOF 和场外公募基金（含 QDII）。场内 SHALL 使用未复权收盘价，场外 SHALL 使用对应类别的披露单位净值；资产名称不得决定报价市场。

#### Scenario: Value a domestic listed overseas fund
- **WHEN** “美股”资产持有境内上市 513650
- **THEN** 使用该证券人民币场内未复权收盘价，不取底层标普指数或基金累计净值

### Requirement: Validated free mobile sources
系统 SHALL 优先使用经手机实际网络栈验证的免费来源，并保存供应商代码、价格日期、获取时间、口径与修订信息。系统 MUST NOT 在手机执行 Python 或下载的脚本代码；来源不支持时明确返回不可用并允许有来源与口径的文件导入，不自动付费或替换产品。

#### Scenario: Malformed or mismatched response
- **WHEN** 响应代码不匹配、价格非有限正值、日期无效或正文无法解析
- **THEN** 拒绝该批异常数据，保留原缓存与可解释的错误，不写零值

### Requirement: Historical coverage and repair
系统 SHALL 分段回补历史，每日复查近30自然日，每月及用户重查时复核更早历史；SHALL 按来源、标的和数据种类保存覆盖水位。事件修订 SHALL 更新同一规范事件版本。失败或空响应不得清空缓存、伪造完整覆盖或前移成功水位。

#### Scenario: Late net asset value
- **WHEN** 007751 的先前日期净值随后公布
- **THEN** 保存到该净值日期并标记依赖估值重算，不归属抓取当天

#### Scenario: Old correction
- **WHEN** 月度复核发现30天以前的行情或分红修订
- **THEN** 更新来源版本并重算受影响日期，保留修订追溯

### Requirement: Foreground and manual update coordination
系统 SHALL 在上海时区每日08:00后首次启动或回前台时检查待更新数据，并提供“立即更新”和“重查历史”。目标估值日 SHALL 不晚于上一自然日；纯同步操作不生成用户账本记录。相同标的跨资产去重请求，重叠触发合并，有限并发、重试及退避；后台执行不作为准点承诺。

#### Scenario: Several days without opening
- **WHEN** 用户数日后重新打开 App
- **THEN** 从保存水位补齐遗漏有效日期，并显示进度、失败项及实际数据截止日

#### Scenario: Trigger twice
- **WHEN** 自动刷新期间用户点击立即更新
- **THEN** 合并或排队处理，不重复权益、记录或资金流
