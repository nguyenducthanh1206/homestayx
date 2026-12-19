"""Sinh ảnh minh họa SVG cho phòng (không dùng ảnh bản quyền)."""
import random, os
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'img', 'rooms')
THEMES = {
 'dalat': dict(sky=('#f9d9b0','#f4a77a'), sun='#fff2cf', far='#7da38a', mid='#4f8068', near='#2f5a4b', kind='thong'),
 'hoian': dict(sky=('#ffe2a8','#f2a65a'), sun='#fff6d6', far='#d9a066', mid='#b9743f', near='#7a4326', kind='den'),
 'bien':  dict(sky=('#bfe6f2','#f7e3c0'), sun='#fff7dc', far='#5fb3c4', mid='#2f8fa8', near='#1d6a85', kind='bien'),
 'sapa':  dict(sky=('#dfe9ee','#f1e3c8'), sun='#fffbe8', far='#9db7a2', mid='#6e9a62', near='#3f6b3a', kind='bac'),
 'dn':    dict(sky=('#a8dcef','#fbe4c4'), sun='#fff3c9', far='#6cbacb', mid='#3b95ad', near='#e6c88f', kind='bien'),
}
def svg(theme, seed, w=800, h=600):
    t = THEMES[theme]; rnd = random.Random(seed)
    p = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice">',
         f'<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{t["sky"][0]}"/><stop offset="1" stop-color="{t["sky"][1]}"/></linearGradient></defs>',
         f'<rect width="{w}" height="{h}" fill="url(#s)"/>']
    sx = rnd.randint(150, 650); sy = rnd.randint(110, 200)
    p.append(f'<circle cx="{sx}" cy="{sy}" r="58" fill="{t["sun"]}" opacity=".9"/>')
    for col, base, amp in ((t['far'], 330, 70), (t['mid'], 400, 60), (t['near'], 470, 40)):
        pts = [f'0,{h}']
        for x in range(0, w + 1, 40):
            pts.append(f'{x},{base - rnd.randint(0, amp)}')
        pts.append(f'{w},{h}')
        p.append(f'<polygon points="{" ".join(pts)}" fill="{col}"/>')
    k = t['kind']
    if k == 'bien':
        p.append(f'<rect y="430" width="{w}" height="{h-430}" fill="{t["mid"]}" opacity=".55"/>')
        for i in range(6):
            y = 450 + i * 22; p.append(f'<path d="M0 {y} q50 -12 100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0" stroke="#fff" stroke-opacity=".5" fill="none" stroke-width="2"/>')
    # ngôi nhà
    hx = rnd.randint(250, 480); hy = 400
    p.append(f'<rect x="{hx}" y="{hy}" width="170" height="100" fill="#fff6e8" stroke="#5a3a24" stroke-width="3"/>')
    p.append(f'<polygon points="{hx-14},{hy} {hx+85},{hy-62} {hx+184},{hy}" fill="#b4472f" stroke="#5a3a24" stroke-width="3"/>')
    p.append(f'<rect x="{hx+68}" y="{hy+38}" width="34" height="62" fill="#7a4a2c"/><rect x="{hx+18}" y="{hy+28}" width="30" height="28" fill="#ffd77a"/><rect x="{hx+122}" y="{hy+28}" width="30" height="28" fill="#ffd77a"/>')
    if k == 'thong':
        for _ in range(9):
            x = rnd.randint(20, w - 20); y = rnd.randint(420, 520); s = rnd.randint(34, 62)
            p.append(f'<polygon points="{x},{y-s*2} {x-s//2},{y-s//2} {x+s//2},{y-s//2}" fill="#244a3c"/><polygon points="{x},{y-s*2+s//2} {x-s*2//3},{y} {x+s*2//3},{y}" fill="#2b5a48"/><rect x="{x-3}" y="{y}" width="6" height="12" fill="#4a3022"/>')
    if k == 'den':
        for i in range(7):
            x = 60 + i * 115; y = 90 + (i % 2) * 30
            col = ('#e0452f', '#f2a33a')[i % 2]
            p.append(f'<line x1="{x}" y1="0" x2="{x}" y2="{y}" stroke="#5a3a24"/><ellipse cx="{x}" cy="{y+22}" rx="17" ry="24" fill="{col}"/><rect x="{x-6}" y="{y-2}" width="12" height="5" fill="#5a3a24"/>')
    if k == 'bac':
        for i in range(5):
            y = 360 + i * 26
            p.append(f'<path d="M0 {y} Q200 {y-40} 400 {y} T800 {y}" fill="none" stroke="#e8f0c8" stroke-opacity=".6" stroke-width="5"/>')
    p.append('</svg>')
    return '\n'.join(p)
for key, th, seed in [('dalat1','dalat',1),('dalat2','dalat',2),('hoian1','hoian',3),('hoian2','hoian',4),('bien1','bien',5),('bien2','bien',6),
                      ('sapa1','sapa',7),('sapa2','sapa',8),('dn1','dn',9),('dn2','dn',10),('mac-dinh','dalat',11)]:
    open(f'{OUT}/{key}.svg','w').write(svg(th, seed))
    if key != 'mac-dinh': open(f'{OUT}/{key}b.svg','w').write(svg(th, seed + 100))
print(len(os.listdir(OUT)))
