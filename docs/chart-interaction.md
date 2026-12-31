# 图表选点交互

依据有知有行 Android 3.2.1 APK 静态代码恢复。APK SHA256：
`fe493082e444c5282c11d1b0fbbba7d09d99e397899460dc20a821d038df2393`。

## 原版行为

- `NavLineChart.onTouchEvent`：按下延迟 200ms 选点；横向移动立即选点；未选中时纵向移动让出滚动；松手和取消清空。
- `RoiLineChart.a` / `AssetLineChart.a`：选中后阻止父级拦截，索引四舍五入并限制到数据范围。
- `xa.invoke` / `yh.invoke`：选中时替换图例为固定高度数据面板，不改顶部资产总额。收益率展示日期、实际与基准收益率；累计页展示操作、资产、投入和收益。
- `p91.Y`：日期为 `YYYY年M月D日`。
- `NavLineChart.onDraw`：十字虚线、白底描边圆点、蓝底日期和数值标签。
- 原代码未发现触觉反馈。

证据来自 REA 目录 `output/yzyx-investment-3.2.1/followup-20261023/charts/`，本次补充证据位于本项目 `test-results/chart-selection-20261102/`（忽略的本地产物）。

主要证据 ID：

- 选中面板：`ev_829a6d893025cb40c3f2f670ed65f7c302ba14e80409ae49897f69a95c0c2fd5`
- 累计面板：`ev_c2fb43f8bf336c01bb19258f4e8ce976f789470ea385eccba00d53a5a16f9421`
- 绘制：`ev_29f8c71e5fb8b5fc76df1694fe60234d16923f17681988a7078054f071b072d3`
- 延迟回调：`ev_0268fd93defab601301cb88f7e0e36aaa7bcf5dedffa8f0739b735436be1d174`
- 日期格式：`ev_f6f8ff94cceb51e03c72ad140a4d997b70e83db9f461fe4b413bc88b971e9043`

## 本项目适配

本项目按真实日期绘图，因此选最近的真实日期，而非原版等距服务器数组索引。基准保留独立交易日曲线；缺失值展示 `--`，不伪造为零。自动每日更新的数据按日展示操作，手动周记录保留周汇总口径。

状态机单测覆盖延迟、取消、滑动方向、释放、日期定位与格式。Android 模拟器本次截图尚未捕获选中态，因此不能将静态代码与单测结果视为原生触摸验收通过。
