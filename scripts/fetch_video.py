#!/usr/bin/env python3
"""Prepare a lesson folder from a YouTube link: metadata, subtitles with timestamps, and the cover image.

    python3 scripts/fetch_video.py https://www.youtube.com/watch?v=VIDEO_ID [--lang zh-TW]

Creates content/<upload-date>-<video-id>/ with:
  transcript.md   subtitles as "[mm:ss] text" lines (creator-uploaded subtitles first, auto captions as fallback)
  cover.jpg       the video thumbnail, shown as the article cover
  meta.json       title, channel, upload date, duration, chapters
Rename the folder to a readable slug afterwards if you like (update course.json to match).
Needs yt-dlp on PATH. Nothing is downloaded except subtitles and the thumbnail.
"""
import argparse, json, re, subprocess, sys, tempfile, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def ytdlp(*args):
    r = subprocess.run(['yt-dlp', '--no-warnings', *args], capture_output=True, text=True)
    if r.returncode:
        sys.exit('yt-dlp failed: ' + r.stderr.strip()[-500:])
    return r.stdout


def vtt_to_lines(text):
    """WebVTT -> '[mm:ss] text', dropping cue settings, inline tags and the rolling duplicates of auto captions."""
    out, last = [], ''
    for block in re.split(r'\n\s*\n', text):
        m = re.search(r'(\d+):(\d+):(\d+)\.\d+ -->', block)
        if not m:
            continue
        lines = [re.sub(r'<[^>]+>', '', l).strip() for l in block.split('\n')[1:] if '-->' not in l]
        line = ' '.join(l for l in lines if l)
        if not line or line == last:
            continue
        if last and line.startswith(last):
            line = line[len(last):].strip()
        last = ' '.join(l for l in lines if l)
        h, mi, s = int(m[1]), int(m[2]), int(m[3])
        stamp = f'{h}:{mi:02d}:{s:02d}' if h else f'{mi:02d}:{s:02d}'
        if line:
            out.append(f'[{stamp}] {line}  ')
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('url')
    ap.add_argument('--lang', help='subtitle language to prefer, e.g. zh-TW, zh-Hans, en (default: the video language)')
    a = ap.parse_args()
    m = re.search(r'(?:[?&]v=|youtu\.be/|/shorts/|/live/)([\w-]{11})', a.url)
    if not m:
        sys.exit('Not a YouTube video link: ' + a.url)
    vid = m[1]
    url = f'https://www.youtube.com/watch?v={vid}'
    info = json.loads(ytdlp('--skip-download', '--dump-json', url))
    manual, auto = info.get('subtitles') or {}, info.get('automatic_captions') or {}
    wanted = [a.lang] if a.lang else []
    wanted += [info.get('language') or '', 'zh-TW', 'zh-Hant', 'zh-Hans', 'zh', 'en']
    pick = next(((l, 'manual') for l in wanted if l and l in manual), None) or next(((l, 'auto') for l in wanted if l and l in auto), None)
    if not pick:
        sys.exit('No subtitles on this video. Provide a transcript yourself (see AGENTS.md, "No subtitles").')
    lang, kind = pick
    folder = ROOT / 'content' / f'{info["upload_date"][:4]}-{info["upload_date"][4:6]}-{info["upload_date"][6:]}-{vid}'
    folder.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        flag = '--write-subs' if kind == 'manual' else '--write-auto-subs'
        ytdlp('--skip-download', flag, '--sub-langs', lang, '--sub-format', 'vtt', '-o', f'{tmp}/sub', url)
        vtt = next(Path(tmp).glob('*.vtt')).read_text(encoding='utf-8')
    lines = vtt_to_lines(vtt)
    label = 'creator-uploaded subtitles' if kind == 'manual' else 'YouTube auto-generated captions'
    (folder / 'transcript.md').write_text(
        f'---\ntitle: {info["title"]}\ndate: {info["upload_date"][:4]}-{info["upload_date"][4:6]}-{info["upload_date"][6:]}\n'
        f'speaker: {info.get("channel", "")}\nsource: {url}\n---\n\n> {label} ({lang}), unmodified.\n\n' + '\n'.join(lines) + '\n', encoding='utf-8')
    for name in ('maxresdefault', 'hqdefault'):
        try:
            data = urllib.request.urlopen(f'https://i.ytimg.com/vi/{vid}/{name}.jpg', timeout=30).read()
            (folder / 'cover.jpg').write_bytes(data)
            break
        except Exception:
            continue
    meta = {k: info.get(k) for k in ('title', 'channel', 'upload_date', 'duration_string', 'license', 'language')}
    meta['url'] = url
    meta['chapters'] = [{'start': int(c['start_time']), 'title': c['title']} for c in info.get('chapters') or []]
    (folder / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'{folder.relative_to(ROOT)}: {len(lines)} subtitle lines ({label}, {lang}), duration {meta["duration_string"]}, '
          f'{len(meta["chapters"])} chapters, license: {meta["license"] or "standard YouTube license"}')


if __name__ == '__main__':
    main()
