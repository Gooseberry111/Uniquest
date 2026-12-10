"""Japan: universities that accept international students, from Study in Japan (JASSO, the
Japan Student Services Organization, under the Ministry of Education, MEXT).

Every school in the Study in Japan school search with at least one bachelor's, master's or
doctoral programme open to international students. The schools supply their own entries, so
names are cleaned: broken characters and HTML codes are repaired, names written in capitals
are set in normal case, a bracketed abbreviation becomes the short name, and other bracketed
notes are dropped. A few plain typing errors are corrected in FIXES, each one listed. National
and public universities are public, the others private. The website is the address most of
the school's programme pages share, taken to the
school's own domain when its home page answers there. The search gives no town, so the town stays empty.
Terms: Study in Japan website policy, JASSO.
"""
import collections
import csv
import html
import io
import json
import os
import re
import urllib.request

from common import CACHE, USER_AGENT, clean, download, slugify, website

COUNTRY = 'japan'
REGISTER = 'jp-jasso'
REGISTER_NAME = 'Study in Japan school search, Japan Student Services Organization (JASSO)'
REGISTER_URL = 'https://www.studyinjapan.go.jp/en/search-for-schools/school_search.php?course=1&lang=en'
LICENCE = 'Study in Japan website policy, Japan Student Services Organization (JASSO).'
DATA_URL = (
    'https://www.studyinjapan.go.jp/en/search-for-schools/download_school_info.php'
    '?course=1&lang=en&limit=25&offset=0&narabikae=2&go=go&school_name='
)
DEGREES = {
    "Bachelor's Degree", "Master's Degree", 'Doctoral Degree', "Master's and Doctoral Degree",
    "Master's Degree (Professional)", 'Master of Education (Professional Degree)', 'Juris Doctor',
}
TYPES = {'National': 'public', 'Public': 'public', 'Private': 'private'}
# Plain typing errors in the school's own entry, and entries that name two schools at once.
FIXES = {
    'Ashiya Univerishity': 'Ashiya University',
    'The Universtiy of Osaka': 'The University of Osaka',
    'Fukuoka International University of and Welfare': 'Fukuoka International University of Health and Welfare',
    'Hamamatsu University School of Medicine & Nursing': 'Hamamatsu University School of Medicine',
    'Toyohashi Sozo University & Toyohasi Sozo Junior College': 'Toyohashi Sozo University',
    'Graduate School of Management, GLOBIS University': 'GLOBIS University',
}
KEEP_CAPITALS = {'SOKENDAI', 'GLOBIS', 'NUCB'}
SMALL_WORDS = {'of', 'and', 'the', 'for', 'in', 'at'}


def repair(value):
    """Undo the broken characters of the school search file (Japanese full-width marks read in
    the wrong encoding) and its HTML codes."""
    v = html.unescape(value or '')
    v = v.replace('�@', ' ').replace('�f', '’').replace('��', '&')
    return clean(v)


def normal_case(name):
    if name.isupper():
        name = name.title()
    words = []
    for i, w in enumerate(name.split(' ')):
        if w.isupper() and len(w) >= 5 and w not in KEEP_CAPITALS:
            w = w.capitalize()
        if i and w.lower() in SMALL_WORDS:
            w = w.lower()
        words.append(w)
    return ' '.join(words)


def names(value):
    """The school's name and, from a bracketed abbreviation, its short name."""
    v = repair(value)
    v = FIXES.get(v, v)
    short = None
    for note in re.findall(r'\(([^)]*)\)', v):
        note = note.strip()
        if re.fullmatch(r'[A-Z]{2,6}', note):
            short = note
    v = clean(re.sub(r'\s*\([^)]*\)', '', v))
    return normal_case(FIXES.get(v, v)), short


def domain(host):
    """The school's own domain: 'www.t.u-tokyo.ac.jp' as 'u-tokyo.ac.jp', 'www.waseda.jp' as 'waseda.jp'."""
    labels = host.split('.')
    keep = 3 if len(labels) >= 3 and labels[-2] in ('ac', 'ed', 'go', 'or', 'co') else 2
    return '.'.join(labels[-keep:])


def answers(url, checked):
    """Whether a home page answers (kept in .cache, so each address is asked once)."""
    if url not in checked:
        req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT}, method='GET')
        try:
            with urllib.request.urlopen(req, timeout=20) as res:
                checked[url] = res.status < 400
        except Exception:
            checked[url] = False
    return checked[url]


def home(urls, checked):
    """The school's home page: the domain most of its programme pages share, at www. or bare,
    whichever answers; else the most common programme page host."""
    hosts = collections.Counter()
    for u in urls:
        site = website(u)
        if site:
            hosts[re.sub(r'^https?://', '', site).split('/')[0].lower()] += 1
    if not hosts:
        return None
    host = hosts.most_common(1)[0][0]
    root = domain(host)
    for candidate in (f'https://www.{root}', f'https://{root}'):
        if answers(candidate, checked):
            return candidate
    return f'https://{host}'


def fetch():
    with open(download(DATA_URL, 'jp-jasso-school-search.csv'), encoding='utf-8-sig', errors='replace') as f:
        rows = list(csv.DictReader(io.StringIO(f.read())))
    schools = {}
    for r in rows:
        if r['Degree'] not in DEGREES:
            continue
        name, short = names(r['School Name'])
        s = schools.setdefault(name, {'short': None, 'types': set(), 'urls': []})
        s['short'] = s['short'] or short
        s['types'].add(r['Type'])
        s['urls'].append(r['Web site(faculty/department)'])
    path = os.path.join(CACHE, 'jp-home-pages.json')
    checked = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    out = []
    for name, s in schools.items():
        kinds = {TYPES.get(t) for t in s['types']}
        out.append({
            'ref': slugify(name, 60),
            'name': name,
            'short_name': s['short'],
            'city': None,
            'type': kinds.pop() if len(kinds) == 1 else None,
            'website': home(s['urls'], checked),
            'founded': None,
            'url': REGISTER_URL,
        })
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(checked, f, indent=1)
    return out
