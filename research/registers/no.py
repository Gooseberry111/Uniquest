"""Norway: institutions in DBH, the Database for Statistics on Higher Education (HK-dir).

Every current university, specialised university institution and university college in DBH's
institution register (table 211): state institutions are public, the private university
colleges private. Bodies listed for statistics only (county councils, student welfare
organisations, agencies) are left out. DBH gives a postcode, not a town, so the town is read
from Posten Norge's postcode register. Licence: Norwegian Licence for Open Government Data
(NLOD 2.0), HK-dir.
"""
import json
import re
import urllib.request

from common import USER_AGENT, clean, download

COUNTRY = 'norway'
REGISTER = 'no-dbh'
REGISTER_NAME = 'DBH, Direktoratet for høyere utdanning og kompetanse'
REGISTER_URL = 'https://dbh.hkdir.no/tall-og-statistikk/statistikk-meny/institusjoner'
LICENCE = 'Norwegian Licence for Open Government Data (NLOD 2.0), HK-dir; postcodes from Posten Norge.'
DATA_URL = 'https://dbh.hkdir.no/api/Tabeller/hentJSONTabellData'
QUERY = {
    'tabell_id': 211, 'api_versjon': 1, 'statuskode': 1, 'begrensning': '1000', 'kodetekst': 'J',
    'desimal_separator': '.', 'variabler': ['*'], 'sortBy': ['Institusjonskode'],
    'filter': [{'variabel': 'Institusjonskode', 'selection': {'filter': 'all', 'values': ['*']}}],
}
POSTCODE_PAGE = 'https://www.bring.no/tjenester/adressetjenester/postnummer'
# Institution types: 11 universities, 12 state specialised university institutions,
# 02 state university colleges, 83 private specialised university institutions,
# 82 private university colleges.
TYPES = {'11': 'public', '12': 'public', '02': 'public', '83': 'private', '82': 'private'}
SMALL_WORDS = {'i', 'på'}
# DBH gives no web addresses. These institutions are also records collected by hand; their
# checked addresses are used, so the import recognises them.
SAME_AS = {'1110': 'https://www.uio.no', '1120': 'https://www.uib.no', '1150': 'https://www.ntnu.edu'}


def postcode_towns():
    """Postcode to post town, from Posten Norge's register."""
    req = urllib.request.Request(POSTCODE_PAGE, headers={'User-Agent': USER_AGENT})
    with urllib.request.urlopen(req, timeout=60) as res:
        page = res.read().decode('utf-8', 'replace')
    link = re.search(r'href="([^"]+/Postnummerregister-ansi\.txt)"', page)
    assert link, 'postcode register link not found'
    path = download('https://www.bring.no' + link.group(1), 'no-postnummerregister.txt')
    towns = {}
    with open(path, encoding='cp1252') as f:
        for line in f:
            parts = line.rstrip('\n').split('\t')
            if len(parts) >= 2:
                towns[parts[0]] = parts[1]
    return towns


def town(value):
    """'KRISTIANSAND S' as 'Kristiansand', 'BØ I TELEMARK' as 'Bø i Telemark'."""
    v = re.sub(r'\s+[NSØV]$', '', clean(value) or '')
    words = v.lower().split(' ')
    v = ' '.join(w if i and w in SMALL_WORDS else '-'.join(p.capitalize() for p in w.split('-'))
                 for i, w in enumerate(words))
    return v or None


def fetch():
    with open(download(DATA_URL, 'no-dbh-institusjoner.json', QUERY), encoding='utf-8') as f:
        rows = json.load(f)
    towns = postcode_towns()
    out = []
    for r in rows:
        kind = TYPES.get(r['Institusjonstypekode'] or '')
        if not kind or r['Gyldig til'] != '99999':
            continue
        out.append({
            'ref': r['Institusjonskode'],
            'name': clean(r['Institusjonsnavn']),
            'short_name': clean(r['Kortnavn']),
            'city': town(towns.get(r['Postnummer'] or '')),
            'type': kind,
            'website': None,
            'founded': None,
            'url': REGISTER_URL,
        })
    return out
