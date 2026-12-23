<p align="center">
  <a href="https://zlgan-spec.github.io/youtube-to-articles-hub/" target="_blank" rel="noopener">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.png">
      <img alt="YouTube to Articles Hub: YouTube videos become articles with screenshots, a table of contents and reading progress" src=".github/assets/banner-light.png" width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://zlgan-spec.github.io/youtube-to-articles-hub/"><b>Live demo</b></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#add-videos">Add videos</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="README.zh-CN.md">中文</a>
</p>

<p align="center">
  <img alt="MIT license" src="https://img.shields.io/badge/license-MIT-blue.svg">
  <img alt="Static site, no build tools" src="https://img.shields.io/badge/static-no%20dependencies-brightgreen.svg">
  <img alt="Deploys to GitHub Pages" src="https://img.shields.io/badge/deploy-GitHub%20Pages-black.svg">
</p>

Turn any YouTube playlist into a self-paced course you can read. Paste the links, and your coding agent writes one article per video in the speaker's own voice, with screenshots that jump back to the exact moment in the video. Readers get a table of contents, reading progress and a finish line, all in a static page you host for free on GitHub Pages.

## Why

Video is slow to search and hard to skim. An article version lets people skim, search and pick up where they left off, and still jump to the video whenever a screen matters. In the demo, 1 h 53 min of video reads in about 1 h 4 min. This template packages everything that makes those articles good to read, and leaves the content to you.

## Features

- 📝 **Articles, not transcripts**: written in the speaker's first person, sections follow the video's chapters, filler and channel promotion removed, terms glossed where a reader would get stuck. The rules live in [guides/article-style.md](guides/article-style.md) so every article meets the same bar.
- 🎯 **Screenshots that link back**: click a picture to open the video at the moment it explains.
- 📚 **Course layout**: table of contents, three-point TL;DR and section list per article, previous/next.
- 📈 **Reading progress**: tracked as you scroll, per article and overall, with a "mark as complete" button for people who watched instead. Saved in the browser; no accounts, no tracking.
- ▶️ **Watch in place**: the cover plays the original video on the page and remembers where you stopped.
- ➕ **Add videos from the page**: run it locally, paste YouTube links into "Add video", and the articles appear when they are written.
- ✏️ **Edit the contents in place**: drag to reorder, rename or remove an article, right in the sidebar. Changes save at once.
- 🧩 **Extra pages, prompt cards and callouts**: hang extra pages (a tool list, a prompt set, a deeper dive) under an article; they sit under it in the sidebar, folded until you open that article, and don't count toward progress. Prompts get a card with a one-click copy icon, and long ones fold. Callouts mark a lead-in, a reminder or the one thing not to skip.
- 🪜 **Optional levels**: group articles into levels (say, basics → hands-on → advanced) with a heading for each in the sidebar.
- 🔍 **Search**: press `/` or ⌘K to search titles, section headings and article text; results are grouped by article; choosing one opens the article at the matching paragraph with the words marked (Esc clears them).
- 🧭 **Optional reading paths**: ask readers one question (say, how familiar they are with the topic) and give each answer its own required list.
- 🌗 **Light and dark**, mobile layout, keyboard accessible, Chinese or English interface.
- 🪶 **Static and dependency-free**: Python standard library to build, plain HTML/CSS/JS to serve.

## Quick start

You need Python 3.9+, [yt-dlp](https://github.com/yt-dlp/yt-dlp), [ffmpeg](https://ffmpeg.org) and any coding agent (see [Which agent](#which-agent)).

```bash
git clone https://github.com/zlgan-spec/youtube-to-articles-hub.git
cd youtube-to-articles-hub
python3 scripts/serve.py          # open http://localhost:8000
```

To start your own course, click **Use this template** on GitHub (or fork), run it locally, then add your videos and remove the demo ones from the sidebar.

## Add videos

With `scripts/serve.py` running, click **Add video**, paste one or more YouTube links (a playlist works too) and click **Start**. Each video then goes through four stages, shown live in the dialog:

1. fetch subtitles, cover and chapters (`scripts/fetch_video.py`);
2. download the video for screenshots (`scripts/frames.py`);
3. your coding agent takes the screenshots and writes the article, following [AGENTS.md](AGENTS.md) and [guides/article-style.md](guides/article-style.md);
4. check and rebuild (`scripts/check.py`, `scripts/build.py`).

When an article is ready the page reloads and it appears at the end of the contents. Drag it wherever it belongs.

### Which agent

Step 3 works with any coding agent:

| You have | Run |
| --- | --- |
| Claude Code or Codex CLI (logged in) | `python3 scripts/serve.py` (found automatically) |
| Another agent CLI | `python3 scripts/serve.py --agent-cmd "your-agent --prompt {prompt}"` (`{prompt}` is replaced by the instruction) |
| No CLI (Cursor, Windsurf, a chat window, …) | `python3 scripts/serve.py --agent manual`: the dialog shows the instruction with a Copy button; paste it into your agent, and the page continues on its own once the article is written |

Prefer to work in your agent directly? Ask it: *"Following AGENTS.md, add this video: https://youtu.be/…"*.

No subtitles on a video? Bring a transcript with timestamps from any speech-to-text tool (SRT, VTT or `[mm:ss] text`). Pages without a video work too: add an `article.md` without the `video` field.

## Edit the contents

In the local page, hover an article in the sidebar: drag the grip on the left to move it, or click **⋯** to rename or remove it. Every change saves to `course.json` and rebuilds the site immediately. Removed articles move to `content/_trash/`, so nothing is lost.

## Extra pages, prompt cards and callouts

To add an extra page to an article, put `extra-1.md`, `extra-2.md`, … next to its `article.md`:

```yaml
---
title: Practice: write your first skill with two prompts
short: Practice prompts
source: https://…
---
```

`short` (the sidebar label) and `source` (a link to the original material) are optional. The body uses the same Markdown as articles. Extra pages appear under their article in the sidebar and at the end of it under "Further reading"; they have no takeaways and never count toward progress. In the sidebar they stay folded: opening an article unfolds its extra pages, and the chevron after its title folds or unfolds them without leaving the page you are on.

In any article or extra page, a fenced block opened with `` ```prompt <title> `` becomes a prompt card: the icon at the top right copies the prompt, and prompts longer than about 12 lines start folded with a "Show full prompt" button. The title is optional, and placeholders written as `<name>` are tinted.

A quote that opens with one of these markers becomes a callout (the same syntax GitHub uses for alerts):

```markdown
> [!NOTE]
> A lead-in on a grey ground. As the first block of an extra page it sits above the Agenda.

> [!TIP]
> **Tip:** a reminder on a green ground. `[!WARNING]` looks the same.

> [!IMPORTANT]
> **Important:** the one thing not to skip, on an orange ground.
```

A full extra page to copy from (in Chinese): [guides/extra-page-example.md](guides/extra-page-example.md). The demo course has no extra pages; put the file next to an article as `extra-1.md` to see it.

## Configuration

Everything is in `course.json`:

| Key | What it does |
| --- | --- |
| `title`, `brand` | Page title, and the name next to the logo |
| `lang` | Interface language: `zh` or `en` (add your own in `template/strings.json`) |
| `accent` | Brand color, e.g. `#ff0033`; light and dark shades are derived from it |
| `logo` | Optional path to your own logo (SVG or PNG) |
| `addVideo` | `false` hides the "Add video" button |
| `repo` | Your GitHub repository; the online version links to it for forking |
| `lessons` | Reading order: `{ "dir": "content/<lesson>", "short": "<sidebar title>" }` (the local page edits this for you) |
| `levels` | Optional levels: `[{ "id": "basics", "title": "Level 1 · Basics" }, …]`. Give a lesson `"level": "basics"` and the sidebar groups it under that heading; the article header shows the level too |
| `paths` | Optional reading paths, see below |

```json
"paths": {
  "question": "How familiar are you with Agent Skills?",
  "options": [
    { "id": "new", "label": "Just getting started", "required": "all" },
    { "id": "used", "label": "I already use them", "required": [4, 5] }
  ]
}
```

`required` lists article numbers (1-based) or level ids, e.g. `["advanced"]`; level ids keep a path right when articles are added or reordered. Articles outside a reader's path are marked optional and don't count toward progress. How to choose levels and paths: [guides/levels.md](guides/levels.md).

## Deploy to GitHub Pages

The build writes the site to `docs/`. The online version is read-only: adding and editing happen locally. Commit `docs/`, then on GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `docs`**. The site appears at `https://<you>.github.io/<repo>/`. Rebuild and commit `docs/` whenever you change content.

## Repository layout

```
course.json            the course: title, color, lesson order
content/<lesson>/      article.md, transcript.md, cover.jpg, figures/, optional extra-<n>.md
template/              page HTML, CSS, JS and interface strings
scripts/               serve (local app), fetch_video, frames, check, build, test-page
guides/                article style, levels and reading paths
AGENTS.md              instructions for coding agents
docs/                  built site (what GitHub Pages serves)
```

## Content and credits

The demo course adapts five videos by [Gary Chen](https://www.youtube.com/@garychenai) into Chinese articles. Each article links to its original video, names the speaker and says it is an adaptation; the videos and their ideas belong to their creator. If you are a rights holder and want something changed or removed, please open an issue.

When you build your own course, adapt only videos you are allowed to: your own, ones licensed for reuse (YouTube marks Creative Commons videos; `fetch_video.py` prints the license), or with the creator's permission.

Code is [MIT](LICENSE).
