"""Netherlands: higher education institutions, DUO (Dienst Uitvoering Onderwijs).

Every government funded university (wo) and university of applied sciences (hbo) in DUO's
open education data. Funded institutions are public; the privately run institutions the
Ministry designates without funding are not in this file. Licence: CC BY 4.0, DUO.
"""
import csv

from common import clean, city_name, download, website

COUNTRY = 'netherlands'
REGISTER = 'nl-duo'
REGISTER_NAME = 'Open onderwijsdata, DUO, Ministerie van Onderwijs, Cultuur en Wetenschap'
REGISTER_URL = 'https://duo.nl/open_onderwijsdata/hoger-onderwijs/adressen/'
LICENCE = 'Creative Commons Attribution 4.0, Dienst Uitvoering Onderwijs (DUO).'
DATA_URL = 'https://duo.nl/open_onderwijsdata/images/01.-instellingen-hbo-en-wo.csv'
PROVINCE_SUFFIX = (' GLD', ' NB', ' ZH', ' NH', ' UT', ' OV', ' LB', ' FR', ' GR', ' DR', ' ZL', ' FL')
# The same institution as a record collected by hand, which uses its other web address.
SAME_AS = {'21PB': 'https://www.universiteitleiden.nl'}


def place(value):
    """'VELP GLD' as 'Velp', "'S-HERTOGENBOSCH" as "'s-Hertogenbosch"."""
    v = clean(value) or ''
    for suffix in PROVINCE_SUFFIX:
        if v.endswith(suffix):
            v = v[: -len(suffix)]
    v = '-'.join(p.capitalize() for p in v.lower().split('-'))
    v = ' '.join(w.capitalize() if w[:1].isalpha() else w for w in v.split(' '))
    if v.startswith("'S-"):
        v = "'s-" + v[3:]
    return city_name(v)


def fetch():
    path = download(DATA_URL, 'nl-duo-instellingen-hbo-wo.csv')
    with open(path, encoding='cp1252') as f:
        rows = list(csv.DictReader(f, delimiter=';'))
    out = []
    for r in rows:
        if r['SOORT HO'] not in ('wo', 'hbo'):
            continue
        out.append({
            'ref': clean(r['INSTELLINGSCODE']),
            'name': clean(r['INSTELLINGSNAAM']),
            'short_name': None,
            'city': place(r['PLAATSNAAM']),
            'type': 'public',
            'website': website(r['INTERNETADRES']),
            'founded': None,
            'url': REGISTER_URL,
        })
    return out
