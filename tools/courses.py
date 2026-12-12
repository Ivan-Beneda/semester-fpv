"""Extract only course facts from the 2026/27 FPV UCM Applied CS plans."""
import argparse
from hashlib import sha256
from pathlib import Path
import json
import re
from urllib.request import urlopen
import pdfplumber

ROOT = Path(__file__).resolve().parents[1]
TABLES = {
    # table numbers were checked against the section headings in each source
    'APIN-BcD19': ('https://fpv.ucm.sk/files/sk/studuj-fpv/bakalarske-studium/aplikovana-informatika/apin_bcd19.pdf',
                    '08ecd10e0ec6fe941452ec27e0307dba79cd137eb4fe8a59a1b62b75445fb962'),
    'APIN-BcE23': ('https://fpv.ucm.sk/files/sk/studuj-fpv/bakalarske-studium/aplikovana-informatika/apin_bce23.pdf',
                    '908e45b486edb01ec5d5e29a57c5407ea4b7cddbfc398220478a6cdad9f85bbb'),
    'APIN-MgD19': ('https://fpv.ucm.sk/files/sk/studuj-fpv/magisterske-inzinierske-studium/aplikovana-informatika/apin_mgd19.pdf',
                    '9c6136f35242890546c2a076a329af2e8a65d01cc878da4bd173ac65e6719cad'),
    'APIN-MgE26': ('https://fpv.ucm.sk/files/sk/studuj-fpv/magisterske-inzinierske-studium/aplikovana-informatika/apin_mge26.pdf',
                    'fa69727e14f7f954c6b9991de703d49c3590a771323aebf567e1ae141e7e3100')
}


def write_verified(path, raw):
    if path.exists() and path.read_bytes() == raw:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(raw)
    if path.read_bytes() != raw:
        raise IOError(path)


def extract(cache, programme):
    url,digest = TABLES[programme]
    path = cache / url.split('/')[-1]
    if not path.exists():
        with urlopen(url, timeout=30) as response:
            data = response.read(3_000_001)
        if sha256(data).hexdigest() != digest:
            raise ValueError(f'Check release for {programme} before updating the hash')
        write_verified(path,data)
    if sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f'{path.name} differs from reviewed release')
    bachelor = 'Bc' in programme
    sections = ['core','core','option','option','extra'] + (['extra'] if bachelor else []) + ['exam']
    tables = []
    with pdfplumber.open(path) as source:
        for page_no,page in enumerate(source.pages,1):
            for grid in page.extract_tables():
                # No names of instructors, file paths or text outside the course columns.
                courses = [[re.sub(r'\s+', ' ', c or '').strip() for c in r[:10]]
                           for r in grid if len(r) >= 10 and r[0] and '/' in r[0]]
                if courses:
                    tables.append((page_no,courses))
    courses=[]
    for group,(page,lines) in zip(sections,tables,strict=True):
        for code,title,flag,points,hours,grading,grades,term,profile,prereq in lines:
            if prereq or flag not in ('','+','!') or term not in ('','Z','L'):
                raise ValueError((programme,code,'review conditions'))
            years=[int(y) for y in re.findall('[123]',grades)]
            if not years or (group=='exam') != (term==''):
                raise ValueError((programme,code,'year'))
            allowed = [y*2 - int(term=='Z') for y in years] if term else [7]
            courses.append([code,title.replace('e- learningu','e-learningu'),int(points),
                            group,allowed,flag,hours,grading,profile=='P',page])
    expected = [66,140,10] if bachelor else [40,81,14]
    observed = [len(set(c[0] for c in courses))] + [
        sum(c[2] for c in courses if c[3]==s) for s in ['core','exam']]
    if expected != observed or len(courses)!=expected[0]:
        raise ValueError((programme,observed))
    print(programme,len(courses),'entries',sum(bool(c[5]) for c in courses),'unavailable')
    return {'code':programme,'url':url,'bachelor':bachelor,'external':'E' in programme,
            'quota':[0,0,1,2,2,1] if bachelor else [1,1,2,1],
            'progress':[[1,10],[2,40],[4,80]] if bachelor else [[1,10],[2,40]],
            'minimum':170 if bachelor else 106,'total':180 if bachelor else 120,
            'courses':courses}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=ROOT/'.cache')
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    output=ROOT/'web'/'plans.json'
    body=(json.dumps([extract(args.cache,key) for key in TABLES],
                     ensure_ascii=False,separators=(',',':'))+'\n').encode()
    if args.check:
        if output.read_bytes()!=body:
            raise RuntimeError('The checked-in facts differ')
    else:
        write_verified(output,body)
    print(sha256(body).hexdigest())


if __name__ == '__main__':
    main()
