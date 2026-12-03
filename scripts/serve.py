#!/usr/bin/env python3
"""Run the course locally and add videos from the page.

    python3 scripts/serve.py            # then open http://localhost:8000
    python3 scripts/serve.py --port 9000 --agent codex

The page's "Add video" button posts links here. Each video goes through:
  1. fetch subtitles, cover and chapters   (scripts/fetch_video.py)
  2. download the video for screenshots    (scripts/frames.py --download-only)
  3. a coding agent takes the screenshots and writes the article
  4. check and rebuild                     (scripts/check.py, scripts/build.py)
When a video is done the page reloads with the new article.

Step 3 works with any coding agent:
  --agent claude | codex          run that CLI headless (default: whichever is installed)
  --agent-cmd 'tool ... {prompt}'  any other CLI; {prompt} is replaced by the instruction
  --agent manual                  no CLI: the page shows the instruction to paste into any agent
                                  (Cursor, Windsurf, a chat window...) and continues once article.md appears
Needs yt-dlp and ffmpeg.
The server listens on 127.0.0.1 only and accepts requests from its own page only.
"""
import argparse, json, re, shlex, shutil, subprocess, sys, threading, time, uuid
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / 'docs'
PY = sys.executable
VIDEO = re.compile(r'^https://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:[^#]*&)?v=|shorts/|live/)|youtu\.be/)([\w-]{11})')
PLAYLIST = re.compile(r'^https://(?:www\.|m\.)?youtube\.com/(?:playlist|watch)\?(?:[^#]*&)?list=([\w-]{10,64})')
STAGES = ['queued', 'fetch', 'download', 'write', 'build', 'done']
MAX_LINKS = 20
TIMEOUT = 45 * 60  # seconds for the agent to write one article

jobs, lock, queue_ready = [], threading.Lock(), threading.Condition()


def run(cmd, timeout=600):
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=timeout, stdin=subprocess.DEVNULL)
    if r.returncode:
        raise RuntimeError(((r.stderr or '') + '\n' + (r.stdout or '')).strip()[-600:])
    return r.stdout


def agent_command(agent, prompt):
    if agent.startswith('cmd:'):
        return [prompt if part == '{prompt}' else part for part in shlex.split(agent[4:])]
    if agent == 'claude':
        allowed = ['Read', 'Write', 'Edit', 'Glob', 'Grep',
                   'Bash(python3 scripts/frames.py:*)', 'Bash(python3 scripts/check.py)', 'Bash(ls:*)', 'Bash(rm content/*)']
        return ['claude', '-p', prompt, '--allowedTools', ','.join(allowed), '--output-format', 'text']
    return ['codex', 'exec', '--sandbox', 'workspace-write', '--skip-git-repo-check', prompt]


def prompt_for(job, lang, problems=''):
    d, meta = job['dir'], job['meta']
    text = (f'In this repository, write the article for one video, following AGENTS.md (steps 2-4) and guides/article-style.md exactly.\n'
            f'Video: {job["url"]}\n'
            f'Lesson folder: {d}/ (transcript.md, meta.json and cover.jpg are already there)\n'
            f'Video file for screenshots: {job["video"]}\n'
            f'Take screenshots with: python3 scripts/frames.py {job["video"]} -t mm:ss ... -o {d}/figures '
            f'(use --scan START END --sheet -o {d}/scan first to pick moments; add --crop W:H:X:Y if subtitles are burned in; delete {d}/scan afterwards).\n'
            f'Write {d}/article.md in language "{lang}". Front matter: title, speaker, date, video, duration: {meta.get("duration_string", "")}, '
            f'short (sidebar title, at most 20 characters), takeaways (exactly 3).\n'
            'Rules: do not edit course.json or any other lesson, do not run git, do not use the network. '
            'Finish by running python3 scripts/check.py and fixing every problem it reports for this lesson.')
    if problems:
        text += '\n\nThe check still reports these problems; fix them:\n' + problems
    return text


def worker(agent, lang):
    while True:
        with queue_ready:
            while not any(j['status'] == 'queued' for j in jobs):
                queue_ready.wait()
            job = next(j for j in jobs if j['status'] == 'queued')
            job['status'] = 'running'
        try:
            process(job, agent, lang)
            job['stage'], job['status'] = 'done', 'done'
        except Exception as e:  # report any failure on the page instead of crashing the server
            job['status'], job['error'] = 'failed', str(e)[-600:]
        job['finished'] = time.time()


def set_stage(job, stage):
    job['stage'], job['stageStarted'] = stage, time.time()


def process(job, agent, lang):
    set_stage(job, 'fetch')
    out = run([PY, 'scripts/fetch_video.py', job['url']], timeout=300)
    m = re.match(r'(content/[\w.-]+):', out.strip().splitlines()[-1])
    if not m:
        raise RuntimeError('fetch_video.py did not report a folder: ' + out[-300:])
    job['dir'] = m[1]
    job['meta'] = json.loads((ROOT / job['dir'] / 'meta.json').read_text(encoding='utf-8'))
    job['title'] = job['meta'].get('title', job['url'])

    set_stage(job, 'download')
    job['video'] = run([PY, 'scripts/frames.py', job['url'], '--download-only'], timeout=1800).strip().splitlines()[-1]

    set_stage(job, 'write')
    article = ROOT / job['dir'] / 'article.md'
    if agent == 'manual':
        wait_for_article(job, article, lang)
    else:
        problems = ''
        for attempt in range(2):
            run(agent_command(agent, prompt_for(job, lang, problems)), timeout=TIMEOUT)
            if not article.exists():
                raise RuntimeError('the agent finished without writing article.md')
            problems = check_lesson(job['dir'])
            if not problems:
                break
            if attempt == 1:
                raise RuntimeError('check failed:\n' + problems)
    register(job['dir'])

    set_stage(job, 'build')
    run([PY, 'scripts/build.py'], timeout=300)


def check_lesson(folder):
    """Problems check.py reports for this lesson ('' if none). The lesson is checked before it joins the course."""
    r = subprocess.run([PY, 'scripts/check.py', '--lesson', folder], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    return '' if r.returncode == 0 else r.stdout.strip()


def wait_for_article(job, article, lang, limit=3 * 3600):
    """Manual mode: show the instruction on the page and wait until the article exists and passes the check."""
    job['prompt'] = prompt_for(job, lang)
    started, last = time.time(), None
    while time.time() - started < limit:
        if article.exists():
            stamp = article.stat().st_mtime
            if stamp != last:
                last = stamp
                time.sleep(3)  # let the agent finish writing
                problems = check_lesson(job['dir'])
                job['problems'] = problems
                if not problems:
                    job.pop('prompt', None)
                    return
        time.sleep(3)
    raise RuntimeError('no finished article.md after 3 hours')


def register(folder):
    """Append the lesson to course.json once (reading order = order added)."""
    with lock:
        path = ROOT / 'course.json'
        course = json.loads(path.read_text(encoding='utf-8'))
        if not any(l['dir'] == folder for l in course['lessons']):
            course['lessons'].append({'dir': folder})
            path.write_text(json.dumps(course, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def expand(links):
    """Validate links; expand playlists into their videos. Returns canonical watch URLs."""
    urls, bad = [], []
    for raw in links:
        raw = raw.strip()
        if not raw:
            continue
        v, p = VIDEO.match(raw), PLAYLIST.match(raw)
        if v:
            urls.append('https://www.youtube.com/watch?v=' + v[1])
        elif p:
            ids = run(['yt-dlp', '--no-warnings', '--flat-playlist', '--print', 'id', 'https://www.youtube.com/playlist?list=' + p[1]], timeout=120).split()
            urls += ['https://www.youtube.com/watch?v=' + i for i in ids if re.fullmatch(r'[\w-]{11}', i)]
        else:
            bad.append(raw[:200])
    seen, out = set(), []
    for u in urls:
        if u not in seen:
            seen.add(u)
            out.append(u)
    return out[:MAX_LINKS], bad


class Handler(SimpleHTTPRequestHandler):
    agent = 'claude'

    def edit_lessons(self, body):
        try:
            code, data = edit_lessons_impl(body)
        except Exception as e:
            code, data = 500, {'error': str(e)[-300:]}
        return self.send_json(code, data)

    def log_message(self, *args):
        pass

    def send_json(self, code, data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        if not self.path.startswith('/api/'):
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def same_origin(self):
        host = self.headers.get('Host', '')
        origin = self.headers.get('Origin', '')
        port = self.server.server_address[1]
        ok_hosts = {f'127.0.0.1:{port}', f'localhost:{port}'}
        return host in ok_hosts and (not origin or origin in {'http://' + h for h in ok_hosts})

    def do_GET(self):
        if self.path.startswith('/api/'):
            if not self.same_origin():
                return self.send_json(403, {'error': 'forbidden'})
            if self.path == '/api/status':
                visible = [{k: j.get(k) for k in ('id', 'url', 'title', 'stage', 'status', 'error', 'stageStarted', 'finished', 'prompt', 'problems')} for j in jobs]
                return self.send_json(200, {'agent': 'custom' if self.agent.startswith('cmd:') else self.agent, 'stages': STAGES, 'jobs': visible})
            return self.send_json(404, {'error': 'not found'})
        return super().do_GET()

    def do_POST(self):
        if self.path not in ('/api/add', '/api/lessons'):
            return self.send_json(404, {'error': 'not found'})
        if not self.same_origin() or 'application/json' not in self.headers.get('Content-Type', ''):
            return self.send_json(403, {'error': 'forbidden'})
        length = int(self.headers.get('Content-Length') or 0)
        if length > 20000:
            return self.send_json(413, {'error': 'too large'})
        try:
            body = json.loads(self.rfile.read(length) or b'{}')
            if not isinstance(body, dict):
                raise ValueError
        except ValueError:
            return self.send_json(400, {'error': 'bad JSON'})
        if self.path == '/api/lessons':
            return self.edit_lessons(body)
        links = body.get('links', [])
        try:
            if not isinstance(links, list) or not all(isinstance(x, str) for x in links):
                raise ValueError
        except ValueError:
            return self.send_json(400, {'error': 'send {"links": ["https://youtu.be/..."]}'})
        try:
            urls, bad = expand(links)
        except Exception as e:
            return self.send_json(502, {'error': str(e)[-300:]})
        existing = {j['url'] for j in jobs if j['status'] in ('queued', 'running')}
        known = json.loads((ROOT / 'course.json').read_text(encoding='utf-8'))['lessons']
        known_ids = set()
        for art in (ROOT / 'content').glob('*/article.md'):
            m = re.search(r'^video:\s*\S*?([\w-]{11})\s*$', art.read_text(encoding='utf-8'), re.M)
            if m:
                known_ids.add(m[1])
        added = []
        with queue_ready:
            for u in urls:
                vid = u[-11:]
                if u in existing or vid in known_ids:
                    continue
                job = {'id': uuid.uuid4().hex[:8], 'url': u, 'title': u, 'stage': 'queued', 'status': 'queued', 'stageStarted': time.time()}
                jobs.append(job)
                added.append(job['id'])
            queue_ready.notify()
        return self.send_json(200, {'added': len(added), 'invalid': bad, 'skipped': len(urls) - len(added), 'lessons': len(known)})


def edit_lessons_impl(body):
    """One catalog edit: {"order": [dirs]} | {"rename": dir, "short": text} | {"remove": dir}. Rebuilds afterwards."""
    with lock:
        if any(j['status'] == 'running' and j.get('stage') in ('write', 'build') for j in jobs):
            return 409, {'error': 'a video is being added; try again when it finishes'}
        path = ROOT / 'course.json'
        course = json.loads(path.read_text(encoding='utf-8'))
        lessons = course['lessons']
        dirs = [l['dir'] for l in lessons]
        if 'order' in body:
            order = body['order']
            if not isinstance(order, list) or sorted(order) != sorted(dirs):
                return 400, {'error': 'order must list every lesson exactly once'}
            by_dir = {l['dir']: l for l in lessons}
            course['lessons'] = [by_dir[d] for d in order]
        elif 'rename' in body:
            short = body.get('short')
            if body['rename'] not in dirs or not isinstance(short, str) or not short.strip() or len(short) > 40:
                return 400, {'error': 'unknown lesson, or title empty / longer than 40 characters'}
            next(l for l in lessons if l['dir'] == body['rename'])['short'] = short.strip()
        elif 'remove' in body:
            if body['remove'] not in dirs:
                return 400, {'error': 'unknown lesson'}
            if len(dirs) == 1:
                return 400, {'error': 'a course needs at least one lesson'}
            course['lessons'] = [l for l in lessons if l['dir'] != body['remove']]
            src = (ROOT / body['remove']).resolve()
            if (ROOT / 'content') in src.parents and src.exists():
                trash = ROOT / 'content' / '_trash'
                trash.mkdir(exist_ok=True)
                shutil.move(str(src), str(trash / f'{src.name}-{time.strftime("%Y%m%d-%H%M%S")}'))
        else:
            return 400, {'error': 'nothing to do'}
        path.write_text(json.dumps(course, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        run([PY, 'scripts/build.py'])
        return 200, {'ok': True}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--port', type=int, default=8000)
    ap.add_argument('--agent', choices=['claude', 'codex', 'manual'], help='default: claude or codex if installed, otherwise manual')
    ap.add_argument('--agent-cmd', help="any agent CLI, e.g. 'gemini -p {prompt}' ({prompt} is replaced by the instruction)")
    a = ap.parse_args()
    if a.agent_cmd:
        if '{prompt}' not in shlex.split(a.agent_cmd):
            sys.exit('--agent-cmd needs a {prompt} argument, e.g. --agent-cmd "mytool run {prompt}"')
        agent = 'cmd:' + a.agent_cmd
    else:
        agent = a.agent or ('claude' if shutil.which('claude') else 'codex' if shutil.which('codex') else 'manual')
    missing = [t for t in ('yt-dlp', 'ffmpeg') if not shutil.which(t)]
    if agent in ('claude', 'codex') and not shutil.which(agent):
        missing.append(agent)
    if missing:
        sys.exit('Missing: ' + ', '.join(missing) + '. Install them, then run this again.')
    lang = json.loads((ROOT / 'course.json').read_text(encoding='utf-8')).get('lang', 'zh')
    run([PY, 'scripts/build.py'])
    Handler.agent = agent
    threading.Thread(target=worker, args=(agent, lang), daemon=True).start()
    server = ThreadingHTTPServer(('127.0.0.1', a.port), partial(Handler, directory=str(DOCS)))
    print(f'Open http://localhost:{a.port}  (agent: {agent.replace("cmd:", "")}; Ctrl+C to stop)')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
