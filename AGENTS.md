# Working in this repository

This repo turns YouTube videos into a self-paced reading course: one article per video, screenshots that jump back to the moment in the video, a table of contents and reading progress. Any coding agent (Claude Code, Codex, Cursor, …) can do the whole job by following this file.

## What "done" means

A request like "add these videos" is done when, for every video:

- `content/<lesson>/` holds `article.md`, `transcript.md`, `cover.jpg` and `figures/`;
- the lesson is listed in `course.json` in the right place;
- `python3 scripts/check.py` prints `✓` and `python3 scripts/build.py` finishes without errors;
- the article meets every rule in [guides/article-style.md](guides/article-style.md), and you have cold-read it once as someone who never saw the video;
- you report: lessons added, figure count and read time per article (the build prints them), and anything you could not verify.

Never push, publish or deploy unless the user asks for it in this conversation.

Most people add videos from the local page (`python3 scripts/serve.py`). It runs step 1, the video download and step 5 itself, then hands you an instruction for screenshots and writing (headless, or pasted by the user in manual mode). In that case do not edit `course.json`; the server adds the lesson once `scripts/check.py --lesson <folder>` passes.

## Where to start

| The user gives you | Start at |
| --- | --- |
| One or more video links (often pasted from the page's "Add video" dialog) | Step 1 |
| A playlist link | `yt-dlp --flat-playlist --print url <playlist>`, confirm the list with the user, then step 1 for each video |
| A video without subtitles, plus a transcript file they made (e.g. exported from a transcription tool) | Step 1 with `--lang` skipped; save their transcript as `transcript.md` in `[mm:ss] text` lines |
| A topic page they want to write by hand (no video) | Create `content/<slug>/article.md` without `video`, add it to `course.json`, steps 4–5 |
| "Change the look / title / color / required reading" | `course.json` only; see README "Configuration" |
| "Split the course into levels" or "add a reading path" | [guides/levels.md](guides/levels.md), then `course.json` |
| Extra material for one article (a tool list, a prompt set, a deeper dive) | `content/<lesson>/extra-<n>.md` with `title` (and optional `short`, `source`) in front matter, prompts in `` ```prompt <title> `` blocks, callouts as `> [!NOTE]` / `> [!TIP]` / `> [!IMPORTANT]` quotes; README "Extra pages, prompt cards and callouts" and the example in `guides/extra-page-example.md`, then step 5's commands. Do not touch `course.json` |

## Steps

**1. Fetch.** `python3 scripts/fetch_video.py <url>` creates `content/<date>-<id>/` with `transcript.md`, `cover.jpg` and `meta.json` (title, channel, duration, chapters, license). Rename the folder to `<date>-<short-english-slug>`.
Done when the transcript has timestamps and you have read `meta.json`. If `license` is not Creative Commons, tell the user the article is an adaptation of someone else's work and let them decide; they own that call.

**2. Plan.** Read the whole transcript. Sections follow the video's chapters (`meta.json`) or, without chapters, the speaker's own structure. List figure spots: places where a reader of text alone would get stuck (a framework, a screen being demonstrated, a diagram, numbers over time).
Done when you have a section list and a figure list with approximate times.

**3. Screenshots.** Pick exact seconds cheaply with a contact sheet, then take the final frames:

```bash
python3 scripts/frames.py <url> --scan 02:00 03:30 --step 10 -o /tmp/scan --sheet   # look at /tmp/scan/sheet.jpg
python3 scripts/frames.py <url> -t 02:24 -t 03:05 -o content/<lesson>/figures          # add --crop W:H:X:Y to drop burned-in subtitles
```

Done when every planned spot has a frame and unused frames are deleted.

**4. Write `article.md`** in the course language (`course.json` → `lang`), following [guides/article-style.md](guides/article-style.md). Front matter:

```yaml
---
title: <faithful to the video title, in the course language>
speaker: <name as the speaker introduces themselves>
date: <upload date, YYYY-MM-DD>
video: https://www.youtube.com/watch?v=<id>
duration: <mm:ss from meta.json>
takeaways:
  - <three concrete one-sentence takeaways>
  - …
  - …
---
```

Done when the article reads end to end without the video.

**5. Register and check.** Add `{ "dir": "content/<lesson>", "short": "<sidebar title, ≤ 20 characters>" }` to `course.json` (order = reading order, simple to advanced; if `course.json` has `levels`, add `"level": "<id>"` and keep each level's articles together), then:

```bash
python3 scripts/check.py && python3 scripts/build.py && node scripts/test-page.cjs
```

Fix everything they report, then cold-read: read the article as a newcomer and add a short parenthetical where a term is used before it is explained. Done when all three commands pass.

To preview: `python3 -m http.server 8000 --directory docs`, open http://localhost:8000.

## No subtitles

`fetch_video.py` stops if a video has no subtitles. Ask the user for a transcript with timestamps. Any speech-to-text tool works if it exports timestamps (SRT, VTT or `[mm:ss] text` lines); convert it to `transcript.md`. Speech-to-text gets names and terms wrong: check them against what is shown on screen.
