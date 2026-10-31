## ADDED Requirements

### Requirement: Local persistent source of truth
系统 SHALL 将账本事实及持久偏好保存在本机；资产、记录、转账、分组、图表及备份核心流程 MUST 在无网络且无原应用账号时可用。

#### Scenario: Restart in airplane mode
- **WHEN** 用户在飞行模式完成记账并关闭重开应用
- **THEN** 数据仍完整可读和编辑，指标从本地事实获得，流程不等待原服务响应

### Requirement: Export a complete recoverable backup
系统 SHALL 支持通过 Android 文件交互导出完整账本，包含资产、记录、关联、分组、必要设置及重建数据所需版本信息。首版采用版本化 UTF-8 JSON（`format: changqian-ledger`、schemaVersion、exportedAt、checksum），不加密；首版不含提醒数据。

本要求是本地版新增能力；原应用“导出记录”已核实为单资产远端文件下载与分享，不能视为已恢复完整账本备份协议或证明某种文件格式。来源：followup-20261022/reminders-ui/findings.md。

#### Scenario: Export and restore on a clean installation
- **WHEN** 用户导出备份并在空账本安装中成功恢复
- **THEN** 金额、日期、备注、关联、分组与归档状态保持一致，报告按所需口径重建

### Requirement: Validate before importing
系统 SHALL 在变更数据前校验备份可读性、协议版本、字段、金额与引用完整性，展示恢复影响并由用户确认；首版采用整账本覆盖恢复，不做合并。

#### Scenario: Unsupported or damaged backup
- **WHEN** 用户选择损坏、版本不支持或含悬空关联的备份
- **THEN** 系统说明校验失败且原账本保持不变

#### Scenario: Cancel a valid import
- **WHEN** 用户查看有效备份的恢复影响后取消
- **THEN** 原数据保持不变

### Requirement: Consistent recovery and migration
系统 SHALL 对恢复和数据结构迁移提供原子性或可回滚的一致性保证；首版重复导入按 ledgerId+exportedAt 提示，写入使用事务，失败保留原账本。

#### Scenario: Failure during restore
- **WHEN** 已确认的导入在提交阶段出现故障
- **THEN** 应用保留原可用账本或恢复至完整提交前状态，不留下半份恢复数据

#### Scenario: Migration fails
- **WHEN** 本地存储升级失败
- **THEN** 保留原数据并显示可恢复错误，不能静默清库重新开始
