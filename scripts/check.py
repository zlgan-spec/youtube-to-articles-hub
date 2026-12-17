#!/usr/bin/env python3
"""Check every lesson listed in course.json before building. Exit code 1 if anything is wrong.

    python3 scripts/check.py

Checks: front matter fields, three takeaways, numbered section headings, every figure exists and is used,
every figure links back to its own video, and the jump time is at or a little before the frame time.
Extra pages (extra-1.md, …) need a title; their figures must exist, have alt text and count as used.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))
from build import front_matter, VIDEO_ID, EXTRA_FILE  # noqa: E402

FIG = re.compile(r'\[!\[([^\]]*)\]\(([^)]+)\)\]\(([^)]+)\)|!\[([^\]]*)\]\(([^)]+)\)')


def check_lesson(entry, problems):
    folder = ROOT / entry['dir']
    where = entry['dir']
    article = folder / 'article.md'
    if not article.exists():
        problems.append(f'{where}: article.md is missing')
        return
    text = article.read_text(encoding='utf-8')
    try:
        meta, body = front_matter(text, where)
    except SystemExit as e:
        problems.append(str(e))
        return
    for key in ('title', 'date'):
        if key not in meta:
            problems.append(f'{where}: front matter needs "{key}"')
    takeaways = meta.get('takeaways')
    if not isinstance(takeaways, list) or len(takeaways) != 3:
        problems.append(f'{where}: front matter needs exactly 3 takeaways')
    video = meta.get('video', '')
    vid = VIDEO_ID.search(video)
    if video and not vid:
        problems.append(f'{where}: "video" is not a YouTube video link')
    if vid and not re.fullmatch(r'(\d+:)?\d{1,2}:\d{2}', meta.get('duration', '')):
        problems.append(f'{where}: video lessons need "duration: mm:ss" (scripts/fetch_video.py prints it)')

    numbers = [int(n) for n in re.findall(r'^## (\d+)\. ', body, re.M)]
    plain = re.findall(r'^## (?!\d+\. )(.*)', body, re.M)
    if plain:
        problems.append(f'{where}: section headings must be numbered "## 1. Title": {plain[:3]}')
    if numbers and numbers != list(range(1, len(numbers) + 1)):
        problems.append(f'{where}: section numbers are not 1, 2, 3…: {numbers}')

    used = set()
    for m in FIG.finditer(body):
        alt, rel, url = (m[1], m[2], m[3]) if m[2] else (m[4], m[5], '')
        src = (folder / rel).resolve()
        used.add(src)
        if not src.exists():
            problems.append(f'{where}: image not found: {rel}')
        if not alt.strip():
            problems.append(f'{where}: image without a description (alt text): {rel}')
        if vid:
            if not url:
                problems.append(f'{where}: {rel} should link to the video moment: [![alt]({rel})](VIDEO&t=SECONDSs)')
                continue
            u = VIDEO_ID.search(url)
            t = re.search(r'[?&]t=(\d+)s?\b', url)
            if not u or u[1] != vid[1]:
                problems.append(f'{where}: {rel} links to a different video')
            if not t:
                problems.append(f'{where}: {rel} link has no "&t=SECONDSs"')
                continue
            f = re.search(r'(\d{2})(\d{2})\.(?:jpg|jpeg|png|webp)$', rel)
            if f:
                frame = int(f[1]) * 60 + int(f[2])
                jump = int(t[1])
                if jump > frame:
                    problems.append(f'{where}: {rel} jumps to {jump}s, after the frame at {frame}s')
                elif frame - jump > 90:
                    problems.append(f'{where}: {rel} jumps to {jump}s, more than 90 s before the frame at {frame}s')
    for extra in sorted(f for f in folder.iterdir() if EXTRA_FILE.fullmatch(f.name)):
        xwhere = f'{where}/{extra.name}'
        try:
            xmeta, xbody = front_matter(extra.read_text(encoding='utf-8'), xwhere)
        except SystemExit as e:
            problems.append(str(e))
            continue
        if 'title' not in xmeta:
            problems.append(f'{xwhere}: front matter needs "title"')
        if xmeta.get('source') and not xmeta['source'].startswith('https://'):
            problems.append(f'{xwhere}: "source" must be a https:// link')
        for m in FIG.finditer(xbody):
            alt, rel = (m[1], m[2]) if m[2] else (m[4], m[5])
            src = (folder / rel).resolve()
            used.add(src)
            if not src.exists():
                problems.append(f'{xwhere}: image not found: {rel}')
            if not alt.strip():
                problems.append(f'{xwhere}: image without a description (alt text): {rel}')
    figures = folder / 'figures'
    if figures.exists():
        for img in figures.iterdir():
            if img.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp') and img.resolve() not in used and img.name != 'sheet.jpg':
                problems.append(f'{where}: unused image (delete it or use it): figures/{img.name}')
    if re.search(r'^\s*(来源|Source)[:：]', body, re.M):
        problems.append(f'{where}: remove "来源:/Source:" lines under figures; the link already points to the video')


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('--lesson', help='check only this lesson folder, e.g. content/2026-07-22-abc (it need not be in course.json yet)')
    a = ap.parse_args()
    if a.lesson:
        problems = []
        check_lesson({'dir': a.lesson.rstrip('/')}, problems)
        if problems:
            print('\n'.join('✗ ' + p for p in problems))
            sys.exit(1)
        print('✓ ' + a.lesson)
        return
    course = json.loads((ROOT / 'course.json').read_text(encoding='utf-8'))
    problems = []
    for key in ('title', 'lessons'):
        if key not in course:
            problems.append(f'course.json: "{key}" is missing')
    for entry in course.get('lessons', []):
        check_lesson(entry, problems)
    if problems:
        print('\n'.join('✗ ' + p for p in problems))
        sys.exit(1)
    print(f'✓ {len(course["lessons"])} lessons OK')


if __name__ == '__main__':
    main()
