# 架构与数据约定

[返回项目首页](../README.md) · [从源码构建](BUILD.md) · [备份与换机](BACKUP.md)

## 一套界面，三个运行环境

| 位置 | 作用 |
| --- | --- |
| [app.jsx](../app.jsx)、[style.css](../style.css) | React 页面、表单、类别图标、深浅配色与汇总 |
| [viewport.js](../viewport.js)、[install.jsx](../install.jsx) | 可用视口、键盘与主屏幕安装提示 |
| [model.js](../model.js) | 数据校验、余额、日期、还款及工资日前预算 |
| [store.js](../store.js) | 生成写入计划、限制历史数量、检查版本、选择存储方式 |
| [android/](../android/) | Android 清单、资源、快捷方式和 Java WebView 容器 |
| [ios/](../ios/) | Scriptable 脚本模板、WebView 消息桥和文件存储 |
| [sw.js](../sw.js)、[manifest.webmanifest](../manifest.webmanifest) | 网页离线资源与主屏幕入口 |
| [build.mjs](../build.mjs) | 用 esbuild 打包并生成三个入口 |
| [tests/](../tests/) | 账本计算、存储、界面、桥接与缓存回归测试 |
| [packages/v1.0.0/](../packages/v1.0.0/) | 已发布版本的安装文件及校验清单 |

安卓构建把页面、脚本、图像和样式合并到一个本地 HTML 中。Java 容器加载该页面，并提供系统文件选择、返回键和桌面快捷操作。iPhone 将同一界面嵌入 Scriptable，使用桥接脚本在页面与宿主之间传递请求。网页保留独立静态文件，以资源内容生成 Service Worker 缓存版本。

## 账本 v3

数据单位是人民币分，保持整数运算。日期使用 YYYY-MM-DD，默认今天按 UTC+8 计算。各记录的 id 在整个账本内唯一。字段的精确约束以 [validate 函数](../model.js) 为准。

| 字段 | 含义 |
| --- | --- |
| v | 当前数据格式版本 3，兼容导入 1、2 |
| prefs、levels、marks | 账户偏好、整数百分比列表及按周期和预算对象记录的最高比例。首次修改时继承 v2 的 seen |
| cycle、caps | 总预算和分类预算共用日期范围。每个分类预算有独立限额与提醒比例 |
| catalog、templates、home | 分类定义、常用账单模板、首页顺序与快捷项 |
| bin | 删除日期、原位置、记录和恢复计划所需的关联付款 |
| pay、limit、daily | 每月发薪日、每期预算和日常开销估计。daily 为 0 时使用近 30 天日均日常支出 |
| a | 账户。amount 是初始余额，当前余额由流水计算。kind、allow、include 控制类型、透支和可用范围 |
| t | 流水。account 指向账户，转账的 to 指向收款账户。fixed 与 period 标识已付固定账单，debt 与 parts 标识关联债务和各期分配。对账的 before、after、reason 保存当时的核对结果 |
| f | 每月固定账单，start 是首个到期日 |
| d | 债务计划。amount 是总额，固定月供使用 inst 和 start，自定义分期使用 terms，灵活还款没有预定日期。credit 为关联信用账户，changes 记录调期原因 |
| g | 存钱目标。amount 是目标，saved 是已预留金额，end 是目标日 |

转账只存一条流水，分别计入转出与转入账户。计算还款余额时累计关联到债务的流水。固定账单按账单编号和所属期次判断是否已付。预测取下一个严格晚于今天的发薪日，预留所有早于该日期的待付款和已存目标金额。详细公式见[日常使用](USAGE.md)。

[accounts.js](../accounts.js) 负责排序、按日比较透支和对账。[debt.js](../debt.js) 负责生成计划、分配、锁定及旧版还款迁移。[budget.js](../budget.js) 按选定周期计算支出、提醒与建议额度。[catalog.js](../catalog.js) 管理分类引用，[recovery.js](../recovery.js) 负责恢复比较及回收站，[calculator.js](../calculator.js) 只解析加减算式。[common.js](../common.js) 处理日期、分类与金额格式。各表单位于 entry.jsx、controls.jsx 及名称以 -ui.jsx 结尾的文件。

## 存储与故障处理

1. 账本修改先通过数据校验，再交给 store.js 的 plan。rev 标识账本内容版本，serial 记录每次成功写入，包括手动备份。版本不匹配时会拒绝旧窗口的修改。一种例外是已写入的完全相同请求立即重试。
2. 每次保存都为修改前的账本建立快照。对原地升级的 v1 或 v2，首次写入单独保留 1 份原始快照。保留最近 7 份自动备份、10 份手动备份及 3 份恢复前备份。快照和当前数据同处一台设备，卸载前仍要另行导出。
3. 安卓和浏览器使用各自隔离的 IndexedDB。当前账本、快照和过期快照清理在同一个读写事务内完成。网页的离线缓存只负责应用资源。
4. Scriptable 使用 FileManager.local() 的 Library 下的 YouyuPocketV1 目录。a.json 和 b.json 轮流保存最新状态，读取时选序号最高且结构可读的一份。历史快照分文件存放。写入前检查上次序号，写后回读确认。请避免同时运行多个脚本实例。
5. 导出的 JSON 用于转移账本。它与设备上的内部文件格式用途不同。升级数据结构时应保留旧版导入测试，并验证无效数据不会破坏原有记录。

所有平台都不需要远端 API。跨设备复制请使用应用提供的[导出与恢复](BACKUP.md)功能。
