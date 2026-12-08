"""Finland: universities and universities of applied sciences in Opintopolku's organisation
register (Opetushallitus, the Finnish National Agency for Education).

Every active university (oppilaitostyyppi 42) and university of applied sciences (41). All
are funded by the state, so they are public. Names are the English names the register gives,
the town is the institution's home municipality, and the website is its registered (Finnish)
address.
Licence: Creative Commons Attribution 4.0, Opetushallitus.
"""
import json
import os
import time
import urllib.request

from common import CACHE, USER_AGENT, city_name, clean, download, website

COUNTRY = 'finland'
REGISTER = 'fi-opintopolku'
REGISTER_NAME = 'Opintopolku organisation register, Opetushallitus'
REGISTER_URL = 'https://opintopolku.fi/'
LICENCE = 'Creative Commons Attribution 4.0, Opetushallitus (Finnish National Agency for Education).'
API = 'https://virkailija.opintopolku.fi/organisaatio-service/api'
SEARCH = API + '/hae?aktiiviset=true&suunnitellut=false&lakkautetut=false&oppilaitostyyppi=oppilaitostyyppi_{}%231'
MUNICIPALITIES = 'https://virkailija.opintopolku.fi/koodisto-service/rest/json/kunta/koodi'
HEADERS = {'User-Agent': USER_AGENT, 'Caller-Id': 'register-import'}
TYPES = ('42', '41')


def get_json(url, name):
    path = os.path.join(CACHE, 'fi-opintopolku', name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not os.path.exists(path):
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=60) as res:
            body = res.read()
        with open(path, 'wb') as f:
            f.write(body)
        time.sleep(0.3)
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def municipalities():
    with open(download(MUNICIPALITIES, 'fi-kunta.json'), encoding='utf-8') as f:
        codes = json.load(f)
    names = {}
    for c in codes:
        by_lang = {m['kieli']: m['nimi'] for m in c['metadata']}
        names[c['koodiUri']] = by_lang.get('FI') or by_lang.get('SV')
    return names


def site(detail):
    for lang in ('kieli_fi#1', 'kieli_sv#1', 'kieli_en#1'):
        for y in detail.get('yhteystiedot', []):
            if y.get('kieli') == lang and y.get('www'):
                return website(y['www'])
    return None


def fetch():
    towns = municipalities()
    out = []
    for t in TYPES:
        for o in get_json(SEARCH.format(t), f'type-{t}.json')['organisaatiot']:
            detail = get_json(f'{API}/{o["oid"]}', f'{o["oid"]}.json')
            name = o['nimi']
            out.append({
                'ref': o['oppilaitosKoodi'] or o['oid'],
                'name': clean(name.get('en') or name.get('fi') or name.get('sv')),
                'short_name': None,
                'city': city_name(towns.get(o.get('kotipaikkaUri'))),
                'type': 'public',
                'website': site(detail),
                'founded': None,
                'url': REGISTER_URL,
            })
    return out
