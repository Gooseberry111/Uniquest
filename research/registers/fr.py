"""France: the main higher education institutions, Ministère de l'Enseignement supérieur et de la Recherche.

Every institution in the ministry's list of principal higher education institutions:
universities, grandes écoles, grands établissements and other schools, public and private.
Each links to its entry in Paysage, the ministry's register of higher education bodies.
Licence: Licence Ouverte / Open Licence 2.0 (Etalab), MESR.
"""
import csv
import re

from common import city_name, clean, download, website

COUNTRY = 'france'
REGISTER = 'fr-mesr'
REGISTER_NAME = "Paysage, Ministère de l'Enseignement supérieur et de la Recherche"
REGISTER_URL = 'https://data.enseignementsup-recherche.gouv.fr/explore/dataset/fr-esr-principaux-etablissements-enseignement-superieur/'
LICENCE = 'Licence Ouverte / Open Licence 2.0 (Etalab), Ministère de l’Enseignement supérieur et de la Recherche.'
DATA_URL = (
    'https://data.enseignementsup-recherche.gouv.fr/api/explore/v2.1/catalog/datasets/'
    'fr-esr-principaux-etablissements-enseignement-superieur/exports/csv?delimiter=%3B'
)
SECTOR = {'public': 'public', 'privé': 'private'}


def fetch():
    path = download(DATA_URL, 'fr-mesr-etablissements.csv')
    with open(path, encoding='utf-8-sig') as f:
        rows = list(csv.DictReader(f, delimiter=';'))
    out = []
    for r in rows:
        ref = clean(r['etablissement_id_paysage'])
        if not ref or not re.fullmatch(r'[A-Za-z0-9]+', ref):
            continue
        year = re.match(r'^(\d{4})', r['date_creation'] or '')
        out.append({
            'ref': ref,
            'name': clean(r['uo_lib']),
            'short_name': clean(r['sigle']),
            'city': city_name(r['com_nom']),
            'type': SECTOR.get((r['secteur_d_etablissement'] or '').strip()),
            'website': website(r['url']),
            'founded': int(year.group(1)) if year else None,
            'url': f'https://paysage.enseignementsup-recherche.gouv.fr/structures/{ref}',
        })
    return out
