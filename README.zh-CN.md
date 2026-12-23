<p align="center">
  <a href="https://zlgan-spec.github.io/youtube-to-articles-hub/" target="_blank" rel="noopener">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.png">
      <img alt="YouTube to Articles Hub：把 YouTube 视频变成带截图、目录和阅读进度的文章" src=".github/assets/banner-light.png" width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://zlgan-spec.github.io/youtube-to-articles-hub/"><b>在线示例</b></a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#添加视频">添加视频</a> ·
  <a href="#配置">配置</a> ·
  <a href="README.md">English</a>
</p>

把任意一组 YouTube 视频变成可以自己按进度读完的文章合集。贴上链接，你的 AI 编程助手会为每个视频写一篇文章：用讲者的第一人称，配上截图，点图就跳回视频里讲这张图的那一刻。读者有课程目录、阅读进度和读完提示。整个站是静态页面，用 GitHub Pages 免费托管。

## 为什么做这个

视频不好搜，也不好跳着看。整理成文章，可以跳读、搜索、接着上次的位置读，遇到需要看画面的地方再点回视频，示例里 5 个视频共 1 小时 53 分钟，文章读完约 1 小时 4 分钟。这个模板把让文章好读的做法都封装好了，内容换成你自己的就行。

## 功能

- 📝 **是文章，不是逐字稿**：讲者第一人称，章节跟视频走，去掉口水话和频道推广，读者会卡住的说法在第一次出现时加短括号解释。写法规则在 [guides/article-style.md](guides/article-style.md)，每篇都按同一个标准写。
- 🎯 **截图能跳回视频**：点文中配图，直接打开视频的对应时间点。
- 📚 **课程式排版**：课程目录，每篇有三条 TL;DR 和章节列表，上一篇 / 下一篇。
- 📈 **阅读进度**：滚动时自动记录每篇和总体进度；看过视频的人可以直接「标为已完成」。进度只存在浏览器里，不用登录，不做统计。
- ▶️ **页内播放**：点封面在页面里播放原视频，记住看到哪里。
- ➕ **在页面上添加视频**：在本地运行，点「添加视频」贴上 YouTube 链接，文章写好后自动出现在目录里。
- ✏️ **直接在目录里编辑**：拖动调整顺序，重命名或删除文章，改完立刻保存。
- 🧩 **拓展子页、提示词卡和提示框**：给一篇文章挂拓展子页（工具清单、提示词合集、进阶内容），目录里收在这篇下面，打开这篇才展开，不计入阅读进度。提示词放进卡片，右上角一键复制，长的自动折叠。提示框用来放导读、提醒和不能跳过的那一条。
- 🪜 **可选的级别**：把文章分成几级（比如入门 → 上手 → 进阶），目录里每级一个标题。
- 🔍 **搜索**：按 `/` 或 ⌘K，搜标题、小节标题和正文；结果按文章分组；点一条就打开那篇文章、停在命中的那一段，并标出关键词（按 Esc 清掉）。
- 🧭 **可选的阅读路线**：开头问读者一个问题（比如对这个主题熟不熟），每个选项有自己的必读篇目。
- 🌗 亮色 / 暗色、手机版、键盘可用，界面可选中文或英文。
- 🪶 **纯静态、零依赖**：构建只用 Python 标准库，页面是原生 HTML / CSS / JS。

## 快速开始

需要 Python 3.9+、[yt-dlp](https://github.com/yt-dlp/yt-dlp)、[ffmpeg](https://ffmpeg.org)，以及任意一个 AI 编程助手（见[用哪个 AI](#用哪个-ai)）。

```bash
git clone https://github.com/zlgan-spec/youtube-to-articles-hub.git
cd youtube-to-articles-hub
python3 scripts/serve.py          # 打开 http://localhost:8000
```

做自己的合集：在 GitHub 上点 **Use this template**（或 fork），在本地运行，加上自己的视频，再从目录里删掉示例文章。

## 添加视频

运行 `scripts/serve.py` 后，点 **添加视频**，贴上一个或多个 YouTube 链接（也可以是播放列表），点 **开始添加**。每个视频会依次经过下面四步，进度实时显示在弹窗里：

1. 拉字幕、封面和章节（`scripts/fetch_video.py`）；
2. 下载视频用来截图（`scripts/frames.py`）；
3. AI 编程助手按 [AGENTS.md](AGENTS.md) 和 [guides/article-style.md](guides/article-style.md) 截图、写文章；
4. 检查并重新构建（`scripts/check.py`、`scripts/build.py`）。

文章写好后页面会自动刷新，新文章出现在目录最后，再拖到合适的位置即可。

### 用哪个 AI

第 3 步支持任意 AI 编程助手：

| 你有什么 | 怎么运行 |
| --- | --- |
| 已登录的 Claude Code 或 Codex 命令行 | `python3 scripts/serve.py`（自动识别） |
| 其他 AI 命令行工具 | `python3 scripts/serve.py --agent-cmd "你的工具 --prompt {prompt}"`（`{prompt}` 会替换成指令） |
| 没有命令行（Cursor、Windsurf、网页聊天等） | `python3 scripts/serve.py --agent manual`：弹窗里会显示指令和复制按钮，贴给你的 AI，文章写好后页面自动继续 |

也可以直接在 AI 编程助手里说：*「请按 AGENTS.md 把这个视频加进课程：https://youtu.be/…」*。

视频没有字幕：用任意语音转文字工具导出带时间戳的逐字稿（SRT、VTT 或 `[mm:ss] 文字`），交给 AI 即可。不配视频的页面也可以：写一篇不带 `video` 字段的 `article.md`。

## 编辑目录

在本地页面里，鼠标移到目录里的一篇上：拖左边的把手调整顺序，或者点 **⋯** 重命名、删除。每次改动都会立刻写进 `course.json` 并重新构建。删除的文章会移到 `content/_trash/`，不会丢。

## 拓展子页、提示词卡和提示框

给一篇文章加拓展子页：在它的 `article.md` 旁边放 `extra-1.md`、`extra-2.md`……

```yaml
---
title: 练习：用两段 Prompt 写出并体检你的第一个 Skill
short: 练习 Prompt
source: https://…
---
```

`short`（目录里显示的名字）和 `source`（原始材料的链接）可以不写。正文写法和文章一样。子页会出现在目录里那篇文章下面，也会列在文章末尾的「拓展阅读」里；子页没有 TL;DR，也不计入阅读进度。目录里的子页默认收起：打开一篇文章时展开它的子页，点标题后面的箭头可以展开或收起，不会离开正在看的页面。

在文章或子页里，用 `` ```prompt 标题 `` 开头的代码块会变成提示词卡：右上角的图标一键复制，超过约 12 行的默认折叠，带「展开完整提示词」按钮。标题可以不写；写成 `<名字>` 的占位符会换一个颜色。

以下面这几个标记开头的引用会变成提示框（和 GitHub 的 alert 写法一样）：

```markdown
> [!NOTE]
> 导读，灰底。放在子页最开头时，会排在 Agenda 上面。

> [!TIP]
> **提示：** 提醒，绿底。`[!WARNING]` 是同一个样子。

> [!IMPORTANT]
> **重要：** 不能跳过的那一条，橙底。
```

一份完整的子页示例：[guides/extra-page-example.md](guides/extra-page-example.md)。demo 课程里没有放子页，把这个文件放到某篇文章旁边、改名 `extra-1.md` 就能看到效果。

## 配置

都在 `course.json` 里：

| 字段 | 作用 |
| --- | --- |
| `title`、`brand` | 页面标题，和 logo 旁边的名字 |
| `lang` | 界面语言：`zh` 或 `en`（其他语言加在 `template/strings.json`） |
| `accent` | 品牌色，如 `#ff0033`；亮色和暗色的深浅自动推算 |
| `logo` | 可选，换成自己的 logo（SVG 或 PNG） |
| `addVideo` | 设成 `false` 隐藏「添加视频」按钮 |
| `repo` | 你的 GitHub 仓库；在线版会链接到这里，方便别人 fork |
| `lessons` | 阅读顺序：`{ "dir": "content/<文章目录>", "short": "<目录里的短标题>" }` |
| `levels` | 可选的级别：`[{ "id": "basics", "title": "入门 · 先弄懂概念" }, …]`。给文章加上 `"level": "basics"`，目录就按级别分组显示标题，文章头部也标出级别 |
| `paths` | 可选的阅读路线，见下 |

```json
"paths": {
  "question": "你对 Agent Skill 熟悉吗？",
  "options": [
    { "id": "new", "label": "刚开始了解", "required": "all" },
    { "id": "used", "label": "已经在用", "required": [4, 5] }
  ]
}
```

`required` 写必读文章的序号（从 1 开始），也可以写级别 id，比如 `["deeper"]`；写级别的好处是以后加文章、调顺序，路线不用跟着改。不在读者路线里的文章标为选读，不计入总进度。怎么分级、怎么定路线，见 [guides/levels.md](guides/levels.md)。

## 部署到 GitHub Pages

构建结果在 `docs/`。在线版只能阅读，添加和编辑都在本地做。提交 `docs/` 后在 GitHub 上打开 **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `docs`**，网址是 `https://<你的账号>.github.io/<仓库名>/`。每次改了内容，重新构建并提交 `docs/`。

## 内容与致谢

示例合集把 [Gary Chen](https://www.youtube.com/@garychenai) 的 5 个视频整理成了中文文章。每篇都链接原视频、写明讲者，并注明是整理改写；视频和其中的观点属于原作者。如果你是权利人，希望修改或下架，请提 issue。

做自己的合集时，只整理你有权改编的视频：自己的视频、允许再利用的视频（YouTube 会标注 Creative Commons，`fetch_video.py` 会打印授权方式），或者已经取得作者同意的。

代码采用 [MIT](LICENSE) 许可。
