"""United Kingdom (England): the Office for Students Register.

Every registered provider that holds degree awarding powers (bachelor's, taught or research)
or the right to use "university" in its title. Providers with foundation degree powers only,
and those without degree awarding powers, are left out. The register does not class providers
as public or private, so the type stays empty. Published under the Higher Education and Research
Act 2017, section 3; Open Government Licence.
Scotland, Wales and Northern Ireland have their own registers.
"""
import re

import openpyxl

from common import clean, display_name, download, website

COUNTRY = 'united-kingdom'
REGISTER = 'uk-ofs'
REGISTER_NAME = 'The OfS Register, Office for Students'
REGISTER_URL = 'https://www.officeforstudents.org.uk/for-providers/regulatory-resources/guide-to-the-ofs-register/'
LICENCE = 'Open Government Licence v3.0, Office for Students.'
DATA_URL = 'https://register-api.officeforstudents.org.uk/api/Download/'
COUNTIES = {
    'bedfordshire', 'berkshire', 'buckinghamshire', 'cambridgeshire', 'cheshire', 'cornwall',
    'cumbria', 'derbyshire', 'devon', 'dorset', 'county durham', 'east sussex', 'essex',
    'gloucestershire', 'hampshire', 'herefordshire', 'hertfordshire', 'isle of wight', 'kent',
    'lancashire', 'leicestershire', 'lincolnshire', 'merseyside', 'middlesex', 'norfolk',
    'north yorkshire', 'northamptonshire', 'northumberland', 'nottinghamshire', 'oxfordshire',
    'rutland', 'shropshire', 'somerset', 'south yorkshire', 'staffordshire', 'suffolk', 'surrey',
    'tyne and wear', 'warwickshire', 'west midlands', 'west sussex', 'west yorkshire', 'wiltshire',
    'worcestershire', 'sussex', 'east riding of yorkshire', 'greater london', 'greater manchester',
    'bristol', 'england', 'united kingdom', 'uk',
}
POSTCODE = re.compile(r'^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$', re.I)


def town(address):
    """The post town: the last address line before the postcode that is not a county."""
    lines = [clean(x) for x in (address or '').split('\n')]
    lines = [x.rstrip(',') for x in lines if x]
    lines = [x for x in lines if not POSTCODE.match(x) and x.lower() not in COUNTIES]
    return lines[-1] if len(lines) > 1 else None


def fix(text):
    """The register file has its apostrophes replaced by U+FFFD; put them back."""
    return text.replace('�', '’') if isinstance(text, str) else text


def names(legal, trading):
    """A readable name (not an acronym), and the acronym as the short name."""
    options = [clean(x) for x in re.split(r'\n', trading or '') if clean(x) and clean(x) != 'Not applicable']
    full = [x for x in options if not x.isupper()]
    short = next((x for x in options if x.isupper() and len(x) <= 10), None)
    name = full[0] if full else display_name(legal)
    return name, short


def fetch():
    path = download(DATA_URL, 'uk-ofs-register.xlsx')
    ws = openpyxl.load_workbook(path, read_only=True).worksheets[0]
    rows = list(ws.iter_rows(values_only=True))
    header = next(i for i, r in enumerate(rows) if r[0] and 'legal name' in str(r[0]))
    out = []
    for r in rows[header + 1:]:
        if not r[0]:
            continue
        r = [fix(x) for x in r]
        powers = (r[13] or '').strip()
        uni_title = (r[17] or '').strip() == 'Yes'
        has_degree_powers = powers.startswith(('Research', 'Taught', "Bachelor's"))
        if not (has_degree_powers or uni_title):
            continue
        name, short = names(r[0], r[2])
        out.append({
            'ref': str(r[3]),
            'name': name,
            'short_name': short,
            'city': town(r[4]),
            'type': None,
            'website': website(r[6]),
            'founded': None,
            'url': 'https://www.officeforstudents.org.uk/for-providers/regulatory-resources/the-ofs-register/',
        })
    return out
