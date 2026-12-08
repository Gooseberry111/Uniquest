"""Poland: universities in POL-on, the Ministry of Science and Higher Education's register (RAD-on).

Every operating university (uczelnia): public, non-public and church universities, both
academic and professional (applied sciences). Research institutes and federations are left out.
Public universities are public and non-public ones private; church universities are neither,
so their type stays empty. The founding date is the one the register gives.
Licence: open data of RAD-on, Ministerstwo Nauki i Szkolnictwa Wyższego, free reuse.
"""
import json
import os
import re
import urllib.request

from common import CACHE, USER_AGENT, city_name, clean, website

COUNTRY = 'poland'
REGISTER = 'pl-polon'
REGISTER_NAME = 'POL-on (RAD-on), Ministerstwo Nauki i Szkolnictwa Wyższego'
REGISTER_URL = 'https://radon.nauka.gov.pl/dane/instytucje'
LICENCE = 'Open data, RAD-on, Ministerstwo Nauki i Szkolnictwa Wyższego (free reuse).'
DATA_URL = 'https://radon.nauka.gov.pl/opendata/polon/institutions?resultNumbers=100'
KINDS = {'Uczelnia publiczna': 'public', 'Uczelnia niepubliczna': 'private', 'Uczelnia kościelna': None}


def load():
    """All institutions, page by page, kept in .cache as one file."""
    path = os.path.join(CACHE, 'pl-polon-institutions.json')
    if not os.path.exists(path):
        rows, token = [], None
        while True:
            url = DATA_URL + (f'&token={token}' if token else '')
            req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
            with urllib.request.urlopen(req, timeout=120) as res:
                page = json.load(res)
            rows += page['results']
            token = page['pagination'].get('token')
            if not page['results'] or len(rows) >= page['pagination']['maxCount']:
                break
        os.makedirs(CACHE, exist_ok=True)
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(rows, f, ensure_ascii=False)
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def fetch():
    out = []
    for r in load():
        if r['status'] != 'Działająca' or r['iKindName'] not in KINDS:
            continue
        year = re.match(r'^(\d{4})', r['iStartDT'] or '')
        out.append({
            'ref': r['institutionUuid'],
            'name': clean(r['name']),
            'short_name': None,
            'city': city_name(r['city']),
            'type': KINDS[r['iKindName']],
            'website': website(r['www']),
            'founded': int(year.group(1)) if year else None,
            'url': REGISTER_URL,
        })
    return out
