"""Spain: the Registro de Universidades, Centros y Títulos (RUCT), Ministerio de Ciencia,
Innovación y Universidades.

Every university in the register, public and private, read from its RUCT entry: type,
acronym, town and website. Groupings that are not universities (authorised foreign centres,
arts and defence centres, "other centres") are left out. The register gives the year of the
law that recognised each university, not the year it was founded, so that stays empty.
Public information from a public administrative register (Real Decreto 1509/2008).
"""
import html
import os
import re
import time
import urllib.request

from common import CACHE, USER_AGENT, city_name, clean, website

COUNTRY = 'spain'
REGISTER = 'es-ruct'
REGISTER_NAME = 'RUCT, Ministerio de Ciencia, Innovación y Universidades'
REGISTER_URL = 'https://www.educacion.gob.es/ruct/consultauniversidades?actual=universidades'
LICENCE = 'Public administrative register (Real Decreto 1509/2008), reuse under Ley 37/2007.'
BASE = 'https://www.educacion.gob.es/ruct'
LIST_QUERY = 'actual=universidades&cccaa=&tipo_univ=&textoCodigoUniversidad=&codigoUniversidad=&consulta=1'
NOT_UNIVERSITIES = re.compile(r'^(Centros|Otros Centros)', re.I)
# The same institution as a record collected by hand, which uses its current web address.
SAME_AS = {'004': 'https://www.ub.edu'}
TYPES = {'Pública': 'public', 'Privada': 'private'}


def kind(value):
    """'Pública' or 'Privada', including "Privada (de la Iglesia Católica)"."""
    return TYPES.get((value or '').split(' ')[0])


def get(url, name):
    """A register page, read once and kept in .cache."""
    os.makedirs(os.path.join(CACHE, 'es-ruct'), exist_ok=True)
    path = os.path.join(CACHE, 'es-ruct', name)
    if not os.path.exists(path):
        req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
        with urllib.request.urlopen(req, timeout=60) as res:
            body = res.read()
        with open(path, 'wb') as f:
            f.write(body)
        time.sleep(0.5)
    with open(path, encoding='iso-8859-15', errors='replace') as f:
        return f.read()


def text(fragment):
    return clean(html.unescape(re.sub(r'<[^>]+>', ' ', fragment)).replace('\xa0', ' '))


def universities():
    """(code, name) for every entry of the register's list, page by page."""
    found, page = {}, 1
    while True:
        t = get(f'{BASE}/listauniversidades?{LIST_QUERY}&d-8320336-p={page}', f'list-{page}.html')
        rows = re.findall(
            r'/ruct/universidad\.action(?:;jsessionid=[^?"]*)?\?codigoUniversidad=(\d+)[^>]*>(.*?)</a>', t, re.S)
        new = {code: text(name) for code, name in rows if code not in found}
        if not new:
            return found
        found.update(new)
        page += 1


def field(page, label):
    m = re.search(re.escape(label) + r'\s*:\s*</[^>]+>(.*?)</(?:td|dd|span|p|div)>', page, re.S)
    return text(m.group(1)) if m else None


def acronym(value):
    """The register's acronym, when it is one (some entries hold a stray mark)."""
    return value if value and re.match(r'^[A-Za-z0-9]', value) else None


def fetch():
    out = []
    for code, name in sorted(universities().items()):
        if NOT_UNIVERSITIES.match(name or ''):
            continue
        page = get(f'{BASE}/universidad.action?codigoUniversidad={code}&actual=universidades', f'{code}.html')
        town = field(page, 'Localidad')
        # Bilingual towns are written "Castilian/Regional"; keep the first form.
        town = city_name(town.split('/')[0]) if town else None
        out.append({
            'ref': code,
            'name': name,
            'short_name': acronym(field(page, 'Acrónimo')),
            'city': town,
            'type': kind(field(page, 'Tipo')),
            'website': website(field(page, 'URL')),
            'founded': None,
            'url': f'{BASE}/universidad.action?codigoUniversidad={code}&actual=universidades',
        })
    return out


