# Android 连接与 UI 对照操作手册

整理日期：2026-10-27。依据 2026-10-25 本项目调试记录。

上次使用的是 **Android 模拟器中的真实参考 App**，并非 USB 物理真机。以下将已走通的模拟器流程与物理真机连接步骤分开，后者尚未在本项目验收。

## 1. 已知环境

| 项目 | 上次使用值 |
|---|---|
| Android SDK | `/Users/hanszeng/Library/Android/sdk` |
| ADB | SDK 下的 `platform-tools/adb` |
| 模拟器 | `Pixel_9_API36`，Android 16 ARM64 |
| 设备序列号 | `emulator-5554`（每次连接重新确认） |
| 分辨率 | 1080 × 2424，420 dpi |
| 开发容器 | Expo Go 58.0.5，包名 `host.exp.exponent` |
| Metro | 端口 `8085` |
| 参考 App | 有知有行 3.2.1，包名 `com.zxunity.android.yzyx` |
| 本项目独立包名 | `com.hanszeng.changqianledger`；通过 Expo Go 运行时不能用此包名操作 |

这些是历史值，不代表当前设备和进程状态。

## 2. 最短连接流程

在仓库根目录打开终端，先设置变量：

```zsh
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
adb devices -l
```

从输出选择设备。下文示例使用上次的模拟器：

```zsh
export LEDGER_DEVICE=emulator-5554
adb -s "$LEDGER_DEVICE" get-state
adb -s "$LEDGER_DEVICE" shell getprop sys.boot_completed
```

预期分别为 `device` 和 `1`。若未启动模拟器，优先从 Android Studio 的 Device Manager 启动已有 AVD；也可以先查看名称，再启动：

```zsh
emulator -list-avds
emulator -avd Pixel_9_API36
```

模拟器启动命令会占用终端，后续操作另开终端。避免重复启动同一 AVD。

### 启动本项目

先判断是否已有 Metro，避免重复启动多个开发服务：

```zsh
curl --max-time 3 http://127.0.0.1:8085/status
lsof -nP -iTCP:8085 -sTCP:LISTEN
```

已有服务时，应确认它属于当前仓库。没有服务时，在独立终端执行：

```zsh
cd mobile
npx expo start --port 8085
```

保持 Metro 运行。在另一终端建立反向端口并打开 Expo Go；新终端需重新设置前面的 `PATH` 和 `LEDGER_DEVICE` 变量：

```zsh
adb -s "$LEDGER_DEVICE" shell pm path host.exp.exponent
adb -s "$LEDGER_DEVICE" reverse tcp:8085 tcp:8085
adb -s "$LEDGER_DEVICE" reverse --list
adb -s "$LEDGER_DEVICE" shell am start \
  -a android.intent.action.VIEW \
  -d 'exp://127.0.0.1:8085' \
  host.exp.exponent
```

`pm path` 无输出时，先安装与项目 SDK 匹配的 Expo Go。上次下载的本机缓存为 `~/.expo/android-apk-cache/Expo-Go-58.0.5.apk`，仅在文件存在且版本适用时复用：

```zsh
adb -s "$LEDGER_DEVICE" install -r "$HOME/.expo/android-apk-cache/Expo-Go-58.0.5.apk"
```

首次进入可能出现 Expo Go 引导或开发菜单，关闭后才是产品页面。悬浮的 Tools/齿轮属于开发容器，可能遮住应用按钮，不应计入产品 UI 差异。

## 3. 物理真机连接补充

以下为连接步骤，尚未在本项目执行验收：

1. 手机开启开发者选项和 USB 调试，用支持数据传输的线连接电脑。
2. 手机解锁，确认 USB 调试授权；运行 `adb devices -l`。
3. 将 `LEDGER_DEVICE` 改为输出中的手机序列号，再执行上面的 Metro、`adb reverse` 和启动步骤。

`unauthorized` 表示需要在手机确认授权；`offline` 表示连接尚不可用。先检查手机状态、线缆和 USB 连接，再重试。多设备在线时始终使用 `-s`，不要依赖默认设备。

## 4. UI 对照流程

### 每次动作前确认前台 App

```zsh
adb -s "$LEDGER_DEVICE" shell dumpsys window \
  | rg 'mCurrentFocus|mFocusedApp'
```

预期包名必须与本次任务一致。上次曾发生参考 App 与 Expo Go 前后台切换，截图文件名不能作为当前 App 的依据。

参考 App 只浏览、截图和取消表单；创建、归档、删除等验证在本项目的合成测试数据中执行。不要在参考账号保存测试数据。

### 截图和读取界面

```zsh
mkdir -p test-results/android-session
adb -s "$LEDGER_DEVICE" exec-out screencap -p \
  > test-results/android-session/01-screen.png
adb -s "$LEDGER_DEVICE" shell uiautomator dump /sdcard/ledger-ui.xml
adb -s "$LEDGER_DEVICE" shell cat /sdcard/ledger-ui.xml \
  > test-results/android-session/01-screen.xml
```

先检查 dump 命令成功，再读取 XML。上次发现失败后旧 XML 仍可能留在设备上；XML 中的包名、文字、控件位置需要与 PNG 对得上。`ERROR`、空根节点或退出码 137 都不能当作成功。

层级读取失败时，先截图确认页面状态，最多有限重试，避免不断启动 `uiautomator`。动画可能持续变化，PNG 与 XML 也不一定属于完全相同的一帧。

### 点击、滑动和输入

用户已在本会话明确允许通过 ADB 操作模拟器。坐标需要根据当前截图或 XML 的 `bounds` 获取，不能照搬旧截图。

```zsh
adb -s "$LEDGER_DEVICE" shell input tap 500 1200
adb -s "$LEDGER_DEVICE" shell input swipe 800 1300 200 1300 500
adb -s "$LEDGER_DEVICE" shell input swipe 200 1120 200 1120 800
adb -s "$LEDGER_DEVICE" shell input keyevent 4
```

上面依次示例点击、滑动、原地长按和返回。**返回键可能关闭键盘、浮层，也可能退出页面**；执行一次后重新观察，不要连续盲按。

输入测试优先使用简单 ASCII 名称。上次快速注入文本出现过缺字，应在输入框稳定获得焦点后逐步输入并读取结果；不要把 `adb input text` 当作可靠的中文输入方式。依赖前一步结果的动作必须等待命令完成并确认页面后再执行。

交互验收期间保持源码稳定，避免 HMR 刷新打断输入或导航。每条流程保存“动作前、动作后、结果”截图，而不是仅保留最终画面。

## 5. 卡住时的排查顺序

上次耗时主要出现在镜像触控、界面层级读取、Expo Go ANR 和本机工具链。它们不是同一个故障，不应统一归因于应用代码或模拟器性能。

| 现象 | 优先检查与处理 |
|---|---|
| 镜像窗口能看但点不动 | 不反复点击窗口；已获授权时改用 ADB，先确认前台包名，再单步操作 |
| 一直停在启动页 | 查 Metro 终端、`/status`、`adb reverse --list`；确认端口一致，冷启动允许一定加载时间 |
| 点了没有反馈 | 先确认是否被 Expo Tools 覆盖、键盘是否改变布局、前台是否正确；截图后再操作 |
| `uiautomator dump` 很慢或失败 | 与截图分开诊断；不读取失败后残留的 XML，不并发堆积 dump 命令 |
| Expo Go“未响应” | 先保留日志和现场，再只重启 Expo Go；不能把重启后能用视为性能问题已经修复 |
| 测试提示 `libfmt.11.dylib` 缺失 | 属于本机 Watchman 动态库问题；Jest 加 `--watchman=false`，无需为测试先重装整个环境 |
| `get-state` 正常但截图很慢 | ADB 连接可用不等于界面服务及时响应；单独记录各命令耗时，避免反复启动开发服务 |

### Expo Go 未响应：先取证，再重启

```zsh
adb -s "$LEDGER_DEVICE" shell dumpsys activity lastanr \
  > test-results/android-session/lastanr.txt
adb -s "$LEDGER_DEVICE" logcat -d -v threadtime -t 1500 \
  > test-results/android-session/logcat.txt
```

日志可能含账号或输入内容，分享前检查。上次记录的 ANR 是 BACK 键输入派发等待约 5 秒超时；这只是系统报告的触发点，未定位根因。

保存现场后，只重启开发容器，不清除数据：

```zsh
adb -s "$LEDGER_DEVICE" shell am force-stop host.exp.exponent
adb -s "$LEDGER_DEVICE" shell am start \
  -a android.intent.action.VIEW \
  -d 'exp://127.0.0.1:8085' \
  host.exp.exponent
```

这会丢弃未保存的页面草稿，但保留已经保存的本地数据库。不要用 `pm clear`、卸载或 AVD Wipe Data 排查普通连接问题。

只有整个 ADB 连接异常、且检查线缆/设备状态后仍无效时，才考虑 `adb kill-server` 后 `adb start-server`。它会影响全部 ADB 会话；随后需要重新确认设备和反向端口。

## 6. 避免重复绕路

- 先用 ADB 直连完成一次截图和打开 App，再按需要启动镜像；不必先安装 scrcpy。
- 上次 scrcpy 镜像可见但触控不稳定，安装过程还变更了 Homebrew 依赖。不要把重装镜像工具作为连接的默认前置步骤。
- 一个仓库只保留一个明确端口的 Metro；8085 服务正常时不要再开 8086 试运气。
- 给可能卡住的命令设定等待上限，超时后记录失败并排查；不要留下多个仍在运行的截图、dump 或输入任务。
- 不要为了加速 Android 验收启动无关的 iOS 模拟器；也不要擅自关闭用户正在使用的模拟器或工具。
- 未经定位不修复系统级依赖；本机 Watchman 问题与产品交互问题分别记录。

## 7. 验收与交接记录

每次记录设备序列号、Android/Expo Go 版本、Metro 端口、前台包名、测试数据、已完成步骤、失败及恢复方式。

本项目常规检查：

```zsh
cd mobile
npm run typecheck
npm run lint
npm test -- --runInBand --watchman=false
npx expo export --platform android
```

静态检查和导出通过不等于安卓交互通过。分别报告 UI 验证结果、ANR/延迟是否复现和仍未验证的场景。

上次可复用的验证链路：创建本地资产 → 添加汇总并选择资产 → 核对金额 → 长按归档 → 核对列表隐藏且汇总金额保持 → 归档列表取消归档 → 回首页确认恢复。测试数据与参考账号隔离。

历史截图及验证结果见 [2026-10-25 安卓对照报告](../test-results/2026-10-25-android-parity/report.md)。其中原始 App 仅浏览，`Parity` 是本项目的测试资产；旧 `/tmp` 脚本和导出不作为可长期依赖的项目工具。
