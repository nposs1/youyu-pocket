# 在 GitHub 发布开源版本

[项目首页](../README.md) · [构建与签名](BUILD.md) · [安全说明](../SECURITY.md)

安装应用无需执行本文命令。本文用于有权发布本项目、持有完整 Git 副本的维护者。**创建公开仓库后，提交历史和发布文件将对所有人可见。** 不要公开自己的账本、私有部署配置、令牌或签名密钥。

## 1. 准备发布副本

需要 Linux 或 WSL、Git、[GitHub CLI](https://cli.github.com/) 及 sha256sum。已有含 main 分支和 v1.0.0 标签的 Git 副本可直接进入其根目录。使用离线 Git bundle 时进入下载目录，执行以下命令。源码 ZIP 含完整文件，但不保留 Git 历史和标签。

```sh
git clone -b main Youyu-Pocket-v1.0.0.bundle youyu-pocket
cd youyu-pocket
git bundle verify ../Youyu-Pocket-v1.0.0.bundle
git log --oneline --all
git tag --list
git status --short
git ls-files
(cd packages/v1.0.0 && sha256sum -c SHA256SUMS)
```

查看将公开的所有文件及许可证。v1.0.0 的离线包只有一个初始提交。按[构建教程](BUILD.md)复查源码与分发文件。脚本只会推送 main 和 v1.0.0 标签。

## 2. 登录自己的 GitHub

在受信任的终端中运行以下命令。浏览器授权时核对登录身份及授权范围。由于仓库包含 GitHub Actions 工作流，推送需要写入工作流的权限。不要把凭据发到聊天或粘贴进仓库文件。

```sh
gh auth login --hostname github.com --git-protocol https --web --scopes workflow
gh api user --jq .login
```

如果已经使用 GitHub CLI 登录并有相应权限，可以跳过登录。若提示工作流权限不足，检查授权，按需要执行 `gh auth refresh -h github.com -s workflow`。

## 3. 创建一个全新的公开仓库并发布

确认目标是当前账号下尚不存在的 **youyu-pocket**，再把下方 YOUR_GITHUB_LOGIN 换成上一步查到的登录名。此命令会直接公开代码及安装文件。

```sh
bash scripts/publish.sh --public YOUR_GITHUB_LOGIN/youyu-pocket
```

命令检查本地版本、工作区、文件哈希和账号，再创建公开仓库、推送 main 及版本标签并创建 Release。它不改变同名仓库的可见性，也不会强制覆盖远端。成功后，在仓库首页检查截图、教程和下载入口，在 Releases 中检查文件，再看 Actions 中的测试结果。

## 已有空仓库，或发布途中中断

先核对目标仓库的所有者、可见性、默认分支和现有提交。以下命令只适用于自己已经确认的公开空仓库，或本次刚创建且尚未成功推送的仓库。替换登录名。**若已有其他分支、提交或标签，停止并先确认如何保留现有工作。**

```sh
repo=YOUR_GITHUB_LOGIN/youyu-pocket
gh repo view "$repo" --json nameWithOwner,visibility,url
gh auth setup-git --hostname github.com
git remote add github "https://github.com/$repo.git"
git ls-remote github
```

仅在最后一条命令执行成功且无任何输出时继续。

```sh
git push --atomic github refs/heads/main:refs/heads/main refs/tags/v1.0.0:refs/tags/v1.0.0
```

若 main 和标签已推送成功，跳过推送。核对线上的 main、标签指向本地同一提交，并确认尚无同名 Release。以下命令可单独创建发布页。

```sh
gh release create v1.0.0 --repo "$repo" --verify-tag \
  --title "有余记账 v1.0.0" \
  --notes "安卓使用 APK，iPhone 使用 Scriptable。安装与校验请查看仓库中的 docs/INSTALL.md，升级前先导出账本。" \
  packages/v1.0.0/Youyu.apk packages/v1.0.0/Youyu.scriptable \
  packages/v1.0.0/Youyu.js packages/v1.0.0/Youyu-web.zip \
  packages/v1.0.0/SHA256SUMS LICENSE THIRD_PARTY_NOTICES.md
gh release view v1.0.0 --repo "$repo" --json url,assets --jq '.url, .assets[].name'
```

## 后续维护

- 使用原签名密钥发布原地升级，或按[构建说明](BUILD.md)独立签名自己的分支。私钥只在发布者控制的安全环境中使用。
- 版本更新时同步检查 package.json、锁文件、Android 清单、构建校验脚本、发布脚本、文档、CI 引用与更新日志。切勿覆盖已分发的历史版本。
- 需要继续推送时，可将目标仓库添加为名为 github 的远端。离线克隆的 origin 默认指向本地 bundle。

## 通过 GitHub Actions 分发已签名文件

在本仓库中，维护者还可以通过 Actions → Publish tagged packages → Run workflow 发布已经推送的版本。先确认该标签的测试通过，在 main 分支的 docs/releases 下准备以标签命名的 Markdown 说明，例如 [v1.0.0.md](releases/v1.0.0.md)。选择 main，输入已有的版本标签并运行。已经发布的版本不必重复运行。

工作流只从 main 历史中的指定标签提取安装文件和许可证，在上传前核对四个分发文件的 SHA-256，不需要安卓签名私钥。只有手动发布任务申请仓库内容写入权限。Fork 后如需启用，请自行核对仓库名限制、说明中的下载链接和签名证书信息。
