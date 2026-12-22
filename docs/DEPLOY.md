# 部署静态网页版与主屏幕应用

[返回首页](../README.md) · [源码构建](BUILD.md) · [备份与换机](BACKUP.md)

安卓 APK 和 iPhone 的 Scriptable 脚本直接在设备上运行。只有需要浏览器访问或安装 PWA 时才需要部署本页内容。托管方只需提供静态文件。这个开源版本没有账号服务、云端数据库、自动同步或服务端备份。

## 方案一 · 直接部署发布包

1. 下载 [Youyu-web.zip](../packages/v1.0.0/Youyu-web.zip?raw=1)，按[校验说明](INSTALL.md)检查文件。
2. 在静态托管平台新建一个站点，使用独立 HTTPS 源。若已有托管服务，把解压后的文件复制到该站点的公开根目录。只上传压缩包中的静态文件。
3. 第一层应直接看到 index.html，同时还有 app.js、style.css、sw.js、manifest.webmanifest、两个 SVG 和三个 PNG。不要再套一层目录。
4. 访问站点首页，先试记一笔。刷新后检查数据是否还在，然后在「更多 → 设置与备份」检查离线资源状态。

资源、服务工作线程和应用清单使用以 / 开头的绝对路径，适合部署在 `https://ledger.example.org/`。普通 GitHub Pages 项目地址带有仓库子路径，直接放在那里会找不到资源。可以使用独立域名或根路径站点。

## 方案二 · 自己构建

将仓库复制到开发环境并进入仓库根目录。安装 Node.js 24 和 npm。

```sh
npm ci
npm test
npm run build
```

把生成的 `dist/` **里面的文件**发布到站点根目录。自动构建平台的配置如下。

| 设置 | 值 |
| --- | --- |
| 根目录 | 仓库根目录 |
| Node.js | 24 |
| 构建命令 | `npm ci && npm run build` |
| 发布目录 | `dist` |
| 服务器密钥 | 不需要 |

本机预览可运行 `npm start` 并访问 `http://127.0.0.1:4170/`，按 Ctrl+C 停止。在同一终端使用 `PORT=4171 npm start` 可以临时更换端口。端口不同，浏览器会给出不同存储空间。手机上的 127.0.0.1 指手机自身。本机预览不会把项目开放到公网。

## 使用已有 Caddy 服务器

以已配置域名解析、Caddy 和 HTTPS 的 Linux 服务器为例。先准备专用目录 /srv/youyu，确保 Caddy 进程能读取。将静态文件放入该目录，绝不能把服务器的私钥、账本 JSON 或整个仓库放在公开目录里。

```sh
unzip packages/v1.0.0/Youyu-web.zip -d /srv/youyu
```

将以下站点块加入现有 Caddyfile，域名换成自己的。不要覆盖其他站点配置。

```caddyfile
ledger.example.org {
    root * /srv/youyu
    encode zstd gzip
    header Cache-Control "no-cache"
    header X-Content-Type-Options "nosniff"
    header Referrer-Policy "no-referrer"
    header Content-Security-Policy "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
    file_server
}
```

在使用 systemd 和默认配置路径的主机上，用具备权限的账户先检查再加载。部署在中国大陆时应同时核对当地接入和备案要求。

```sh
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
systemctl reload caddy
```

## 在手机上验收

1. 验证首页、/app.js 与 /sw.js 都返回 200。脚本应返回 JavaScript 类型，不能把 404 或登录 HTML 当作脚本返回。HTTPS 证书必须可信。
2. iPhone 用 Safari 点「分享 → 添加到主屏幕」。安卓在浏览器菜单选择「安装应用」或「添加到主屏幕」。具体文案因系统而异。
3. 先从主屏幕图标打开，再开始记真实数据。iOS 的浏览器与主屏幕可能使用不同存储。联网等待「设置与备份」中显示离线资源就绪。
4. 用虚构账目验证一次保存、退出、重新打开。再切换到飞行模式试开和试记，最后恢复网络并核对数据。测试完删除虚构记录或使用专门的测试域名。
5. 在第二台设备打开同一网址，默认会看到自己的本地数据。需要迁移时请执行[备份与恢复](BACKUP.md)。

## 更新与回滚

- 先导出独立备份并保持域名、协议和端口不变。用新构建整体替换静态文件。避免让不同版本的 HTML、脚本和样式混用。
- 资源内容变化后，构建会生成新的 Service Worker 缓存名。关闭该站点的所有标签页和已安装应用，在联网状态下重新打开，让等待中的版本接管。
- 需要回滚时恢复之前完整的静态文件，再重新打开。回滚页面不会恢复旧数据。不要为解决更新问题直接清除网站数据。
- 仅在自己信任的站点录入财务信息。能修改站点脚本的管理员也能影响该域名下本地数据的安全。托管商可能记录访问 IP 等常规日志。
