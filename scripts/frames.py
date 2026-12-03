#!/usr/bin/env python3
"""Take screenshots from a YouTube video for an article.

    # 1. Contact sheet: one frame every 10 s between 01:50 and 03:00, tiled into one image to pick from
    python3 scripts/frames.py URL --scan 01:50 03:00 --step 10 -o /tmp/scan --sheet

    # 2. Final frames into the lesson folder (JPG), cropping off burned-in subtitles if the video has them
    python3 scripts/frames.py URL -t 00:44 -t 01:35 -o content/<lesson>/figures --crop 1280:600:0:0

Outputs <out>/f-mmss.jpg and appends to <out>/f-frames.md (source, time, file).
The video is downloaded once (720p video only, no audio) into --cache and reused.
Needs yt-dlp and ffmpeg on PATH. Only use this on videos you are allowed to adapt.
"""
import argparse, re, subprocess, sys
from pathlib import Path


def seconds(t):
    parts = [int(x) for x in t.split(':')]
    return sum(v * 60 ** i for i, v in enumerate(reversed(parts)))


def stamp(s):
    return f'{s // 60:02d}{s % 60:02d}'


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit(' '.join(cmd[:2]) + ' failed: ' + r.stderr.strip()[-400:])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('source', help='YouTube URL or a local video file')
    ap.add_argument('-t', '--time', action='append', default=[], help='mm:ss, repeatable')
    ap.add_argument('--scan', nargs=2, metavar=('START', 'END'))
    ap.add_argument('--step', type=int, default=10)
    ap.add_argument('--sheet', action='store_true', help='with --scan: tile the frames into sheet.jpg')
    ap.add_argument('--crop', help='W:H:X:Y in pixels, e.g. 1280:600:0:0 to drop a subtitle bar')
    ap.add_argument('-o', '--out', help='output folder (required unless --download-only)')
    ap.add_argument('--download-only', action='store_true', help='download the video into --cache, print its path and stop')
    ap.add_argument('--cache', default=str(Path.home() / '.cache' / 'video-frames'))
    a = ap.parse_args()

    video = Path(a.source)
    if not video.exists():
        m = re.search(r'(?:[?&]v=|youtu\.be/)([\w-]{11})', a.source)
        if not m:
            sys.exit('Not a YouTube link or a file: ' + a.source)
        cache = Path(a.cache)
        cache.mkdir(parents=True, exist_ok=True)
        video = next(cache.glob(m[1] + '.*'), None)
        if not video:
            run(['yt-dlp', '--no-warnings', '-f', 'bv*[height<=720][ext=mp4]/bv*[height<=720]', '-o', str(cache / (m[1] + '.%(ext)s')),
                 'https://www.youtube.com/watch?v=' + m[1]])
            video = next(cache.glob(m[1] + '.*'))
    if a.download_only:
        print(video)
        return
    if not a.out:
        sys.exit('-o/--out is required')
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    times = [seconds(t) for t in a.time]
    if a.scan:
        times += list(range(seconds(a.scan[0]), seconds(a.scan[1]) + 1, a.step))
    if not times:
        sys.exit('Give -t times or --scan START END')
    vf = ['-vf', 'crop=' + a.crop] if a.crop else []
    files = []
    for s in times:
        f = out / f'f-{stamp(s)}.jpg'
        run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(s), '-i', str(video), '-frames:v', '1', *vf, '-q:v', '3', str(f)])
        files.append((s, f))
    if a.scan and a.sheet:
        cols = 4
        rows = -(-len(files) // cols)
        lst = out / 'frames.txt'
        lst.write_text(''.join(f"file '{f.resolve()}'\nduration 1\n" for _, f in files))
        run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', str(lst),
             '-vf', f'scale=480:-1,tile={cols}x{rows}', '-frames:v', '1', str(out / 'sheet.jpg')])
        lst.unlink()
        print('Sheet:', out / 'sheet.jpg', '(left to right, top to bottom:', ', '.join(stamp(s) for s, _ in files) + ')')
    else:
        # Record the YouTube link, never a local path
        local = Path(a.source).exists()
        stem = Path(a.source).stem
        label = f'https://www.youtube.com/watch?v={stem}' if local and re.fullmatch(r'[\w-]{11}', stem) else (Path(a.source).name if local else a.source)
        record = out / 'f-frames.md'
        new = not record.exists()
        with record.open('a', encoding='utf-8') as fh:
            if new:
                fh.write(f'# Frames\n\nSource: {label}' + (f' (crop {a.crop})' if a.crop else '') + '\n\n| File | Time |\n| --- | --- |\n')
            for s, f in files:
                fh.write(f'| {f.name} | {s // 60:02d}:{s % 60:02d} |\n')
        print('\n'.join(str(f) for _, f in files))


if __name__ == '__main__':
    main()
