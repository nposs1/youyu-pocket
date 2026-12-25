<div align="center">

<img src="icon-192.png" alt="有余记账图标" width="86" />

# 有余记账 · Youyu Pocket

**工资到账之前，还能剩下多少钱？**

一个用中文记人民币收支的本机账本。安卓、iPhone 和网页共用同一套计算规则。

[下载安装](#下载安装) · [日常使用](docs/USAGE.md) · [换机与备份](docs/BACKUP.md) · [自行部署](docs/DEPLOY.md) · [参与开发](CONTRIBUTING.md)

</div>

> [!NOTE]
> [本次显示修复、安装与验收说明](docs/DISPLAY.md)　v1.1.0 用户可以直接更新到 v1.1.1。若已在此设备使用过 v1.2，请继续使用 v1.2 系列。v1.1 无法打开 v3 账本。
>
> 本分支为 **v1.1.1 发布验收版**。支持自定义记账顺序、余额核对、逐期还款和多档预算提醒。下方下载链接仍指向 v1.0.0 正式版。请先导出旧版 JSON。升级后的账本无法直接交给 v1.0.0 使用。查看[升级与测试报告](docs/V1.1.md)。

<table>
  <tr>
    <td width="33%"><img src="docs/images/v1.1/home.png" alt="主界面展示账户余额、快捷记账和发薪前预测" /></td>
    <td width="33%"><img src="docs/images/v1.1/entry.png" alt="深色记账页，填写午餐支出、账户、日期和备注" /></td>
    <td width="33%"><img src="docs/images/v1.1/goals.png" alt="旅行与应急金的存款进度、目标日和每日建议金额" /></td>
  </tr>
  <tr><td align="center">发薪前预测</td><td align="center">深色模式记一笔</td><td align="center">存钱目标</td></tr>
</table>

截图使用虚构账本，由 Chromium 以手机尺寸运行 APK 内置页面生成。安装后从空白账本开始。

## 下载安装

| 平台 | v1.0.0 文件 | 怎么用 |
| --- | --- | --- |
| 安卓 9 及以上 | [下载 Youyu.apk](packages/v1.0.0/Youyu.apk?raw=1) | 在手机文件管理器中打开签名安装包 |
| iPhone | [下载 Youyu.scriptable](packages/v1.0.0/Youyu.scriptable?raw=1) | 先安装 Scriptable，再导入脚本。没有独立 IPA |
| iPhone 备用方式 | [完整脚本 Youyu.js](packages/v1.0.0/Youyu.js?raw=1) | 在 Scriptable 新建脚本并粘贴全文 |
| 浏览器及主屏幕 | [静态网页版 Youyu-web.zip](packages/v1.0.0/Youyu-web.zip?raw=1) | 解压并部署到独立 HTTPS 域名的根目录 |

若 GitHub 打开了预览页，请在文件页选择 **Download raw file**。安装前可对照 [SHA-256 文件清单](packages/v1.0.0/SHA256SUMS)。[分平台安装、升级与校验教程](docs/INSTALL.md) 包含安卓证书指纹、iPhone 主屏幕入口和常见问题。

> [!IMPORTANT]
> 数据只保存在当前设备和应用的存储中。不同入口不自动同步。换机、卸载应用、清除网站数据或更换签名前，请通过「更多 → 设置与备份 → 导出备份」另存一份。导出的 JSON 含明文财务数据，切勿上传到公开仓库或 Issue。

## 为什么做这个账本

银行卡里有余额，房租还没扣，旅行的钱想留着。首页把这些项目放在一起，给出下个发薪日之前的预计结余。

例如总余额为 5,000 元，已预留存款 800 元，发薪前还有 1,500 元房租和 300 元分期，预计日常开销为 450 元。预计可保留 **1,950 元**。从固定支出里确认支付房租后，实际余额和待付预留会一起下降，预测不会重复扣除这笔房租。

- **快速记账**　按日期记录收入和支出，常用类别一点即开。明细支持搜索、筛选、编辑和删除。
- **账户与转账**　一条转账同时改变两个账户，不计入收入和支出。同日、同方向、同金额会提示确认。
- **固定账单与还款**　管理月付项目、分期、部分还款、到期提醒和还款记录。
- **预算与目标**　查看分类占比和趋势，设置日常开销、月预算和阶段性存款。默认提醒比例为 80% 和 100%，可在「预算 → 编辑预算」修改。
- **本机历史**　保留 7 份自动备份、10 份手动备份和 3 份恢复前备份。支持 JSON 跨端迁移。

不要求注册，不连接银行，不读取短信，不自动扣款。安卓清单没有申请联网权限。网页首次加载与更新需要访问部署站点。iPhone 需要用户自行安装 Scriptable。

## 开发者快速开始

安装 Node.js 24 和 npm。在仓库根目录运行以下命令。

```sh
npm ci
npm test
npm start
```

在浏览器中打开 [本机预览](http://127.0.0.1:4170/)。修改源码后重新运行启动命令。构建与测试不会访问你手机上的账本。

| 想做什么 | 阅读这里 |
| --- | --- |
| 第一次记账、计算预算、配置还款 | [日常使用及计算示例](docs/USAGE.md) |
| 换机、撤销恢复、保护隐私 | [数据与备份](docs/BACKUP.md) |
| 用现成 ZIP 或源码部署网页 | [静态部署和离线检查](docs/DEPLOY.md) |
| 编译安卓、生成 Scriptable、复核安装包 | [源码构建](docs/BUILD.md) |
| 了解目录、数据结构与存储差异 | [架构说明](docs/ARCHITECTURE.md) |
| 贡献代码、复现截图和测试 | [贡献指南](CONTRIBUTING.md) |
| 发布到 GitHub、核对 Release 附件 | [维护者发布指南](docs/RELEASE.md) |
| 版本变化和已知限制 | [更新日志](CHANGELOG.md) |

## 许可与安全

项目采用 [MIT 许可证](LICENSE)。第三方组件详见 [许可声明](THIRD_PARTY_NOTICES.md)。请按 [安全说明](SECURITY.md) 报告可能暴露账本数据的问题。
