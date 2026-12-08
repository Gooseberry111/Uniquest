"""Australia: CRICOS, the Commonwealth Register of Institutions and Courses for Overseas Students.

Every registered provider with at least one current course at bachelor's level or higher, so
universities and the other higher education providers that may enrol international students.
Government providers are public, the others private. The city is the one where most of the
provider's degree courses are taught, as the register's course locations give it.
Licence: Creative Commons Attribution 2.5 Australia (Department of Education, data.gov.au).
"""
import collections
import csv
import re

from common import clean, display_name, download, website

COUNTRY = 'australia'
REGISTER = 'au-cricos'
REGISTER_NAME = 'CRICOS, Australian Government Department of Education'
REGISTER_URL = 'https://cricos.education.gov.au/'
LICENCE = 'Creative Commons Attribution 2.5 Australia, Department of Education (data.gov.au).'
BASE = 'https://data.gov.au/data/dataset/e5ae7059-bfa8-4fa4-a5c0-c13cf3520193/resource'
FILES = {
    'institutions': f'{BASE}/7f6941f3-5327-4db7-b556-5f16d77f63c1/download/cricos-institutions.csv',
    'courses': f'{BASE}/48cacf69-2082-415e-9595-f17d0c3a4af0/download/cricos-courses.csv',
    'course-locations': f'{BASE}/4cd2de02-8ba3-4eb2-bac2-fe272cae3f5f/download/cricos-course-locations.csv',
}
DEGREE_LEVELS = {
    'Bachelor Degree', 'Bachelor Honours Degree', 'Masters Degree (Coursework)',
    'Masters Degree (Research)', 'Masters Degree (Extended)', 'Doctoral Degree',
}
STATES = {
    'ACT': 'Australian Capital Territory', 'NSW': 'New South Wales', 'NT': 'Northern Territory',
    'QLD': 'Queensland', 'SA': 'South Australia', 'TAS': 'Tasmania', 'VIC': 'Victoria',
    'WA': 'Western Australia',
}
SMALL_WORDS = {'of', 'and', 'the', 'on', 'upon'}


def load(kind):
    with open(download(FILES[kind], f'au-cricos-{kind}.csv'), encoding='utf-8-sig', errors='replace') as f:
        return list(csv.DictReader(f))


def place(name):
    """'MACQUARIE PARK' as 'Macquarie Park'."""
    words = (clean(name) or '').lower().split(' ')
    return ' '.join(w if i and w in SMALL_WORDS else w[:1].upper() + w[1:] for i, w in enumerate(words)) or None


def first_name(value):
    """The first of the listed trading names, and its abbreviation in brackets if it has one."""
    name = display_name(re.split(r'[;,]', value)[0])
    m = re.match(r'^(.*?)\s*\(([^)]+)\)$', name)
    return (m.group(1), m.group(2)) if m else (name, None)


def fetch():
    courses = [c for c in load('courses') if c['Expired'] != 'Yes' and c['Course Level'] in DEGREE_LEVELS]
    degree_courses = {(c['CRICOS Provider Code'], c['CRICOS Course Code']) for c in courses}
    cities = collections.defaultdict(collections.Counter)
    for loc in load('course-locations'):
        key = (loc['CRICOS Provider Code'], loc['CRICOS Course Code'])
        if key in degree_courses and loc['Location City']:
            cities[key[0]][(place(loc['Location City']), loc['Location State'])] += 1

    out = []
    for i in load('institutions'):
        code = i['CRICOS Provider Code']
        if code not in cities:
            continue
        (city, state), _ = sorted(cities[code].items(), key=lambda kv: (-kv[1], kv[0]))[0]
        state = STATES.get(state)
        name, short = first_name(i['Trading Name'] or i['Institution Name'])
        out.append({
            'ref': code,
            'name': name,
            'short_name': short,
            'city': f'{city}, {state}' if city and state else city,
            'type': {'Government': 'public', 'Private': 'private'}.get(i['Institution Type']),
            'website': website(i['Website']),
            'founded': None,
            'url': f'https://cricos.education.gov.au/Institution/InstitutionDetails.aspx?ProviderID={code}',
        })
    return out
