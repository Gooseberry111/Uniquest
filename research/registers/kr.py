"""South Korea: the national standard data on universities and colleges (Korean Council for
University Education, on the government's Public Data Portal).

Every university (main campus): universities, universities of education, industrial, cyber
and technical universities. Graduate schools, which belong to a university, and junior
colleges are left out. Names are the English names the register gives. National and public
universities are public and private ones private; those set up by a special act (KAIST and the
other science and technology institutes) are neither, so their type stays empty. The founding
year is the register's founding date. The town is read from the register's address and written
in its official romanisation. Published under the Act on Information Disclosure by Educational
Institutions; Korea Open Government License Type 1 (attribution).
"""
import hashlib
import json
import re

from common import clean, download, website

COUNTRY = 'south-korea'
REGISTER = 'kr-kcue'
REGISTER_NAME = 'National standard data on universities and colleges, Korean Council for University Education'
REGISTER_URL = 'https://www.data.go.kr/data/15107736/standard.do'
LICENCE = 'Korea Open Government License Type 1 (attribution), Public Data Portal (data.go.kr).'
COLUMNS = ['SCHL_NM', 'SCHL_ENG_NM', 'MAINBRANCH_NM', 'UNIV_SE_NM', 'SCHL_SE_NM', 'FNDN_FORM_SE_NM',
           'CTPV_NM', 'LCTN_ROAD_NM_ADDR', 'HMPG_ADDR', 'FNDN_YMD', 'CRTR_YMD']
DATA_URL = (
    'https://www.data.go.kr/download/standard.json?publicDataPk=15107736'
    + ''.join(f'&colNmList={c}' for c in COLUMNS)
    + '&svcTableNm=tn_pubr_public_univ_info_svc&totalCount=10000&perPage=10000&page=1'
)
TYPES = {'국립': 'public', '국립대법': 'public', '공립': 'public', '특별법국': 'public', '사립': 'private'}
# Towns in the official Revised Romanization, without "-si" and "-gun".
TOWNS = {
    '서울특별시': 'Seoul', '부산광역시': 'Busan', '대구광역시': 'Daegu', '인천광역시': 'Incheon',
    '광주광역시': 'Gwangju', '대전광역시': 'Daejeon', '울산광역시': 'Ulsan', '세종특별자치시': 'Sejong',
    '강릉시': 'Gangneung', '경산시': 'Gyeongsan', '경주시': 'Gyeongju', '고성군': 'Goseong',
    '고양시': 'Goyang', '공주시': 'Gongju', '광양시': 'Gwangyang', '광주시': 'Gwangju, Gyeonggi',
    '괴산군': 'Goesan', '구미시': 'Gumi', '군산시': 'Gunsan', '군포시': 'Gunpo', '금산군': 'Geumsan',
    '김천시': 'Gimcheon', '김포시': 'Gimpo', '김해시': 'Gimhae', '나주시': 'Naju', '남원시': 'Namwon',
    '논산시': 'Nonsan', '동두천시': 'Dongducheon', '동해시': 'Donghae', '목포시': 'Mokpo',
    '무안군': 'Muan', '부여군': 'Buyeo', '부천시': 'Bucheon', '서귀포시': 'Seogwipo', '서산시': 'Seosan',
    '성남시': 'Seongnam', '수원시': 'Suwon', '순천시': 'Suncheon', '시흥시': 'Siheung', '아산시': 'Asan',
    '안동시': 'Andong', '안성시': 'Anseong', '안양시': 'Anyang', '양산시': 'Yangsan',
    '양평군': 'Yangpyeong', '영광군': 'Yeonggwang', '영동군': 'Yeongdong', '영암군': 'Yeongam',
    '영주시': 'Yeongju', '오산시': 'Osan', '완주군': 'Wanju', '용인시': 'Yongin', '원주시': 'Wonju',
    '음성군': 'Eumseong', '익산시': 'Iksan', '임실군': 'Imsil', '전주시': 'Jeonju', '제주시': 'Jeju',
    '제천시': 'Jecheon', '진주시': 'Jinju', '창원시': 'Changwon', '천안시': 'Cheonan', '청주시': 'Cheongju',
    '춘천시': 'Chuncheon', '충주시': 'Chungju', '칠곡군': 'Chilgok', '평택시': 'Pyeongtaek',
    '포천시': 'Pocheon', '포항시': 'Pohang', '홍성군': 'Hongseong', '화성시': 'Hwaseong',
}
METROPOLITAN = ('특별시', '광역시', '특별자치시')


def town(address):
    """The city or county from a road address: the first word for metropolitan cities, else the second."""
    words = (address or '').split()
    if not words:
        return None
    local = words[0] if words[0].endswith(METROPOLITAN) else (words[1] if len(words) > 1 else None)
    return TOWNS.get(local)


def title(value):
    """'Korea National University Of Arts' as 'Korea National University of Arts'."""
    value = clean(value) or ''
    if value.isupper():
        value = value.title()
    words = value.split(' ')
    small = {'of', 'and', 'the', 'for', 'in', 'at'}
    return ' '.join(w.lower() if i and w.lower() in small else w for i, w in enumerate(words)) or None


def ref(korean_name):
    """The register has no code, so the entry is the official Korean name, as a short hash."""
    return hashlib.sha1(clean(korean_name).encode()).hexdigest()[:12]


def fetch():
    headers = {'X-Requested-With': 'XMLHttpRequest', 'Referer': REGISTER_URL}
    with open(download(DATA_URL, 'kr-univ-info.json', headers=headers), encoding='utf-8') as f:
        rows = json.load(f)
    out = []
    for r in rows:
        if r.get('UNIV_SE_NM') != '대학' or r.get('MAINBRANCH_NM') != '본교':
            continue
        founded = (r.get('FNDN_YMD') or '')[:4]
        name = title(r.get('SCHL_ENG_NM')) or clean(r['SCHL_NM'])
        short = re.search(r'\s*\(([A-Z]{2,10})\)$', name)
        out.append({
            'ref': ref(r['SCHL_NM']),
            'name': name[: short.start()] if short else name,
            'short_name': short.group(1) if short else None,
            'city': town(r.get('LCTN_ROAD_NM_ADDR')),
            'type': TYPES.get(r.get('FNDN_FORM_SE_NM')),
            'website': website(r.get('HMPG_ADDR')),
            'founded': int(founded) if founded.isdigit() else None,
            'url': REGISTER_URL,
        })
    return out
