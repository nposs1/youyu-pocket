# 安装与升级

[返回项目首页](../README.md) · [日常使用](USAGE.md) · [换机与备份](BACKUP.md)

本页的下载链接对应 v1.0.0 正式版。使用 v1.1 测试包前请阅读[升级说明](V1.1.md)，使用同一组测试版文件，先导出原账本。

## 先选入口

个人在一台手机上用，优先选择安卓 APK 或 iPhone 的 Scriptable 脚本。只想在浏览器用，可以自行部署 [网页版本](DEPLOY.md)。这三个入口的数据彼此独立。除下载和更新外，日常记账无需运行电脑或自建后端。

## 安卓手机

1. 确认系统为 Android 9 或更新版本，并能使用较新的 Android 系统 WebView。纯鸿蒙等无法安装 APK 的系统可以尝试已部署的网页版。
2. 下载 [Youyu.apk](../packages/v1.0.0/Youyu.apk?raw=1)。在 GitHub 文件预览页点「Download raw file」。如果内置浏览器无法保存，请改用手机系统浏览器。
3. 打开「文件管理 → 下载」，选择 Youyu.apk。应用显示名为「有余记账」，包名为 `app.youyu.pocket`。仅在信任来源时允许当前文件管理器安装应用，安装完成后可撤销该权限。不要关闭系统的安全扫描。
4. 打开应用，点「设置初始余额」。如果已经有账本，点「导入账本」，从文件选择器选择自己的备份。
5. 先用小额测试数据记一笔，退出重开，确认仍能看到该笔流水，再删除测试记录并开始正式使用。在支持应用快捷方式的系统上，长按桌面图标可以选择「记一笔」或「收支明细」。

### 安装失败或白屏

- 确认文件完整、下载后扩展名为 .apk。下载到网页预览内容或未下载完整时，文件校验会失败。
- 如果系统提示签名不同，先用旧版导出账本。自行编译的同包名应用通常无法直接覆盖安装。不要在只有一份数据时卸载。
- 白屏时先检查系统 WebView 版本和可用存储空间。不要用「清除应用数据」排查丢账问题。

## iPhone 与 iPad

这是在 [Scriptable](https://scriptable.app/) 中运行的本地脚本。项目没有发布签名 IPA 或 App Store 独立应用。Scriptable 的可用地区、系统版本和安装条件以其官方说明为准。

1. 在 App Store 搜索 **Scriptable**，核对开发者 Simon B. Støvring 并安装。先打开一次。
2. 在 Safari 中下载 [Youyu.scriptable](../packages/v1.0.0/Youyu.scriptable?raw=1)，存到「文件」。若浏览器展示原文，使用下载链接或「下载链接文件」。
3. 在「文件 → 下载项」点开文件，或点「分享」并选 Scriptable。阅读导入提示，确认添加脚本。
4. 回到 Scriptable，运行「有余记账」。先试记、关闭、重开，确认数据持久化。
5. 若系统没有识别导入文件，打开 [Youyu.js](../packages/v1.0.0/Youyu.js?raw=1)，复制**整个 JavaScript 文件**。在 Scriptable 中点「＋」新建脚本，粘贴、命名并运行。不要直接粘贴 .scriptable 的 JSON 外壳，也不要把多个源代码文件手工拼在一起。

### 把脚本放到主屏幕

1. 打开苹果「快捷指令」，新建一条快捷指令。
2. 搜索 Scriptable，选择运行脚本的操作，指定「有余记账」。如果有「在 App 内运行」选项，请将其打开。
3. 通过快捷指令的详情或分享菜单选「添加到主屏幕」，命名为「有余记账」。
4. 从主屏幕进入并核对已有记录。如果你使用 Safari 网页的「添加到主屏幕」，那是另一个独立存储入口。

Scriptable 脚本和账本是不同文件。分享脚本或同步脚本本身不会迁移账本。删除 Scriptable 可能同时清除本机数据。

## 文件校验

在仓库根目录进入发布文件夹。也可以把安装包和同一版的 [SHA256SUMS](../packages/v1.0.0/SHA256SUMS) 下载到同一个目录，然后执行对应命令。

```sh
cd packages/v1.0.0
sha256sum -c SHA256SUMS
```

macOS 可用 `shasum -a 256 -c SHA256SUMS`。若只下载了其中一个文件，可用 `shasum -a 256 Youyu.apk` 或 Windows PowerShell 的 `Get-FileHash .\Youyu.apk -Algorithm SHA256`，对照清单里的同名条目。

有 Android SDK Build Tools 时可以进一步检查 APK 签名。

```sh
apksigner verify --verbose --print-certs Youyu.apk
```

v1.0.0 的签名证书 SHA-256 指纹如下。证书指纹与 APK 文件哈希是两个不同的值。

```text
6c5d8f6363160ad89d04bc4ad44758925f056a34e0628593d2b35b1f2835efc5
```

请从可信渠道获得校验信息。同一位置的清单可以帮助检查下载损坏，不能独立证明发布者身份。

## 更新前

先导出 JSON 到应用之外并确认文件存在。安卓使用同一签名和更高版本号原地更新。iPhone 更新同一来源的脚本并保留 Scriptable 应用。更新后核对余额、流水笔数和存钱目标。若有差异，先保存现状，再参考[恢复教程](BACKUP.md)。
