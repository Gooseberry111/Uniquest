"""Shared helpers for reading official registers."""
import os
import re
import unicodedata
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, '.cache')
USER_AGENT = 'Mozilla/5.0 (compatible; UniquestRegisterImport/1.0)'


def download(url, name):
    """Download a register file once and keep it in .cache (not committed)."""
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
        with urllib.request.urlopen(req, timeout=300) as res, open(path + '.part', 'wb') as out:
            while chunk := res.read(1 << 20):
                out.write(chunk)
        os.replace(path + '.part', path)
    return path


def slugify(text, limit=80):
    """ASCII, lower case, words joined by hyphens, cut at a word boundary."""
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode()
    text = re.sub(r'&', ' and ', text.lower())
    words = re.findall(r'[a-z0-9]+', text)
    slug = ''
    for w in words:
        nxt = f'{slug}-{w}' if slug else w
        if len(nxt) > limit:
            break
        slug = nxt
    return slug


def website(value):
    """An https address from a register's website field, or None when it is not usable."""
    v = (value or '').strip().strip('/')
    if not v:
        return None
    if not re.match(r'^https?://', v, re.I):
        v = 'https://' + v
    host = re.sub(r'^https?://', '', v, flags=re.I).split('/')[0]
    if '.' not in host or ' ' in v:
        return None
    return v


def clean(value):
    """Trimmed text with single spaces, or None."""
    v = re.sub(r'\s+', ' ', value or '').strip()
    return v or None


LEGAL_SUFFIX = re.compile(r'[,\s]+(pty\.?\s+ltd\.?|ltd\.?|limited|incorporated|inc\.?|llc)$', re.I)


def display_name(value):
    """The name without a trailing company form, such as "Limited" or "Pty Ltd"."""
    v = clean(value)
    return LEGAL_SUFFIX.sub('', v) if v else v
