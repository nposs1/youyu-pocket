# 从源码生成网页、Scriptable 和 APK

[返回首页](../README.md) · [静态部署](DEPLOY.md) · [架构说明](ARCHITECTURE.md)

## 1. 获取代码和运行环境

从 GitHub 的 Code 菜单下载源码 ZIP 并解压，或克隆仓库后切换到所需版本。以下命令均在能看到 package.json 的目录运行。基础环境为 Node.js 24、npm、Git、zip 与 unzip。安卓部分使用 Linux x86-64 或具备相同工具的 WSL 环境。

```sh
node --version
npm --version
npm ci
npm test
```

npm ci 按 package-lock.json 安装依赖。npm test 会先重新生成前端和脚本，再运行 Node 内置测试。构建阶段无需连接个人账号，也不读取个人账本。

## 2. 生成网页和 iPhone 文件

```sh
npm run build
npm run verify
```

| 产物 | 作用 |
| --- | --- |
| dist/ | 静态站点、应用清单和离线缓存脚本 |
| build/assets/index.html | 安卓 WebView 的自包含页面 |
| release/Youyu.scriptable | 可以导入 Scriptable 的封装文件 |
| release/Youyu.js | 可复制到 Scriptable 的完整脚本 |

`npm run verify` 面向发布版本，按 package.json 的版本比较仓库中对应文件清单、网页 ZIP、安卓内置页面与 Scriptable 两种输出。修改前端后出现差异很正常，开发时先跑 npm test。GitHub 下载的发布包与本机构建的输出位于不同目录，不会互相覆盖。

iPhone 使用 Scriptable 提供的 WebView、文件系统和文档选择器。这个项目不含 Xcode 原生工程，构建不会生成 IPA。脚本本身不需要开发者证书。

测试分支不保存未发布的安装包。验证独立目录内的测试包时，先运行 `npm run build`，再运行 `npm run verify -- --dir=/path/to/candidate`。设置好下文的环境变量并完成安卓构建后，可追加 `--android` 核对签名、应用 ID、版本、权限及文件内容。目录需包含四个安装文件和 SHA256SUMS。

执行 `npx playwright install chromium` 后可运行 `npm run test:mobile`。已有 Chromium 可直接运行 `CHROMIUM=/usr/bin/chromium npm run test:mobile`。生成的模拟截图位于 build/qa。

## 3. 准备 Android 工具

使用 JDK 21、Android SDK Platform 35、Build Tools 35.0.0、Eclipse ECJ 3.42.0、Bash、curl、zip 与 unzip。先按 [Android 官方说明](https://developer.android.com/tools/sdkmanager) 安装命令行工具，确保 sdkmanager 在 PATH 中。SDK 的使用和许可按其官方要求处理。

```sh
java -version
export ANDROID_HOME="$HOME/Android/Sdk"
sdkmanager --sdk_root="$ANDROID_HOME" "platforms;android-35" "build-tools;35.0.0"
export SDK_TOOLS="$ANDROID_HOME/build-tools/35.0.0"
export ANDROID_JAR="$ANDROID_HOME/platforms/android-35/android.jar"
mkdir -p "$HOME/.cache/youyu"
export ECJ="$HOME/.cache/youyu/ecj-3.42.0.jar"
curl --fail --location --output "$ECJ" https://repo.maven.apache.org/maven2/org/eclipse/jdt/ecj/3.42.0/ecj-3.42.0.jar
```

如果 Android SDK 已在其他位置，替换 ANDROID_HOME。构建脚本会检查 ECJ 的 SHA-256。SDK_TOOLS 里应有 aapt2、zipalign、lib/d8.jar 和 lib/apksigner.jar。

## 4. 无私钥复核发布包

```sh
unset SIGNING
npm run android
node scripts/verify-release.mjs --android
```

第一条构建命令会生成 `build/Youyu-unsigned.apk`，未签名的 APK 不能直接安装。第二条验证仓库中发布包的签名、证书指纹、权限清单和对齐，逐项比较 AndroidManifest.xml、资源表、图标、快捷入口、内置 HTML 与 classes.dex。签名、打包时间和容器元数据可不同。不要用重新签名后的整包哈希判断源代码是否一致。

## 5. 为自己的分支签名

直接使用发布包无需执行此步骤。若需要发布自己的版本，请把签名材料放在仓库之外的专用目录并单独加密备份。原项目签名私钥不随源码分发。不要把口令写进脚本、命令历史、Issue 或 CI 日志。

以下命令在 Bash 中执行。只在首次创建签名时运行。请使用自己的真实发布者信息或合适的项目标识。目录已存在时先确认内容，切勿覆盖原有密钥。

```bash
export SIGNING="$HOME/.local/share/youyu-signing"
(
  set -eu
  umask 077
  mkdir -p "$SIGNING"
  test ! -e "$SIGNING/pass"
  test ! -e "$SIGNING/pocket.p12"
  read -r -s -p "New signing password: " password
  printf '\n'
  test "${#password}" -ge 16
  printf '%s\n' "$password" > "$SIGNING/pass"
  unset password
  keytool -genkeypair -storetype PKCS12 -alias youyu \
    -keystore "$SIGNING/pocket.p12" -storepass:file "$SIGNING/pass" \
    -keypass:file "$SIGNING/pass" -keyalg RSA -keysize 3072 \
    -validity 12000 -dname "CN=Personal ledger build"
)
```

确认生成了 pocket.p12 和 pass 文件。在同一个终端中执行以下命令。后续构建只需恢复四个环境变量 SDK_TOOLS、ANDROID_JAR、ECJ、SIGNING 并运行构建。

```sh
npm run android
"$SDK_TOOLS/apksigner" verify --verbose --print-certs release/Youyu.apk
"$SDK_TOOLS/aapt2" dump permissions release/Youyu.apk
```

输出为 `release/Youyu.apk`。首次安装前确认自己的证书指纹。自行签名的包不能直接覆盖同包名的官方签名版本。改变应用 ID 时同步修改 AndroidManifest.xml、Java 包名及源码目录、快捷入口、构建脚本中的类文件路径和相关验证。原地更新必须保留原签名、包名并提高 versionCode。

## 6. 发布前检查

- 先更新版本信息、变更日志以及测试与脚本中引用的发布目录。
- 只把审核过的 APK、Scriptable、备用 JS、静态 ZIP 和 SHA256SUMS 放入相应版本目录。打包静态 ZIP 前确认 dist 中只有本次构建产物。
- 从项目根目录执行下列命令可生成 v1.0.0 同布局的静态包。用独立目录准备新版本，避免改写历史发布文件。

```sh
(cd dist && zip -Xq ../release/Youyu-web.zip app.js coast.svg logo.svg icon-*.png index.html manifest.webmanifest style.css sw.js)
(cd release && sha256sum Youyu.apk Youyu.scriptable Youyu.js Youyu-web.zip > SHA256SUMS)
```

- 在干净目录中重新安装依赖、执行测试和发布核验。以测试数据完成安装、升级、记账、导出、导入及断网启动验证。自动化测试和桌面浏览器截图不能替代手机真机验收。
