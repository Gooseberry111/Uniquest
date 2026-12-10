"""Shared helpers for reading official registers."""
import json
import os
import re
import unicodedata
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, '.cache')
USER_AGENT = 'Mozilla/5.0 (compatible; UniquestRegisterImport/1.0)'


def download(url, name, json_body=None, headers=None):
    """Download a register file once and keep it in .cache (not committed).

    With json_body, the register is asked with a JSON POST (for query APIs)."""
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        headers = {'User-Agent': USER_AGENT, **(headers or {})}
        data = None
        if json_body is not None:
            headers['Content-Type'] = 'application/json'
            data = json.dumps(json_body).encode()
        req = urllib.request.Request(url, headers=headers, data=data)
        with urllib.request.urlopen(req, timeout=300) as res, open(path + '.part', 'wb') as out:
            while chunk := res.read(1 << 20):
                out.write(chunk)
        os.replace(path + '.part', path)
    return path


# Letters that do not break down into a plain letter and an accent.
LETTERS = str.maketrans({'ł': 'l', 'Ł': 'L', 'ø': 'o', 'Ø': 'O', 'æ': 'ae', 'Æ': 'AE', 'ß': 'ss',
                         'đ': 'd', 'Đ': 'D', 'ı': 'i', 'œ': 'oe', 'Œ': 'OE', 'þ': 'th', 'ð': 'd'})


def slugify(text, limit=80):
    """ASCII, lower case, words joined by hyphens, cut at a word boundary."""
    text = unicodedata.normalize('NFKD', text.translate(LETTERS)).encode('ascii', 'ignore').decode()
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
    v = re.sub(r'[?&](utm_[a-z]+=[^&]*&?)+$', '', v.replace('&amp;', '&')).rstrip('?&/')
    host = re.sub(r'^https?://', '', v, flags=re.I).split('/')[0]
    if ' ' in v or not re.search(r'\.[a-z]{2,}$', host, re.I):
        return None
    return v


def clean(value):
    """Trimmed text with single spaces, or None. A long dash between words becomes a comma
    ("OsloMet, storbyuniversitetet"); one inside a word becomes a hyphen. The site uses no long dashes."""
    v = re.sub(r'\s+', ' ', value or '').strip()
    v = re.sub(r'\s+[\u2013\u2014]\s+', ', ', v)
    v = re.sub(r'[\u2013\u2014]', '-', v)
    return v or None


# Cities the site already lists under their English name, so a register in the local
# language joins the same city page instead of opening a second one.
ENGLISH_CITY = {
    "'s-gravenhage": 'The Hague', 'den haag': 'The Hague', 'milano': 'Milan', 'roma': 'Rome',
    'napoli': 'Naples', 'torino': 'Turin', 'firenze': 'Florence', 'venezia': 'Venice',
    'genova': 'Genoa', 'padova': 'Padua', 'münchen': 'Munich', 'köln': 'Cologne',
    'nürnberg': 'Nuremberg', 'wien': 'Vienna', 'lisboa': 'Lisbon', 'warszawa': 'Warsaw',
    'kraków': 'Krakow', 'bruxelles': 'Brussels', 'brussel': 'Brussels', 'antwerpen': 'Antwerp',
    'gent': 'Ghent', 'københavn': 'Copenhagen', 'göteborg': 'Gothenburg', 'sevilla': 'Seville',
    'helsingfors': 'Helsinki', 'praha': 'Prague',
}


def city_name(value):
    """A register's city, in English where the site uses the English name."""
    v = clean(value)
    return ENGLISH_CITY.get(v.lower(), v) if v else None


LEGAL_SUFFIX =re.compile(r'[,\s]+(pty\.?\s+ltd\.?|ltd\.?|limited|incorporated|inc\.?|llc)$', re.I)


def display_name(value):
    """The name without a trailing company form, such as "Limited" or "Pty Ltd"."""
    v = clean(value)
    return LEGAL_SUFFIX.sub('', v) if v else v
