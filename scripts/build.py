#!/usr/bin/env python3
"""Build the static site in docs/ (served by GitHub Pages) from course.json and the articles in content/.

    python3 scripts/build.py

Only the standard library is used. The output folder is replaced on every run.
"""
import base64, hashlib, html, json, re, shutil, struct, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = ROOT / 'template'
OUT = ROOT / 'docs'
VIDEO_ID = re.compile(r'(?:[?&]v=|youtu\.be/|/shorts/|/embed/)([\w-]{11})')

DEFAULT_LOGO = ('<svg class="brand-logo" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
                '<rect x="4" y="2" width="16" height="20" rx="3.5" fill="currentColor"/>'
                '<path d="M8 6.8h8M8 10.2h5" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>'
                '<path d="M10.4 13.7v4.6a.6.6 0 0 0 .92.5l3.7-2.3a.6.6 0 0 0 0-1l-3.7-2.3a.6.6 0 0 0-.92.5Z" fill="#fff"/></svg>')
CHEVRON = ('<svg class="icon chev" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" '
           'd="M5.935 17.567a.8.8 0 0 0 1.132-.002l7-7.026a.8.8 0 0 0-.002-1.132l-7-6.974a.8.8 0 0 0-1.13 1.134l6.434 6.41-6.436 6.458a.8.8 0 0 0 .002 1.132"/></svg>')
ARROW = ('<svg class="icon arrow" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" '
         'd="M9.93531 17.5636C10.2483 17.8754 10.7548 17.8745 11.0667 17.5615L18.0667 10.5356C18.2164 10.3853 18.3003 10.1816 18.2999 9.96946C18.2996 9.75728 18.2149 9.55396 18.0646 9.4042L11.0646 2.43014C10.7516 2.1183 10.2451 2.11924 9.93322 2.43224C9.62138 2.74524 9.62232 3.25177 9.93532 3.56361L16.3686 9.97303L9.93322 16.4322C9.62138 16.7452 9.62232 17.2518 9.93531 17.5636Z"/>'
         '<path fill-rule="evenodd" clip-rule="evenodd" d="M1.19995 10.0031C1.19995 9.5613 1.55812 9.20312 1.99995 9.20312H16C16.4418 9.20312 16.8 9.5613 16.8 10.0031C16.8 10.445 16.4418 10.8031 16 10.8031H1.99995C1.55812 10.8031 1.19995 10.445 1.19995 10.0031Z"/></svg>')
CLOSE = ('<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
         'stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>')
COPY = ('<svg class="icon copy-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
        'stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.7a2.2 2.2 0 0 0-2.2-2.2H6.7a2.2 2.2 0 0 0-2.2 2.2v6.6a2.2 2.2 0 0 0 2.2 2.2h1.8"/></svg>'
        '<svg class="icon check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" '
        'stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>')
# Callouts: a quote that opens with > [!NOTE], > [!TIP], > [!WARNING] or > [!IMPORTANT] (the GitHub alert syntax)
CALLOUTS = {'NOTE': ('note', '💬'), 'TIP': ('callout', '⚠️'), 'WARNING': ('callout', '⚠️'), 'IMPORTANT': ('callout is-important', '📌')}
PROMPT_FOLD_ROWS = 12  # longer prompts start folded, with a "show full prompt" button
EXTRA_FILE = re.compile(r'extra-(\d+)\.md')
THEME_SCRIPT = ("try{var t=localStorage.getItem('articles-hub-theme');if(t!=='dark'&&t!=='light')"
                "t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t}"
                "catch(e){document.documentElement.dataset.theme='light'}")


def fail(msg):
    sys.exit('build: ' + msg)


def esc(s):
    return html.escape(str(s), quote=True)


def front_matter(text, where):
    """Read the small YAML subset the articles use: `key: value` lines and `key:` followed by `  - item` lines."""
    m = re.match(r'---\n([\s\S]*?)\n---\n?', text)
    if not m:
        fail(f'{where}: missing front matter')
    meta, key = {}, None
    for line in m[1].splitlines():
        item = re.match(r'\s+-\s+(.*)', line)
        if item and key:
            meta.setdefault(key, []).append(item[1].strip())
            continue
        kv = re.match(r'([A-Za-z_][\w-]*):\s*(.*)', line)
        if kv:
            key = kv[1]
            value = kv[2].strip()
            if value:
                meta[key] = value.strip('"').strip("'")
    return meta, text[m.end():]


def image_size(path):
    data = path.read_bytes()
    if data[:8] == b'\x89PNG\r\n\x1a\n':
        return struct.unpack('>II', data[16:24])
    i = 2
    while i < len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack('>HH', data[i + 5:i + 9])
            return w, h
        i += 2 + struct.unpack('>H', data[i + 2:i + 4])[0]
    return 1280, 720


def inline(s):
    """Escape everything, then allow `code`, https links and bold/italic. Source text is never executed."""
    tokens = []

    def token(markup):
        tokens.append(markup)
        return '\x00' + str(len(tokens) - 1) + '\x00'
    s = re.sub(r'`([^`]+)`', lambda m: token('<code>' + html.escape(m[1]) + '</code>'), s)
    s = html.escape(s, quote=False)
    s = re.sub(r'\[([^\]]+)\]\((https://[^\s)]+)\)',
               lambda m: token(f'<a href="{esc(html.unescape(m[2]))}" target="_blank" rel="noopener noreferrer">{m[1]}</a>'), s)
    s = re.sub(r'\*\*\*([^*]+)\*\*\*', r'<strong><em>\1</em></strong>', s)
    s = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'(?<![\w*])\*([^*\n]+)\*(?![\w*])', r'<em>\1</em>', s)
    return re.sub(r'\x00(\d+)\x00', lambda m: tokens[int(m[1])], s)


def read_minutes(body, lang):
    """Body text only: no headings, quotes or images. Chinese: (Han characters + words) / 500 per minute; English: words / 230."""
    s = re.sub(r'\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)', '', body)
    s = '\n'.join(x for x in s.splitlines() if not x.startswith('#') and not x.startswith('>'))
    s = re.sub(r'\]\([^)]*\)', ']', s)
    words = len(re.findall(r'[A-Za-z0-9][A-Za-z0-9._/@-]*', s))
    if lang == 'zh':
        return max(1, (len(re.findall(r'[一-鿿]', s)) + words) // 500)
    return max(1, words // 230)


def minutes_label(duration, strings):
    """'19:54' or '1:02:10' -> whole minutes, seconds dropped."""
    if not duration:
        return ''
    parts = [int(x) for x in duration.split(':')]
    total = parts[-2] + (parts[-3] * 60 if len(parts) > 2 else 0)
    return strings['minutes'].replace('{m}', str(total))


def prompt_card(info, code, T):
    """A fenced block opened with ```prompt <title> becomes a card with a copy button; long ones start folded."""
    title = info[len('prompt'):].strip()
    # Rows as shown: about 90 columns a row, wide (CJK) characters take two
    rows = sum(max(1, -(-sum(2 if ord(c) > 0x2E80 else 1 for c in line) // 90)) for line in code.rstrip().split('\n'))
    long = rows > PROMPT_FOLD_ROWS
    toggle = (f'<button class="prompt-toggle" type="button" aria-expanded="false"><span>{esc(T["showFull"])}</span>'
              '<i class="tri" aria-hidden="true"></i></button>') if long else ''
    label = f'<p class="prompt-title">{html.escape(title)}</p>' if title else ''
    # <placeholder> tokens get a tint; copying still gives plain text
    text = re.sub(r'&lt;/?[A-Za-z][\w-]*&gt;', lambda m: f'<span class="tok">{m[0]}</span>', html.escape(code.rstrip(), quote=False))
    return (f'<div class="prompt-card{" is-long" if long else ""}"><div class="prompt-head">'
            f'<button class="prompt-copy" type="button" aria-label="{esc(T["copyPrompt"])}" title="{esc(T["copyPrompt"])}">{COPY}</button></div>'
            f'{label}<div class="prompt-body"><pre><code>{text}</code></pre></div>{toggle}</div>')


def render_article(body, src_dir, public_dir, where, T):
    """Markdown subset used by the articles -> HTML. Copies the figures it references into public_dir."""
    code_blocks = []

    def protect(m):
        code_blocks.append((m[1].strip(), m[2]))
        return f'\n\nFENCEDBLOCK{len(code_blocks) - 1}\n\n'
    body = re.sub(r'```([^\n]*)\n([\s\S]*?)```', protect, body)
    parts, headings, figures = [], [], 0
    for b in re.split(r'\n\s*\n', body.strip()):
        b = b.strip()
        if not b or b.startswith('# '):
            continue
        if b.startswith('>') and ('👉' in b or 'youtube.com' in b) and b.count('\n') <= 2:
            continue  # the header block (video link + adaptation note) is shown by the page itself
        if re.fullmatch(r'FENCEDBLOCK\d+', b):
            info, code = code_blocks[int(b[11:])]
            if info == 'prompt' or info.startswith('prompt '):
                parts.append(prompt_card(info, code, T))
            else:
                parts.append('<pre><code>' + html.escape(code.rstrip()) + '</code></pre>')
            continue
        image = re.fullmatch(r'\[!\[([^\]]*)\]\(([^)]+)\)\]\((https://[^)]+)\)', b) or re.fullmatch(r'!\[([^\]]*)\]\(([^)]+)\)()', b)
        if image:
            alt, rel, url = image.groups()
            src = (src_dir / rel).resolve()
            if src_dir.resolve() not in src.parents or not src.exists():
                fail(f'{where}: image not found or outside the lesson folder: {rel}')
            dest = public_dir / src.relative_to(src_dir.resolve())
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, dest)
            w, h = image_size(src)
            img = f'<img src="{esc(dest.relative_to(OUT).as_posix())}" alt="{esc(alt)}" width="{w}" height="{h}" loading="lazy" decoding="async">'
            parts.append(f'<figure><a href="{esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="{esc(alt)}">{img}</a></figure>' if url else f'<figure>{img}</figure>')
            figures += 1
        elif b.startswith('## '):
            title = b[3:].strip()
            ident = f'section-{len(headings) + 1}'
            headings.append({'id': ident, 'title': re.sub(r'[`*]', '', title)})
            parts.append(f'<h2 id="{ident}">{inline(title)}</h2>')
        elif b.startswith('### '):
            parts.append(f'<h4>{inline(b[4:].strip())}</h4>')
        elif b.startswith('>'):
            text = '\n'.join(re.sub(r'^>\s?', '', l) for l in b.splitlines())
            kind = re.match(r'\[!(' + '|'.join(CALLOUTS) + r')\]\s*\n?', text)
            if kind:
                cls, icon = CALLOUTS[kind[1]]
                name = cls.split()[0]
                paras = ''.join('<p>' + inline(p.replace('\n', ' ')) + '</p>' for p in re.split(r'\n\s*\n', text[kind.end():].strip()) if p.strip())
                parts.append(f'<section class="{cls}"><span class="{name}-icon" aria-hidden="true">{icon}</span><div class="{name}-body">{paras}</div></section>')
            else:
                parts.append('<blockquote>' + inline(text).replace('\n', '<br>') + '</blockquote>')
        elif re.match(r'^\d+\. ', b):
            items = re.split(r'\n(?=\d+\. )', b)
            parts.append('<ol>' + ''.join('<li>' + inline(re.sub(r'^\d+\. ', '', l).replace('\n', ' ')) + '</li>' for l in items) + '</ol>')
        elif b.startswith('- '):
            items = re.split(r'\n(?=- )', b)
            parts.append('<ul>' + ''.join('<li>' + inline(l[2:].replace('\n', ' ')) + '</li>' for l in items) + '</ul>')
        else:
            parts.append('<p>' + inline(b.replace('\n', ' ')) + '</p>')
    return '\n'.join(parts), headings, figures


def main():
    course = json.loads((ROOT / 'course.json').read_text(encoding='utf-8'))
    all_strings = json.loads((TEMPLATE / 'strings.json').read_text(encoding='utf-8'))
    lang = course.get('lang', 'zh')
    if lang not in all_strings:
        fail(f'course.json: lang must be one of {sorted(all_strings)}')
    T = dict(all_strings[lang], **course.get('strings', {}))
    if not course.get('lessons'):
        fail('course.json: add at least one lesson')

    shutil.rmtree(OUT, ignore_errors=True)
    OUT.mkdir()
    lessons, templates, stats = [], [], []
    levels = {}
    for lv in course.get('levels', []):
        if not (isinstance(lv, dict) and isinstance(lv.get('id'), str) and isinstance(lv.get('title'), str)):
            fail('course.json: each entry in "levels" needs an "id" and a "title"')
        levels[lv['id']] = lv['title']
    for i, entry in enumerate(course['lessons']):
        folder = (ROOT / entry['dir']).resolve()
        if ROOT / 'content' not in folder.parents:
            fail(f'lesson {i + 1}: "dir" must be inside content/')
        article = folder / 'article.md'
        if not article.exists():
            fail(f'{entry["dir"]}: article.md is missing')
        meta, body = front_matter(article.read_text(encoding='utf-8'), entry['dir'])
        if 'title' not in meta:
            fail(f'{entry["dir"]}: front matter needs a title')
        public_dir = OUT / 'content' / folder.name
        rendered, headings, figures = render_article(body, folder, public_dir, entry['dir'], T)
        video = meta.get('video', '')
        vid = VIDEO_ID.search(video)
        if video and not vid:
            fail(f'{entry["dir"]}: "video" is not a YouTube video link')
        level = entry.get('level')
        if level is not None and level not in levels:
            fail(f'{entry["dir"]}: "level" must be one of the ids in "levels": {", ".join(levels) or "(none defined)"}')
        lesson = {
            'id': 'l-' + re.sub(r'[^\w-]', '-', folder.name), 'index': i, 'level': levels.get(level, ''), 'dir': entry['dir'], 'title': meta['title'], 'short': entry.get('short') or meta.get('short') or meta['title'],
            'speaker': meta.get('speaker', ''), 'date': meta.get('date', ''),
            'takeaways': meta.get('takeaways', []) if isinstance(meta.get('takeaways'), list) else [],
            'headings': headings, 'readRange': str(read_minutes(body, lang)),
            'videoUrl': f'https://www.youtube.com/watch?v={vid[1]}' if vid else '',
            'videoDuration': minutes_label(meta.get('duration', ''), T),
        }
        if vid:
            cover = folder / 'cover.jpg'
            if cover.exists():
                public_dir.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(cover, public_dir / 'cover.jpg')
                lesson['hero'] = lesson['thumbnail'] = f'content/{folder.name}/cover.jpg'
            else:
                lesson['hero'] = lesson['thumbnail'] = f'https://i.ytimg.com/vi/{vid[1]}/hqdefault.jpg'
        lessons.append(lesson)
        templates.append(f'<template id="body-{lesson["id"]}">{rendered}</template>')
        stats.append((folder.name, len(headings), figures, lesson['readRange']))
        # Extra pages: extra-1.md, extra-2.md… next to article.md. Listed under the article, not counted in progress.
        lesson['extras'] = []
        for extra in sorted((f for f in folder.iterdir() if EXTRA_FILE.fullmatch(f.name)), key=lambda f: int(EXTRA_FILE.fullmatch(f.name)[1])):
            where = f'{entry["dir"]}/{extra.name}'
            xmeta, xbody = front_matter(extra.read_text(encoding='utf-8'), where)
            if 'title' not in xmeta:
                fail(f'{where}: front matter needs a title')
            source = xmeta.get('source', '')
            if source and not source.startswith('https://'):
                fail(f'{where}: "source" must be a https:// link')
            xrendered, xheadings, xfigures = render_article(xbody, folder, public_dir, where, T)
            x = {'id': f'{lesson["id"]}-{extra.stem}', 'title': xmeta['title'], 'short': xmeta.get('short') or xmeta['title'],
                 'source': source, 'headings': xheadings, 'readRange': str(read_minutes(xbody, lang))}
            lesson['extras'].append(x)
            templates.append(f'<template id="body-{x["id"]}">{xrendered}</template>')
            stats.append((f'  {extra.name}', len(xheadings), xfigures, x['readRange']))

    paths = course.get('paths')
    if paths:
        for p in paths.get('options', []):
            req = p.get('required', 'all')
            ok = req == 'all' or isinstance(req, list) and all(
                isinstance(n, int) and 1 <= n <= len(lessons) or isinstance(n, str) and n in levels for n in req)
            if not ok:
                fail(f'paths: option "{p.get("id")}" needs "required": "all" or a list of article numbers 1..{len(lessons)}'
                     f' and/or level ids ({", ".join(levels) or "none defined"})')
            if req != 'all':  # level ids -> the numbers of that level's articles, so adding an article keeps the path right
                p['required'] = sorted({n for n in req if isinstance(n, int)} |
                                       {i + 1 for i, e in enumerate(course['lessons']) if e.get('level') in req})
    data = {'course': {'id': course.get('id', 'course'), 'title': course['title'], 'paths': paths, 'repo': course.get('repo', '')}, 'lessons': lessons, 'strings': T}


    logo = DEFAULT_LOGO
    favicon = 'data:image/svg+xml;base64,' + base64.b64encode(DEFAULT_LOGO.replace('currentColor', course.get('accent', '#ff0033')).replace(' class="brand-logo"', ' xmlns="http://www.w3.org/2000/svg"').encode()).decode()
    if course.get('logo'):
        src = (ROOT / course['logo']).resolve()
        if ROOT not in src.parents or not src.exists():
            fail('course.json: "logo" must be a file inside this repository')
        shutil.copyfile(src, OUT / ('logo' + src.suffix))
        logo = f'<img class="brand-logo" src="logo{src.suffix}" alt="" width="22" height="22">'
        favicon = 'logo' + src.suffix

    path_dialog = ''
    if paths:
        options = ''.join(f'<button class="role-option" data-role="{esc(p["id"])}"><strong>{esc(p["label"])}</strong>'
                          f'<span data-role-meta="{esc(p["id"])}"></span>{ARROW}</button>' for p in paths['options'])
        intro = course.get('intro', {})
        cover = f'<img src="{esc(lessons[0]["hero"])}" alt="" width="336" height="188">' if lessons[0].get('hero') else ''
        path_dialog = (f'<dialog id="role-dialog" aria-labelledby="role-title"><button class="close-role" id="close-role" aria-label="{esc(T["close"])}" hidden>{CLOSE}</button>'
                       f'<div class="role-layout"><div class="role-intro">{cover}'
                       f'<p class="event-label">{esc(intro.get("label", ""))}</p><p class="intro-title">{esc(course["title"])}</p><p class="intro-meta">{esc(intro.get("meta", ""))}</p></div>'
                       f'<div class="role-choose"><h2 id="role-title" tabindex="-1">{esc(paths.get("question", ""))}</h2><div class="role-options">{options}</div></div></div></dialog>')
    add_button = add_dialog = ''
    if course.get('addVideo', True):
        add_button = f'<button class="add-video" id="add-video" type="button">{esc(T["addVideo"])}{ARROW}</button>'
        repo = course.get('repo', '')
        if repo and not repo.startswith('https://github.com/'):
            fail('course.json: "repo" must be a https://github.com/ link')
        name = repo.rstrip('/').split('/')[-1] if repo else 'your-repo'
        cmd = esc(f'git clone {repo or "https://github.com/<you>/<repo>"}.git\ncd {name}\npython3 scripts/serve.py')
        fork = f'<a class="text-link" href="{esc(repo)}/fork" target="_blank" rel="noopener noreferrer">{esc(T["addFork"])}{CHEVRON}</a>' if repo else ''
        add_dialog = (f'<dialog id="add-dialog" aria-labelledby="add-title"><button class="close-role" id="close-add" aria-label="{esc(T["close"])}">{CLOSE}</button>'
                      f'<div class="add-body"><h2 id="add-title">{esc(T["addTitle"])}</h2>'
                      f'<div id="add-local" hidden><p>{esc(T["addIntroLocal"])}</p>'
                      f'<label for="add-links">{esc(T["addLabel"])}</label><textarea id="add-links" rows="3" placeholder="{esc(T["addPlaceholder"])}" spellcheck="false"></textarea>'
                      f'<p class="add-error" id="add-error" hidden></p><div class="add-preview" id="add-preview"></div>'
                      f'<div class="add-actions"><span class="copied" id="add-note" hidden></span><button class="primary" id="add-start" type="button" disabled>{esc(T["addStart"])}</button></div>'
                      f'<ol class="add-jobs" id="add-jobs"></ol></div>'
                      f'<div id="add-static"><p>{esc(T["addStatic"])}</p><pre class="add-prompt">{cmd}</pre><div class="add-actions">{fork}</div></div>'
                      f'</div></dialog>')

    accent = course.get('accent', '#ff0033')
    if not re.fullmatch(r'#[0-9a-fA-F]{6}', accent):
        fail('course.json: "accent" must be a hex color like #2563eb')
    values = {
        'htmlLang': T['htmlLang'], 'title': esc(course['title']), 'brand': esc(course.get('brand', '')),
        'favicon': esc(favicon), 'logo': logo, 'firstId': lessons[0]['id'],
        'themeScript': THEME_SCRIPT, 'themeHash': 'sha256-' + base64.b64encode(hashlib.sha256(THEME_SCRIPT.encode()).digest()).decode(),
        'brandCss': f':root{{--brand:{accent}}}',
        'addButton': add_button, 'addDialog': add_dialog, 'pathDialog': path_dialog,
        'courseData': json.dumps(data, ensure_ascii=False).replace('</', '<\\/'),
        'articleTemplates': '\n'.join(templates),
    }
    for key in ('skip', 'catalog', 'courseProgress', 'progressTitle', 'pager', 'finishTitle', 'finishText', 'sections', 'toDark', 'addVideo', 'editHint', 'search', 'searchPlaceholder', 'searchShort'):
        values[key] = esc(T[key])
    page = re.sub(r'\{\{(\w+)\}\}', lambda m: values[m[1]], (TEMPLATE / 'index.html').read_text(encoding='utf-8'))
    (OUT / 'index.html').write_text(page, encoding='utf-8')
    shutil.copyfile(TEMPLATE / 'app.js', OUT / 'app.js')
    shutil.copyfile(TEMPLATE / 'style.css', OUT / 'style.css')
    (OUT / '.nojekyll').write_text('')  # GitHub Pages: serve files as they are

    for name, sections, figures, minutes in stats:
        print(f'  {name}: {sections} sections, {figures} figures, ~{minutes} min read')
    files = [p for p in OUT.rglob('*') if p.is_file()]
    print(f'Built docs/: {len(lessons)} articles, {len(files)} files, {round(sum(p.stat().st_size for p in files) / 1e6, 1)} MB')


if __name__ == '__main__':
    main()
