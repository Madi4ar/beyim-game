"""Казахские костюмы поверх текстур Kenney «skater» (выкройка 1024x1024).
Рубаха — крест: спина v 499..656 (вверх ногами), рукава v 660..815, перёд v 770..1005.
Штаны: перёд u 636..818, зад u 826..1009, v 786..1007."""
import math
from PIL import Image, ImageDraw

K = 2                      # рисуем вдвое крупнее, потом сглаживаем
SKIN, BLUSH, LINE = (246, 149, 117), (244, 122, 100), (38, 22, 20)
BOY = dict(coat='#16939c', dark='#0f6d78', sleeve='#16939c', cuff='#0f5a66', gold='#ffd35a', belt='#c8302a',
           shirt='#fff6e4', pants='#26305c', hem='#1c2447', hat='#c8302a', girl=False)
GIRL = dict(coat='#9a1f42', dark='#741432', sleeve='#fffaf0', cuff='#9a1f42', gold='#ffd35a', belt='#e0a92e',
            shirt='#fffaf0', pants='#5a1a3a', hem='#451029', hat='#9a1f42', girl=True)

# Остальные герои. Ключи сверх BOY/GIRL: hair — волосы, boot — сапоги вместо кроссовок, armor — чешуйчатый
# доспех, fur — меховая кайма, beard — усы и борода, cape — накидка или фата (цвет)
HEROES = {
    'traveler': dict(BOY, coat='#c98b3c', dark='#8f5d24', sleeve='#f3e3c0', cuff='#8a4a22', gold='#fff0c8', belt='#7a3f1d',
                     shirt='#f3e3c0', pants='#4f6b46', hem='#364c31', hat='#f7f0df', hair='#6b3a20', boot='#6b3a1c'),
    'eagle': dict(BOY, coat='#7a4a26', dark='#54301a', sleeve='#7a4a26', cuff='#432616', gold='#f2c46a', belt='#2f7d5b',
                  pants='#4b3a2a', hem='#33271c', hat='#2f7d5b', hair='#5a2f1a', boot='#3a2214', fur='#e9b878'),
    'warrior': dict(BOY, coat='#7d8ca3', dark='#55627a', sleeve='#a32a2a', cuff='#4a5468', gold='#ffd35a', belt='#7a1f1f',
                    pants='#33394a', hem='#7a1f1f', hat='#8f9db3', boot='#4a2a1a', armor='#aebbd0', beard=1),
    'khan': dict(BOY, coat='#4b2a8c', dark='#331a66', sleeve='#4b2a8c', cuff='#ffffff', gold='#ffd35a', belt='#c8302a',
                 pants='#2a1a50', hem='#1d1038', hat='#4b2a8c', boot='#c8302a', fur='#fffaf0', beard=2, cape='#b3202c'),
    'dombra': dict(GIRL, coat='#e2762b', dark='#b5521a', sleeve='#fffaf0', cuff='#e2762b', gold='#ffe08a', belt='#1f8a8a',
                   pants='#1f5f6b', hem='#17464f', hat='#1f8a8a', hair='#4a2416', boot='#8a3f1c'),
    'swan': dict(GIRL, coat='#f7fbff', dark='#bfe0f5', sleeve='#f7fbff', cuff='#4fa8dc', gold='#4fa8dc', belt='#4fa8dc',
                 shirt='#d8eefb', pants='#4f8fc4', hem='#f7fbff', hat='#4fa8dc', boot='#f7fbff', fur='#ffffff'),
    'tulip': dict(GIRL, coat='#e8437f', dark='#b32459', sleeve='#fff6ea', cuff='#e8437f', gold='#ffe08a', belt='#4f9f45',
                  pants='#3a7d3a', hem='#2b5f2d', hat='#4f9f45', hair='#4a2314', boot='#c22a5c'),
    'princess': dict(GIRL, coat='#138a72', dark='#0b5e4e', sleeve='#fffaf0', cuff='#138a72', gold='#ffd35a', belt='#ffd35a',
                     pants='#0e5a4c', hem='#0a4238', hat='#c8302a', boot='#c8302a', fur='#fffaf0', cape='#fffaf0'),
}


def horns(d, cx, cy, s, col, ang=0, w=None):
    """«Қошқар мүйіз»: стебель и два завитка; s — полуширина, ang — поворот в градусах."""
    w = w or max(2, s * .2)
    ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    for m in (-1, 1):
        pts = [(0, .95), (0, .4), (0, 0)]
        for i in range(29):
            t = i / 28
            a, r = math.pi * (1 - 1.65 * t), .46 - .27 * t
            pts.append((m * (.46 + r * math.cos(a)), -.12 - r * math.sin(a)))
        q = [((cx + s * (x * ca - y * sa)) * K, (cy + s * (x * sa + y * ca)) * K) for x, y in pts]
        d.line(q, fill=col, width=round(w * K), joint='curve')
        for x, y in (q[0], q[-1]):
            r = w * K / 2
            d.ellipse((x - r, y - r, x + r, y + r), fill=col)


def rect(d, x0, y0, x1, y1, col):
    d.rectangle((x0 * K, y0 * K, x1 * K - 1, y1 * K - 1), fill=col)


def poly(d, pts, col):
    d.polygon([(x * K, y * K) for x, y in pts], fill=col)


def oval(d, x, y, rx, ry, col):
    d.ellipse(((x - rx) * K, (y - ry) * K, (x + rx) * K, (y + ry) * K), fill=col)


def line(d, pts, col, w):
    d.line([(x * K, y * K) for x, y in pts], fill=col, width=round(w * K), joint='curve')


def eye(d, x, y, rx, ry):
    """Живой взгляд: тёмный глаз, карий отсвет снизу и два блика."""
    oval(d, x, y, rx, ry, LINE)
    oval(d, x, y + ry * .34, rx * .66, ry * .48, '#7a4524')
    oval(d, x, y + ry * .02, rx * .52, ry * .5, LINE)
    oval(d, x - rx * .3, y - ry * .4, rx * .36, ry * .33, '#ffffff')
    oval(d, x + rx * .36, y + ry * .42, rx * .17, ry * .15, '#ffffff')


def face(im, d, c):
    if c['girl']:
        # пробор посередине, оба глаза открыты
        top = [(322 + s * 86 * math.sin(t * math.pi / 2), 166 + 62 * (1 - math.cos(t * math.pi / 2)))
               for s, r in ((-1, range(12, -1, -1)), (1, range(1, 13))) for t in [i / 12 for i in r]]
        poly(d, top + [(410, 262), (404, 292), (240, 292), (234, 262)], SKIN)
        for s in (-1, 1):
            x = 322 + s * 35
            eye(d, x, 221, 11, 13.5)
            line(d, [(x - s * 9, 212), (x + s * 2, 208), (x + s * 10, 211), (x + s * 16, 207)], LINE, 3.5)
            line(d, [(x - s * 10, 193), (x + s * 2, 190), (x + s * 13, 197)], LINE, 4)
    else:
        for s in (-1, 1):                                   # пирсинг и прежние брови
            rect(d, 322 + min(s * 18, s * 60), 185, 322 + max(s * 18, s * 60), 210, SKIN)
        oval(d, 322, 282, 13, 9, SKIN)                      # бородка
        rect(d, 270, 258, 350, 276, SKIN)
        for s in (-1, 1):
            b = [(322 + s * x, y) for x, y in ((21, 199), (28, 195), (37, 193), (46, 195), (52, 200))]
            line(d, b, rgb(c.get('hair', '#281814')), 7)
            for x, y in (b[0], b[-1]):
                oval(d, x, y, 3.4, 3.4, rgb(c.get('hair', '#281814')))
            eye(d, 322 + s * 35, 220, 10, 12)
    for s in (-1, 1):
        oval(d, 322 + s * 56, 250, 13, 8, BLUSH)
    # улыбка
    d.chord((302 * K, 246 * K, 342 * K, 276 * K), 0, 180, fill='#8a2a26')
    d.chord((306 * K, 252 * K, 338 * K, 268 * K), 0, 180, fill='#ffffff')
    oval(d, 322, 243, 9, 4, (240, 124, 92))


def hair(im, col=(40, 24, 20)):
    """Рыжевато-бордовые и мятные волосы → тёмные (только область головы)."""
    px = im.load()
    for y in range(478):
        for x in range(640):
            r, g, b = px[x, y]
            if (r < 130 and g < 70 and b < 70) or (g > r + 25 and g > 90):
                px[x, y] = col


def hands(im):
    """Перчатки и налокотники → кожа (кисти и ладони)."""
    px = im.load()
    for x0, y0, x1, y1 in ((828, 140, 1024, 520), (640, 524, 1024, 764)):
        for y in range(y0, y1):
            for x in range(x0, x1):
                if px[x, y][0] < 225:
                    px[x, y] = SKIN


def rgb(col):
    return Image.new('RGB', (1, 1), col).getpixel((0, 0))


def beard(d, c):
    col = rgb(c.get('hair', '#281814'))
    if c['beard'] == 2:                                     # борода клином
        poly(d, [(284, 262), (300, 272), (344, 272), (360, 262), (352, 292), (322, 318), (292, 292)], col)
        d.chord((308 * K, 258 * K, 336 * K, 280 * K), 0, 180, fill='#8a2a26')
    for s in (-1, 1):                                       # усы
        poly(d, [(322, 249), (322 + s * 14, 250), (322 + s * 30, 262), (322 + s * 33, 270), (322 + s * 18, 264), (322, 258)], col)


def boots(d, c):
    b, G = c['boot'], c['gold']
    rect(d, 640, 136, 824, 524, b)
    dark = tuple(int(v * .6) for v in rgb(b))
    for v in (152, 326):
        poly(d, [(668, v), (690, v), (704, v + 44), (734, v + 62), (764, v + 44), (778, v), (802, v), (802, v + 8), (766, v + 112), (702, v + 112), (668, v + 8)], dark)
        horns(d, 734, v + 98, 17, G, 0, 4)


def scales(d, c):
    """Чешуя доспеха на груди и спине."""
    def row(y, sh, up):
        for i in range(-1, 14):
            x, h = 200 + i * 20 + sh, -1 if up else 1
            poly(d, [(x + 1, y), (x + 19, y), (x + 19, y + h * 13), (x + 10, y + h * 21), (x + 1, y + h * 13)], c['armor'])
            line(d, [(x + 1, y + h * 13), (x + 10, y + h * 21), (x + 19, y + h * 13)], c['dark'], 2.5)
            oval(d, x + 10, y + h * 7, 2, 2, c['dark'])
    rect(d, 200, 490, 446, 1024, c['dark'])
    for i in range(12, -1, -1):
        row(752 + i * 16, 10 * (i % 2), False)
        row(746 - i * 16, 10 * (i % 2), True)


def cape(c):
    """Накидка или фата: орнамент по краю и крупный знак в середине."""
    w, h, G = 256, 320, c['gold']
    im = Image.new('RGB', (w * K, h * K), c['cape'])
    d = ImageDraw.Draw(im)
    for x0, y0, x1, y1 in ((0, 0, 7, h), (w - 7, 0, w, h), (0, h - 9, w, h), (34, 0, 37, h - 46), (w - 37, 0, w - 34, h - 46), (34, h - 48, w - 34, h - 45)):
        rect(d, x0, y0, x1, y1, G)
    for v in range(22, h - 50, 32):
        horns(d, 20, v, 11, G, 90, 3)
        horns(d, w - 20, v, 11, G, -90, 3)
    for u in range(24, w, 26):
        horns(d, u, h - 27, 11, G, 0, 3)
    horns(d, 128, 120, 50, G, 180, 9)
    horns(d, 128, 176, 50, G, 0, 9)
    for s in (-1, 1):
        horns(d, 128 + s * 58, 148, 20, G, -90 * s, 4.5)
    return im.resize((w, h), Image.LANCZOS)


def waist(d, c):
    """Подол камзола и пояс по кругу."""
    G = c['gold']
    for y0, y1, ang in ((940, 966, 0), (536, 562, 180)):
        rect(d, 200, y0, 446, y1, c['dark'])
        rect(d, 200, y0 - 3, 446, y0, G)
        rect(d, 200, y1, 446, y1 + 3, G)
        for u in range(214, 440, 27):
            if abs(u - 322) > 9 or ang:
                horns(d, u, (y0 + y1) / 2 + (1 if not ang else -1), 10.5, G, ang, 2.5)
    rect(d, 200, 969, 446, 1024, c['belt'])
    rect(d, 200, 488, 446, 533, c['belt'])
    rect(d, 304, 973, 340, 1001, G)
    rect(d, 311, 979, 333, 995, c['belt'])
    oval(d, 322, 987, 5, 5, G)


def costume(src, c):
    im = src.convert('RGB').resize((1024, 1024))
    hair(im, rgb(c.get('hair', '#281814')))
    hands(im)
    im = im.resize((1024 * K, 1024 * K), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    face(im, d, c)
    G = c['gold']
    if c.get('beard'):
        beard(d, c)
    if c.get('boot'):
        boots(d, c)

    # --- камзол: основа с мягким затемнением к подолу ---
    rect(d, 0, 490, 632, 1024, c['coat'])
    a, b = rgb(c['coat']), rgb(c['dark'])
    for i in range(0 if c['girl'] else 130):              # у платья верх и низ одного цвета
        col = tuple(round(p + (q - p) * i / 130) for p, q in zip(a, b))
        rect(d, 200, 850 + i, 446, 851 + i, col)
        rect(d, 200, 650 - i, 446, 651 - i, col)
    if c.get('armor'):
        scales(d, c)

    # --- рукава ---
    for s in (-1, 1):
        X = lambda v: 321 + s * v
        def band(v0, v1, col):
            rect(d, min(X(v0), X(v1)), 652, max(X(v0), X(v1)), 824, col)
        if c['sleeve'] != c['coat']:
            band(122, 296, c['sleeve'])
        band(118, 123, G)
        band(246, 296, c['cuff'])
        band(242, 247, G)
        band(284, 289, G)
        for v in range(674, 815, 25):
            horns(d, X(265), v, 11, G, 90 * s, 2.6)
        for v in (700, 775):                                  # вышивка на плече рукава
            horns(d, X(185), v, 20, c['belt'] if c['girl'] else G, -90 * s, 4)

    # --- перёд: вырез, рубашка, кайма, пуговицы ---
    poly(d, [(290, 752), (354, 752), (338, 835), (322, 868), (306, 835)], c['shirt'])
    if c.get('fur'):
        for s in (-1, 1):
            line(d, [(322 + s * 44, 748), (322 + s * 27, 836), (322 + s * 12, 872), (322 + s * 12, 942)], c['fur'], 15)
    for s in (-1, 1):
        line(d, [(322 + s * 34, 748), (322 + s * 18, 836), (322 + s * 2, 872)], G, 7)
        horns(d, 322 + s * 52, 858, 26, G, 0, 5)
        horns(d, 322 + s * 88, 905, 13, G, 0, 3)
    rect(d, 317, 868, 327, 968, G)
    for v in (884, 906, 928):
        oval(d, 322, v, 7, 7, G)
        oval(d, 322, v, 3.2, 3.2, c['belt'] if not c['girl'] else c['coat'])

    # --- спина: крупный орнамент (перевёрнут, как и выкройка) ---
    horns(d, 322, 606, 46, G, 180, 8)
    horns(d, 322, 570, 20, G, 0, 4.5)
    for s in (-1, 1):
        horns(d, 322 + s * 74, 590, 17, G, 180, 3.8)

    # --- у девушек платье цельное: без пояса, только тонкий шнур на талии ---
    if c['girl']:
        rect(d, 317, 868, 327, 1024, G)
        for v in (992, 1012):
            oval(d, 322, v, 6, 6, G)
    else:
        waist(d, c)

    # --- штаны ---
    rect(d, 626, 776, 1024, 1024, c['pants'])
    for u in (636, 818, 826, 1009):                           # лампасы по боковым швам
        rect(d, u - 5, 800, u + 5, 962, G)
    rect(d, 626, 958, 1024, 1024, c['hem'])
    rect(d, 626, 955, 1024, 960, G)
    rect(d, 626, 996, 1024, 1001, G)
    for u in list(range(648, 712, 22)) + list(range(756, 818, 22)) + list(range(838, 902, 22)) + list(range(946, 1009, 22)):
        horns(d, u, 979, 9, G, 0, 2.3)
    return im.resize((1024, 1024), Image.LANCZOS)


def hat_band(c):
    """Полоса орнамента для такии."""
    w, h = 512, 64
    im = Image.new('RGB', (w * K, h * K), c['hat'])
    d = ImageDraw.Draw(im)
    rect(d, 0, 0, w, 6, c['gold'])
    rect(d, 0, h - 9, w, h, c['gold'])
    for u in range(32, w, 64):
        horns(d, u, 32, 19, c['gold'], 0, 4.5)
        poly(d, [(u + 32, 22), (u + 39, 31), (u + 32, 40), (u + 25, 31)], c['gold'])
    return im.resize((w, h), Image.LANCZOS)
