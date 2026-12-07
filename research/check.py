"""Check every collected figure against the official page it came from.

    python research/check.py            check everything
    python research/check.py programmes only those

Each entry in living-costs.json, programmes.json and scholarships.json lists its official pages and the
exact words that prove the figures. This script downloads those pages and reports
every sentence that is no longer there. Run it again before a new academic year: what
it reports is what has changed and needs updating in the admin area.

It identifies itself as an automated check, follows robots.txt and pauses between
pages. PDF files need `pip install pypdf`.
"""
import hashlib, html, io, json, os, re, subprocess, sys, tempfile, time
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.environ.get('PAGE_CACHE') or tempfile.mkdtemp(prefix='pages-')
AGENT = 'Mozilla/5.0 (compatible; course-facts-check/1.0)'
for extra in os.environ.get('PYLIB', '').split(os.pathsep):
    if extra: sys.path.insert(0, extra)
sys.stdout.reconfigure(encoding='utf-8')


def download(url, path):
    r = subprocess.run(['curl', '-sSL', '--compressed', '-m', '45', '-A', AGENT, '-H', 'Accept-Language: en',
                        '-o', path, '-w', '%{http_code}', url], capture_output=True, text=True)
    return r.stdout


def allowed(url):
    p = urlsplit(url)
    path = os.path.join(CACHE, 'robots-' + p.netloc)
    if not os.path.exists(path):
        if download(f'{p.scheme}://{p.netloc}/robots.txt', path)[:1] != '2': open(path, 'w').close()
    robots = RobotFileParser()
    robots.parse(open(path, encoding='utf-8', errors='replace').read().splitlines())
    return robots.can_fetch('course-facts-check', url)


def page(url):
    path = os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest())
    if not os.path.exists(path):
        if not allowed(url): raise RuntimeError('robots.txt does not allow it')
        code = download(url, path)
        time.sleep(0.5)
        if code[:1] != '2':
            if os.path.exists(path): os.remove(path)
            raise RuntimeError(f'HTTP {code}')
    raw = open(path, 'rb').read()
    if raw[:4] == b'%PDF':
        from pypdf import PdfReader
        return '\n'.join(p.extract_text() or '' for p in PdfReader(io.BytesIO(raw)).pages)
    text = raw.decode('utf-8', 'replace')
    text = re.sub(r'(?is)<(script|style|noscript|svg)\b.*?</\1>', ' ', text)
    return html.unescape(re.sub(r'<[^>]+>', ' ', text))


def squash(text):
    """Ignore spacing, soft hyphens and the style of dashes and quotes."""
    text = text.replace('­', '').replace('​', '')
    text = re.sub('[‐-―]', '-', text).replace('’', "'").replace('‘', "'")
    return re.sub(r'\s+', '', text).lower()


def main():
    files = sys.argv[1:] or ['living-costs', 'programmes', 'scholarships']
    missing = checked = 0
    for name in files:
        path = os.path.join(HERE, f'{name}.json')
        if not os.path.exists(path): continue
        for entry in json.load(open(path, encoding='utf-8')):
            label = entry.get('slug') or ' '.join(filter(None, [entry.get('country'), entry.get('city')]))
            proofs = entry['proof']
            if isinstance(proofs, list): proofs = {entry['url']: proofs}
            for url, quotes in proofs.items():
                try: text = squash(page(url))
                except Exception as error:
                    print(f'{label}: could not read {url} ({error})'); missing += len(quotes); continue
                for quote in quotes:
                    checked += 1
                    if squash(quote) not in text:
                        missing += 1
                        print(f'{label}: not found: "{quote}"\n    {url}')
    print(f'{checked} statements checked, {missing} to look at')
    sys.exit(1 if missing else 0)


main()
