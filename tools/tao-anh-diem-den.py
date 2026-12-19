#!/usr/bin/env python3
"""Sinh ảnh minh họa (SVG) cho các điểm đến: lấy cảnh gốc theo chủ đề rồi xoay tông màu để mỗi nơi một vẻ riêng.
Chạy: python3 tools/tao-anh-diem-den.py  (từ thư mục gốc dự án)"""
import re, pathlib
GOC = pathlib.Path('public/img')
# slug, chủ đề cảnh gốc, độ xoay màu
DIEM_DEN = [('vung-tau','bien',0),('da-lat','dalat',0),('da-nang','dn',0),('sa-pa','sapa',0),('hoi-an','hoian',0),
  ('nha-trang','bien',28),('phu-quoc','bien',-32),('hue','hoian',32),('ha-giang','sapa',42),('ninh-binh','sapa',-38),
  ('mui-ne','dn',22),('quy-nhon','dn',-26),('moc-chau','dalat',36),('ha-noi','hoian',-22),('can-tho','bien',70)]
def xoay(svg, do):
    if do == 0: return svg
    m = re.search(r'<svg[^>]*>', svg)
    loc = f'<defs><filter id="hx"><feColorMatrix type="hueRotate" values="{do}"/></filter></defs><g filter="url(#hx)">'
    return svg[:m.end()] + loc + svg[m.end():].rsplit('</svg>', 1)[0] + '</g></svg>'
for slug, cd, do in DIEM_DEN:
    for v in ('1', '1b', '2', '2b'):
        (GOC/'rooms'/f'{slug}-{v}.svg').write_text(xoay((GOC/'rooms'/f'{cd}{v}.svg').read_text(), do))
    (GOC/'diem-den'/f'{slug}.svg').write_text(xoay((GOC/'rooms'/f'{cd}1.svg').read_text(), do))
print('ok', len(DIEM_DEN))
