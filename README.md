# GitHub Desktop 简体中文汉化（Windows）

把 GitHub Desktop for Windows 的界面文案改成简体中文。不修改安装包、不注入进程，直接替换它自己解包出来的前端 bundle 里的英文字符串。

- 目标版本：**GitHub Desktop 3.7.2（Windows）**，原理同样适用于其他 Squirrel 安装的版本
- 覆盖度（v3.7.2 实测）：`renderer.js` 界面文案 1347 条，已译 **1264 条（94%）**；`main.js` 116 条，已译 **102 条（88%）**；词典 **1798 条**
- 只动显示文案，不动日期格式、API 常量、git 命令参数、状态机字符串

## 快速开始

```powershell
git clone https://github.com/WANG-ctrl-beep/GitHubDesktop-zh.git
cd GitHubDesktop-zh
npm install            # 只为装 acorn / acorn-walk
powershell -ExecutionPolicy Bypass -File .\apply-all.ps1
```

脚本会自动找到 `%LOCALAPPDATA%\GitHubDesktop\app-<版本>\resources\app`，把原文件备份到 `backup\`，再打补丁并做语法校验。启动 GitHub Desktop 即可看到中文界面。

**还原英文**：

```powershell
powershell -ExecutionPolicy Bypass -File .\restore.ps1
```

**GitHub Desktop 自动更新之后**（新版本会生成新的 `app-x.y.z` 目录）：重跑一次 `apply-all.ps1` 就行，脚本检测到原版哈希变化会自动更新备份。

## 为什么能这么改

GitHub Desktop 的 Windows 版是 Squirrel 布局，`resources\` 下**没有 `app.asar`**，而是解包后的普通文件：

```
%LOCALAPPDATA%\GitHubDesktop\app-3.7.2\resources\app\
├── renderer.js   (4 MB，渲染进程 bundle，界面文案主体)
├── main.js       (235 KB，主进程 + Electron 菜单模板)
├── index.html
└── renderer.css
```

Electron 直接执行这两个 bundle，所以改里面的字符串字面量就等于改界面语言。

## 实现思路

### 1. 用 AST 定位，而不是全局搜索替换

`apply.js` 用 [acorn](https://github.com/acornjs/acorn) 把 4 MB 的 bundle 解析成 AST，只在**确定是 UI 文案的位置**替换字符串：

| 位置 | 说明 |
| --- | --- |
| `createElement(...)` / `jsx(...)` / `jsxs(...)` 的第 1 个及以后参数 | JSX 子节点文本 |
| 对象属性且键名属于 UI 键集合 | `label` / `title` / `description` / `placeholder` / `aria-label` / `okButtonText` / `cancelButtonText` / `summaryText` … |
| JSX 属性 | `title` / `aria-label` / `placeholder` / `alt` |
| `return`、三元、逻辑表达式里的多词句子 | 需通过 `isLabelish` 过滤（长度、含空格、字母开头），避免把 `"push"` 这类状态码翻掉 |
| 任意函数调用的第 1 个及以后参数且是「像句子的串」 | 例如 `renderButtonGroupButton(icon, "Create a tutorial repository…")` |

### 2. 词典

`dict.json` 是 `英文原文 → 中文译文` 的映射（1798 条）。补词流程：

```powershell
node extract.js <renderer.js> dict.json todo.txt 900   # 导出未翻译的 UI 串
# ...把译文写进新 dict 文件...
node merge.js dictNew.json                              # 合并进 dict.json（会自动去 BOM）
powershell -ExecutionPolicy Bypass -File .\apply-all.ps1
```

注意：写成 UTF-8 **带 BOM** 的 JSON 会让 `JSON.parse` 报 `Unexpected token '﻿'`，所以统一走 `merge.js`。

### 3. 词典覆盖不到的三类位置

`apply.js` 只处理完整的字符串字面量。以下情况用独立脚本做精确结构替换，**每条都断言「原片段在文件里唯一出现」，找不到就跳过并打印，绝不盲改**：

| 脚本 | 处理什么 |
| --- | --- |
| `patch-tpl.js` | 带插值的模板字符串（`` `Fetch ${e}` `` → `` `获取 ${e}` ``）、`one/other` 复数词表、赋值默认值 `m="Current branch"` |
| `patch-tpl2.js` | 工具栏按钮模板（`` `Pull ${e}` ``、`` `Push ${t.name}` ``） |
| `patch-tpl3.js` | 相对时间：date-fns 的 `i+" ago"` 后缀 → `i+"前"`，`Intl.RelativeTimeFormat("en-US")` → `"zh-CN"` |

### 4. 审计：不靠点界面抽查

```powershell
node audit.js <renderer.js>      # 按位置分类统计「已译 / 未译」，写出 audit.txt
node stat2.js <renderer.js> 30   # 单独统计模板串、复数词表、赋值默认值
node rest3.js                    # 列出剩余未译项的原文
```

v3.7.2 的剩余项（83 + 14 条）逐条核对过，构成如下：

- 内部错误 `message`：`sessionFs.writeFileBytes content exceeds the binary write limit`、`SQLite transactions are not supported by this provider`
- `className` 串：`small-button button-group-item`、`copilot-changes-diff-subheader expanded`
- Windows 注册表路径：`Software\Microsoft\Windows\CurrentVersion\App Paths\pwsh.exe`
- Copilot 发给模型的内部指令：`This turn MUST provide a fresh message for ALL selected changes…`（翻译会让 Copilot 行为异常）
- 品牌与格式串：`GitHub Desktop`、`GitHub Copilot`、`Git LFS`、`MMM d, yyyy`、`h:mm aaa`、`:tada:`
- 无插值碎片：`"The "`、`" on"`、`" to '"` —— 打包器把句子拆碎了，中文语序无法还原

## 已知问题

**从某些终端启动时窗口不出现**：如果终端注入了 `ELECTRON_RUN_AS_NODE=1`，Electron 会以 Node 模式运行，不加载界面、进程以退出码 0 静默退出、日志无任何记录。这与汉化无关（原版同样如此），清除该环境变量即可：

```powershell
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
```

**部分位置读起来有翻译腔**：React 打包后长句被拆成独立片段（`"You have "` + 数字 + `" changes"`），只能逐片翻译，语序无法完全还原。作者已尽量选择不破坏语序的译法，个别地方仍会中英混排。

**GitHub API / git 命令返回的报错原文不译**：那些文本由服务端或 git 生成，不在前端 bundle 里。

**登录窗口（Connect to GitHub / Sign in with your browser）改不了**：这个窗口渲染的是 `github.com` 远端返回的 OAuth 授权页，不是本地 HTML。核对过：`Connect to GitHub`、`Sign in with your browser`、`Browser/Device`、`Don't have an account?` 这些字符串在 `resources\app` 的全部文件里一条都搜不到。想让它显示中文，去 GitHub 网页 Settings → Appearance → Language 把账号语言设成简体中文，该页面会跟随；登录只需一次，之后不再出现。

**主题与缩略图等图片资源不译**：`static\` 下的 SVG/PNG 里的文字是矢量路径，改需重绘。

## 免责声明

本项目为**非官方**汉化补丁，与 GitHub, Inc. 无关。

- 本仓库**不包含** GitHub Desktop 的任何原始代码或二进制文件，只包含脚本和译文
- 译文仅用于个人学习与研究，GitHub Desktop 及其商标、界面设计的版权归 GitHub, Inc. 所有
- 修改的是本地安装目录里的文件，请自行留好 `backup\` 以便还原

## License

脚本以 MIT 协议发布，见 [LICENSE](LICENSE)。
