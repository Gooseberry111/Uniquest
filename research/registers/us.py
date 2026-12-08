"""United States: College Scorecard, U.S. Department of Education.

Every institution that is currently operating and awards a bachelor's degree or higher
(HIGHDEG 3 or 4, CURROPER 1). Public (CONTROL 1) is public; private non-profit and
for-profit (CONTROL 2 and 3) are private. Data from the U.S. federal government is in the
public domain.
"""
import csv
import io
import zipfile

from common import clean, download, website

COUNTRY = 'united-states'
REGISTER = 'us-scorecard'
REGISTER_NAME = 'College Scorecard, U.S. Department of Education'
REGISTER_URL = 'https://collegescorecard.ed.gov/data/'
LICENCE = 'Public domain (U.S. federal government data).'
DATA_URL = 'https://ed-public-download.scorecard.network/downloads/Most-Recent-Cohorts-Institution_11022026.zip'

STATES = {
    'AL': 'Alabama', 'AK': 'Alaska', 'AZ': 'Arizona', 'AR': 'Arkansas', 'CA': 'California',
    'CO': 'Colorado', 'CT': 'Connecticut', 'DE': 'Delaware', 'DC': 'District of Columbia',
    'FL': 'Florida', 'GA': 'Georgia', 'HI': 'Hawaii', 'ID': 'Idaho', 'IL': 'Illinois',
    'IN': 'Indiana', 'IA': 'Iowa', 'KS': 'Kansas', 'KY': 'Kentucky', 'LA': 'Louisiana',
    'ME': 'Maine', 'MD': 'Maryland', 'MA': 'Massachusetts', 'MI': 'Michigan', 'MN': 'Minnesota',
    'MS': 'Mississippi', 'MO': 'Missouri', 'MT': 'Montana', 'NE': 'Nebraska', 'NV': 'Nevada',
    'NH': 'New Hampshire', 'NJ': 'New Jersey', 'NM': 'New Mexico', 'NY': 'New York',
    'NC': 'North Carolina', 'ND': 'North Dakota', 'OH': 'Ohio', 'OK': 'Oklahoma', 'OR': 'Oregon',
    'PA': 'Pennsylvania', 'RI': 'Rhode Island', 'SC': 'South Carolina', 'SD': 'South Dakota',
    'TN': 'Tennessee', 'TX': 'Texas', 'UT': 'Utah', 'VT': 'Vermont', 'VA': 'Virginia',
    'WA': 'Washington', 'WV': 'West Virginia', 'WI': 'Wisconsin', 'WY': 'Wyoming',
    'PR': 'Puerto Rico', 'GU': 'Guam', 'VI': 'U.S. Virgin Islands', 'AS': 'American Samoa',
    'MP': 'Northern Mariana Islands', 'FM': 'Micronesia', 'MH': 'Marshall Islands', 'PW': 'Palau',
}


def fetch():
    path = download(DATA_URL, 'us-scorecard-institution.zip')
    with zipfile.ZipFile(path) as z:
        name = next(n for n in z.namelist() if n.endswith('Institution.csv') and '__MACOSX' not in n)
        text = io.TextIOWrapper(z.open(name), encoding='utf-8-sig')
        rows = list(csv.DictReader(text))
    out = []
    for r in rows:
        if r['CURROPER'] != '1' or r['HIGHDEG'] not in ('3', '4'):
            continue
        city = clean(r['CITY'])
        state = STATES.get(r['STABBR'])
        out.append({
            'ref': r['UNITID'],
            'name': clean(r['INSTNM']),
            'short_name': None,
            'city': f'{city}, {state}' if city and state else city,
            'type': 'public' if r['CONTROL'] == '1' else 'private',
            'website': website(r['INSTURL']),
            'founded': None,
            'url': f'https://collegescorecard.ed.gov/school/?{r["UNITID"]}',
        })
    return out
