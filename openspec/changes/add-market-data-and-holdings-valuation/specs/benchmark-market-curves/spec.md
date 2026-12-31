## ADDED Requirements

### Requirement: Explicit benchmark identities
系统 SHALL 为现有五个基准获取实际历史收盘数据并每日更新。偏好键000985、000300、399006、000012分别 SHALL 映射到H00985、H00300、399606、H11001；SP500 SHALL 明确为标普500美元本币价格指数，不含分红且不换算人民币。历史覆盖起点与数据缺口 SHALL 可见。

#### Scenario: Correct total return and bond mapping
- **WHEN** 用户选择沪深300全收益或中证全债
- **THEN** 分别请求对应全收益／债券指数，不以000300价格曲线或000012上证国债冒充

### Requirement: Date aligned normalization
系统 SHALL 以账户完整估值与基准的共同有效日期对齐，在实际首个共同日归一化收益率，按真实日期布局。缺基准值 SHALL 保留缺口，不前向填充或使用未来值；实际比较区间缩短 SHALL 明示。点位以真实十进制值保存，整数协议仅按已确认来源解码一次。

#### Scenario: Boundary on a holiday
- **WHEN** 请求起止边界无共同有效点
- **THEN** 在区间内取共同完整日期并显示实际比较区间，不比较不同日期的两个端点

#### Scenario: No overlapping history
- **WHEN** 账户与基准没有两个共同有效日期
- **THEN** 显示比较数据不足，不显示零收益或模拟曲线

### Requirement: Legacy benchmark provenance
系统 SHALL 保留现有选择偏好，将无来源或口径未确认的旧行情标为未核验，不静默拼接到正式序列；经新来源验证后更新相应规范序列并保留追溯。

#### Scenario: Existing bond points
- **WHEN** 旧备份包含偏好键000012及无来源价格点
- **THEN** 不直接认定为中证全债历史；保留原数据身份并提示待核验或重新获取
