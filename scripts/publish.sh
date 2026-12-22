#!/usr/bin/env bash
# Publish the checked-out release to a NEW public personal repository.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "$#" != 2 || "$1" != "--public" ]]; then
  echo "Usage: bash scripts/publish.sh --public YOUR_GITHUB_LOGIN/youyu-pocket" >&2
  exit 2
fi
target="$2"
tag=v1.0.0
folder="packages/$tag"
[[ -d .git ]] || { echo 'Clone the Git bundle first. See docs/RELEASE.md.' >&2; exit 1; }
[[ "$(git branch --show-current)" == main &&
   "$(git rev-parse HEAD)" == "$(git rev-parse "refs/tags/$tag^{commit}")" &&
   -z "$(git status --porcelain)" ]] || { echo 'Use an unmodified tagged checkout of main.' >&2; exit 1; }
(cd "$folder" && sha256sum -c SHA256SUMS)
export GH_HOST=github.com
account="$(gh api user --jq .login)"
[[ -n "$account" && "$target" == "$account/youyu-pocket" ]] || {
  echo "Expected $account/youyu-pocket for the signed-in GitHub user." >&2
  exit 1
}

# A name collision or failed creation stops here. Never change visibility on an existing repository.
gh repo create "$target" --public --description "有余记账 · 中文离线个人账本，支持 Android、iPhone Scriptable 和 PWA，提供发薪前预算、还款计划与存钱目标。"
url="https://github.com/$target"
git -c credential.helper= -c 'credential.https://github.com.helper=!gh auth git-credential' \
  push --atomic "$url.git" refs/heads/main:refs/heads/main "refs/tags/$tag:refs/tags/$tag"
gh release create "$tag" --repo "$target" --verify-tag --title "有余记账 $tag" \
  --notes "安卓下载 Youyu.apk。iPhone 使用 Scriptable 导入 Youyu.scriptable，Youyu.js 是备用脚本。Youyu-web.zip 可部署为静态网页。更新前请先导出账本。安装与校验见 $url/blob/$tag/docs/INSTALL.md" \
  "$folder/Youyu.apk" "$folder/Youyu.scriptable" "$folder/Youyu.js" \
  "$folder/Youyu-web.zip" "$folder/SHA256SUMS" LICENSE THIRD_PARTY_NOTICES.md
[[ "$(gh api "repos/$target" --jq .visibility)" == public ]]
[[ "$(gh api "repos/$target/commits/main" --jq .sha)" == "$(git rev-parse HEAD)" ]]
gh release view "$tag" --repo "$target" --json url,assets --jq '.url, .assets[].name'
