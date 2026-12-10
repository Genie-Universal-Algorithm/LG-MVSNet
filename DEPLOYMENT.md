# GitHub Pages 项目主页部署指南

本指南记录 LG-MVSNet 网站的实际发布过程，也可用于后续更新或部署其他静态项目主页。

## 1. 本项目的发布配置

| 项目        | 配置                                                   |
| ----------- | ------------------------------------------------------ |
| 本地目录    | `/Users/agiuser/Files/HomePages/LG-MVSNet`           |
| GitHub 仓库 | https://github.com/Genie-Universal-Algorithm/LG-MVSNet |
| 项目主页    | https://genie-universal-algorithm.github.io/LG-MVSNet/ |
| 发布来源    | `main` 分支，仓库根目录 `/`                        |
| 发布方式    | GitHub Pages：Deploy from a branch                     |

网站由 HTML、CSS、JavaScript、图片和 PDF 构成，不需要安装前端依赖或执行打包命令。根目录保留 `.nojekyll`，使 Pages 直接发布静态文件。

## 2. 安装工具并登录 GitHub

在 Mac 上按 `⌘ + 空格`，搜索“终端”并打开。以下安装命令适用于已安装 Homebrew 的 Mac：

```bash
brew install gh
gh auth login --hostname github.com --web --git-protocol https
```

按照提示选择浏览器登录；如询问是否让 Git 使用 GitHub 凭据，选择 Yes。复制终端提供的一次性验证码，按 Enter 打开浏览器，登录有目标仓库权限的账号，输入验证码并完成授权。

检查登录状态，并配置 Git 使用该凭据：

```bash
gh auth status
gh auth setup-git
```

推送需要仓库写入权限，启用 Pages 需要仓库管理权限。不要将 Token 或验证码写入文档、代码或聊天记录。

## 3. 发布前检查

```bash
cd /Users/agiuser/Files/HomePages/LG-MVSNet
git status --short
git remote -v
git branch -vv
```

本项目应将 `origin` 指向：

```text
https://github.com/Genie-Universal-Algorithm/LG-MVSNet.git
```

检查 JavaScript 语法（需要 Node.js）：

```bash
node --check main.js
node --check i18n.js
node --check site-config.js
node --check data/results.js
```

还需要检查 HTML 引用的 CSS、脚本、图片、PDF 是否存在。项目站点有 `/LG-MVSNet/` 路径前缀，站内资源建议使用 `assets/...` 等相对路径；`/assets/...` 会指向域名根目录。

如需本地浏览，在项目根目录运行：

```bash
python3 -m http.server 8000
```

浏览器打开 http://localhost:8000/ ，检查页面、中英文切换、表格、图库和 PDF 链接。完成后在终端按 Ctrl+C 停止服务。

## 4. 将网站推送到 GitHub

本项目已经初始化 Git 并配置远程仓库，只需推送：

```bash
git push -u origin main
```

如果复用于新项目：先在 GitHub 创建目标仓库，再在本地目录初始化、提交并配置 `origin`。若远程仓库已有提交，应先拉取并检查差异，不要直接强制推送覆盖。

## 5. 启用 GitHub Pages

可以通过网页操作：进入仓库 → Settings → Pages，选择：

- Source：Deploy from a branch
- Branch：`main`
- Folder：`/(root)`

点击 Save。也可以使用 GitHub CLI 首次创建 Pages 配置：

```bash
gh api --method POST repos/Genie-Universal-Algorithm/LG-MVSNet/pages \
  -f 'source[branch]=main' \
  -f 'source[path]=/'
```

该 POST 命令仅用于首次启用。已经启用的项目无需重复执行；如需修改已有配置，使用网页设置或将方法改为 `PUT`。

将仓库 About 中的网站链接设置为主页地址：

```bash
gh api --method PATCH repos/Genie-Universal-Algorithm/LG-MVSNet \
  -f homepage=https://genie-universal-algorithm.github.io/LG-MVSNet/
```

## 6. 等待部署并验证

查看 Pages 配置与部署状态：

```bash
gh api repos/Genie-Universal-Algorithm/LG-MVSNet/pages \
  --jq '{status,html_url,https_enforced,source}'

gh run list --repo Genie-Universal-Algorithm/LG-MVSNet --limit 5
```

从输出中找到本次 `pages build and deployment` 的运行 ID，再运行下面的命令，将 `RUN_ID` 替换为实际数字：

```bash
gh run watch RUN_ID --repo Genie-Universal-Algorithm/LG-MVSNet --exit-status
```

首次发布需要等待构建和部署完成。浏览器访问主页，并检查关键资源：

```bash
curl -I https://genie-universal-algorithm.github.io/LG-MVSNet/
curl -I https://genie-universal-algorithm.github.io/LG-MVSNet/style.css
curl -I https://genie-universal-algorithm.github.io/LG-MVSNet/downloads/paper.pdf
```

正常情况下返回 HTTP 200。构建成功并不等于所有交互正常，仍应在浏览器中检查语言切换、图片展示和下载链接。

## 7. 后续更新的常用步骤

Pages 已经配置好，日常修改后只需提交并推送，无需重复登录或启用 Pages：

```bash
cd /Users/agiuser/Files/HomePages/LG-MVSNet
git status --short
git diff

# 按实际修改列出需要提交的文件，避免误提交其他本地内容。
git add index.html style.css
git commit -m "Update project website"
git push origin main
```

推送后会自动触发 Pages 发布，按照上一节检查部署结果。上面的 `git add` 文件列表只是示例，应按本次修改调整。

如果为其他项目复用网站，记得更新 Git 远程地址、README、`site-config.js`、HTML 中的 canonical、Open Graph、论文 URL 和 GitHub 链接。

## 8. 本次遇到的异常及备用方案

### 缺少 GitHub 凭据

首次检查时没有可用的 GitHub 登录凭据，无法推送及启用 Pages。安装 `gh`，通过浏览器完成 `gh auth login` 后解决。查看公开仓库成功不代表具备写入权限。

### Git 推送异常终止（Killed: 9 / 退出码 137）

本次系统 Git 和新安装的 Homebrew Git 都在 HTTPS 推送过程中异常终止。没有确认根因；更换 Git 版本未解决，最终使用 Python 的 Dulwich 客户端成功推送了相同的 Git 提交。

常规 `git push` 能工作时，不需要使用以下备用方案。仅在出现同类异常、且确认凭据及权限正常后使用：

```bash
python3 -m venv /tmp/lg-mvsnet-publish-venv
/tmp/lg-mvsnet-publish-venv/bin/pip install dulwich

cd /Users/agiuser/Files/HomePages/LG-MVSNet
/tmp/lg-mvsnet-publish-venv/bin/python - <<'PY'
import subprocess
from dulwich import porcelain

token = subprocess.check_output(['gh', 'auth', 'token'], text=True).strip()
porcelain.push(
    '.',
    'https://github.com/Genie-Universal-Algorithm/LG-MVSNet.git',
    b'refs/heads/main:refs/heads/main',
    username='x-access-token',
    password=token,
)
print('Push completed')
PY
```

此方式从已登录的 `gh` 获取凭据，不需要手动复制 Token，也没有启用强制推送。使用备用客户端后，如本地远程跟踪分支未更新，可在普通 Git 恢复后执行 `git fetch origin`。

### 主页返回 404

先检查仓库中是否已有 `main` 分支、Pages 是否启用、来源是否为 `main` 与 `/`，以及 Actions 部署是否完成。Pages 尚未启用或首次部署尚未完成时，本次主页返回过 404。

### GitHub API 返回 403

本次未认证的 API 请求曾触发公共 IP 的速率限制。登录后使用 `gh api` 可通过已认证身份调用。403 也可能来自权限或组织授权限制，应根据响应内容判断。

## 9. 本次完成结果

- 网站的 114 个文件已推送到 `main`，包含 36 张场景重建图。
- 已启用 Pages，来源为 `main` 分支根目录，并启用 HTTPS。
- 已设置仓库主页链接。
- Pages 构建和部署成功。
- 已验证主页、CSS、主要 JavaScript、代表性图片、方法图及论文 PDF 返回 HTTP 200。

发布验证针对上述资源的可访问性和本地语法、路径检查，未进行完整浏览器交互自动化测试。
