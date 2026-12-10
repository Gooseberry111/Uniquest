"""New Zealand: the Directory of Tertiary Education Providers, Ministry of Education (Education Counts).

Every university, wānanga and institute of technology or polytechnic: the public tertiary
institutions, which teach to degree level. Private training establishments are left out (the
directory does not say which of them award degrees), and so is Te Pūkenga's work-based
learning division, which teaches in the workplace rather than on a campus.
Licence: Creative Commons Attribution 4.0 International, Ministry of Education.
"""
import csv
import re
import urllib.request

from common import USER_AGENT, city_name, clean, download, website

COUNTRY = 'new-zealand'
REGISTER = 'nz-moe'
REGISTER_NAME = 'Directory of Tertiary Education Providers, Ministry of Education'
REGISTER_URL = 'https://www.educationcounts.govt.nz/directories/list-of-tertiary-providers'
LICENCE = 'Creative Commons Attribution 4.0 International, Ministry of Education (Education Counts).'
TYPES = {'University', 'Wananga', 'Institute of Technology/Polytechnic'}
WORK_BASED_LEARNING = {'6044'}
TOWNS = {'Lincoln University': 'Lincoln'}


def data_url():
    """The directory's current CSV file, linked from its page (the file name carries its date)."""
    req = urllib.request.Request(REGISTER_URL, headers={'User-Agent': USER_AGENT})
    with urllib.request.urlopen(req, timeout=60) as res:
        page = res.read().decode('utf-8', 'replace')
    link = re.search(r'href="([^"]+tertiary-providers-directory-(\d+)\.csv)"', page)
    assert link, 'directory file not found'
    return 'https://www.educationcounts.govt.nz' + link.group(1), link.group(2)


def fetch():
    url, stamp = data_url()
    with open(download(url, f'nz-tertiary-providers-{stamp}.csv'), encoding='utf-8-sig') as f:
        lines = f.read().splitlines()
    header = next(i for i, line in enumerate(lines) if line.startswith('Number,Name,'))
    out = []
    for r in csv.DictReader(lines[header:]):
        if r['Type'] not in TYPES or r['Number'] in WORK_BASED_LEARNING:
            continue
        town = clean(r['Town / City'])
        out.append({
            'ref': r['Number'],
            'name': clean(r['Name']),
            'short_name': None,
            'city': city_name(TOWNS.get(town, town)),
            'type': 'public',
            'website': website(r['Website']),
            'founded': None,
            'url': REGISTER_URL,
        })
    return out
