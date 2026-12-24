# 参与有余记账

[架构说明](docs/ARCHITECTURE.md) · [完整构建](docs/BUILD.md) · [安全说明](SECURITY.md)

## 报告问题

描述设备类型、操作系统版本、应用版本和入口，注明是安卓安装包、Scriptable、浏览器还是主屏幕。用虚构数据写出最短复现步骤、实际结果和预期结果。请检查附件，避免上传财务信息。疑似安全问题按[安全说明](SECURITY.md)处理。

## 本地开发

1. Fork 项目并克隆自己的仓库。基于 main 新建一个主题明确的分支。
2. 使用 Node.js 24，在仓库根目录执行下列命令。

```sh
npm ci
npm test
npm start
```

3. 打开 [本机站点](http://127.0.0.1:4170/)。开发时使用独立的测试浏览器配置文件。若看到缓存中的旧页面，关闭同源所有窗口再重新打开。修改源码后重新启动预览。
4. 为修改补充测试。计算与数据校验放在 tests/ledger.test.js、tests/v11.test.js 或 tests/v12.test.js，界面、存储和宿主集成测试放在 tests/mobile.test.js。提交前再次运行 npm test、npm run test:mobile 和 git diff --check。

### 建议的回归场景

- 金额使用整数分。测试转账后两个账户及总余额，检查收入、支出统计和同日重复提示。
- 预测逻辑覆盖发薪日当天、跨年、月底、闰年、部分还款和最后一期。核对付款后预留是否解除。
- 存储变更覆盖旧备份导入、坏数据拒绝、恢复前快照和旧版本并发写入。
- 界面变更检查窄屏、深浅配色、键盘弹出、返回键及文字放大。修改桥接层后请说明做过哪些真机测试。
- CI 会构建未签名的 APK。版本标签还会执行发布包比对。常规功能提交无需更新历史发布文件或提供签名材料。

## 复现首页截图

截图脚本读取构建的安卓内置页面，并在新的浏览器上下文里创建虚构账目。需要 unzip、Chromium 和可显示中文的字体，例如 Noto Sans CJK。Playwright 随开发依赖安装。

```sh
npm run build
npx playwright install chromium
npm run screenshots
```

已安装 Chromium 时也可跳过浏览器下载，用 `CHROMIUM=/usr/bin/chromium npm run screenshots` 指定路径。输出会更新 docs/images/v1.2 中的五张 PNG。新功能演练截图由 scripts/features-e2e.cjs 输出到 build/qa。不同操作系统和字体会影响渲染。

## 提交 Pull Request

聚焦一个问题，说明动机、修改和验证结果。检查 git status，确保提交内容中没有个人备份、签名密钥、口令、设备路径或临时构建产物。新增第三方依赖请说明用途并保留相应许可。提交的代码应当允许按项目的 [MIT 许可证](LICENSE) 分发。
