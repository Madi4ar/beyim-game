"""Сборка моделей для карт в js/models/scenery.js. Все наборы — CC0:
  city — KayKit City Builder Bits, hex — KayKit Medieval Hexagon Pack (github.com/KayKit-Game-Assets)
  dun  — KayKit Dungeon Remastered (там же)
  nat  — Quaternius Ultimate Nature Pack, farm и ani — Farm Animals и Animal Pack Vol.2 (opengameart.org)
Запуск: python tools/build-scenery.py <папка, где лежат распакованные city, hex, dun, nat, farm, ani>
Нужен Pillow. Формат: треугольники без индексов, координаты Int16, у каждой грани номер цвета из общей палитры."""
import io, sys, os, json, glob, struct, base64, colorsys
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'models', 'scenery.js')
# имя: (файл, размер в метрах, по какой оси он задан: y — высота, m — наибольшая сторона)
LIST = {
    # Дала
    'birch1': ('nat/BirchTree_1', 6.2, 'y'), 'birch2': ('nat/BirchTree_3', 5.4, 'y'),
    'tree1': ('nat/CommonTree_3', 5.2, 'y'), 'tree2': ('nat/CommonTree_5', 5.8, 'y'),
    'pine1': ('nat/PineTree_2', 6.8, 'y'), 'pine2': ('nat/PineTree_5', 5.6, 'y'), 'willow': ('nat/Willow_4', 5.4, 'y'),
    'shrub': ('nat/Bush_1', 1.0, 'y'), 'berries': ('nat/BushBerries_2', 1.1, 'y'), 'rock1': ('nat/Rock_Moss_4', 1.0, 'y'),
    'rock2': ('nat/Rock_5', .7, 'y'), 'grass': ('nat/Grass_2', .55, 'y'), **{'tulip%d' % i: ('nat/Flowers', .8, 'y') for i in (1, 2, 3)},
    'wheat': ('nat/Wheat', 1.0, 'y'), 'log': ('nat/WoodLog', 1.9, 'm'), 'stump': ('nat/TreeStump_Moss', .6, 'y'),
    'horse': ('farm/Horse', 2.1, 'y'), 'sheep': ('farm/Sheep', 1.15, 'y'), 'cow': ('farm/Cow', 1.75, 'y'),
    'dog': ('ani/Dog', .85, 'y'),
    'tent': ('hex/tent', 2.3, 'y'), 'cart': ('hex/wheelbarrow', 1.9, 'm'),
    # препятствия
    'crate': ('dun/box_large', .85, 'y'), 'barrel': ('dun/barrel_large', .92, 'y'),
    'barrels': ('dun/barrel_small_stack', 2.0, 'm'), 'wall': ('hex/fence_stone_straight', 2.1, 'm'), 'sack': ('hex/sack', .6, 'y'),
    'block': ('dun/barrier', 2.1, 'm'), 'box': ('city/box_A', .8, 'y'), 'box2': ('city/box_B', .6, 'y'),
    # Түнгі қала
    **{'house' + c: ('city/building_%s_withoutBase' % c, h, 'y') for c, h in zip('ABCDEFGH', (9.5, 10, 14, 14.5, 14, 15, 15.5, 19))},
    **{'car%d' % i: ('city/car_' + n, 4.2, 'm') for i, n in enumerate(('hatchback', 'police', 'sedan', 'stationwagon', 'taxi'))},
    'streetlight': ('city/streetlight', 4.6, 'y'), 'traffic': ('city/trafficlight_B', 4.4, 'y'),
    'bench': ('city/bench', 1.9, 'm'), 'hydrant': ('city/firehydrant', .85, 'y'), 'dumpster': ('city/dumpster', 2.2, 'm'),
}
PETALS = {'tulip1': (238, 52, 62), 'tulip2': (255, 200, 40), 'tulip3': (255, 110, 170)}
PAL, IDX = [], {}
TEX = {}


def color(rgb, lit=0):
    """Номер в палитре; lit=1 — светится ночью (окна, фонари)."""
    key = (tuple(min(255, round(v / 6) * 6) for v in rgb), lit)
    if key not in IDX:
        IDX[key] = len(PAL)
        PAL.append(key)
    return IDX[key]


def obj(path):
    """Quaternius: цвета граней из .mtl (линейные, белый = 0.64)."""
    mats, cur = {}, None
    for l in open(path[:-4] + '.mtl', encoding='utf-8', errors='ignore'):
        p = l.split()
        if p and p[0] == 'newmtl':
            cur = l.split(None, 1)[1].strip()
        elif p and p[0] == 'Kd':
            mats[cur] = tuple(255 * min(1, float(v) / .64) ** (1 / 2.2) for v in p[1:4])
    vs, tris, c = [], [], (200, 200, 200)
    for l in open(path, encoding='utf-8', errors='ignore'):
        p = l.split()
        if not p:
            continue
        if p[0] == 'v':
            vs.append(tuple(map(float, p[1:4])))
        elif p[0] == 'usemtl':
            c = mats.get(l.split(None, 1)[1].strip(), c)
        elif p[0] == 'f':
            q = [int(t.split('/')[0]) for t in p[1:]]
            q = [vs[i - 1 if i > 0 else i] for i in q]
            tris += [((q[0], q[k], q[k + 1]), c, 0) for k in range(1, len(q) - 1)]
    return tris


def fresh(c):
    """Краски Quaternius приглушённые — листву и траву делаем сочнее, под стиль игры."""
    h, s, v = colorsys.rgb_to_hsv(*(x / 255 for x in c))
    if .15 < h < .5 and s > .12:
        h, s, v = h * .55 + .31 * .45, min(.68, s * 1.3 + .12), min(.86, v * 1.5 + .06)
    elif s > .12:
        s, v = min(1, s * 1.1), min(1, v * 1.25)
    return tuple(x * 255 for x in colorsys.hsv_to_rgb(h, s, v))


def accessor(j, b, i):
    a = j['accessors'][i]
    v = j['bufferViews'][a['bufferView']]
    f = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']] * {5126: 'f', 5123: 'H', 5125: 'I', 5121: 'B'}[a['componentType']]
    o, st = v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride', struct.calcsize('<' + f))
    return [struct.unpack_from('<' + f, b, o + k * st) for k in range(a['count'])]


def gltf(path):
    """KayKit: цвет грани — точка общей текстуры; стёкла домов лежат в её левом нижнем углу."""
    if path.endswith('.glb'):                               # всё в одном файле: JSON, затем данные вместе с текстурой
        raw = open(path, 'rb').read()
        n = struct.unpack_from('<I', raw, 12)[0]
        j, b, t = json.loads(raw[20:20 + n]), raw[28 + n:], path
        v = j['bufferViews'][j['images'][0]['bufferView']]
        o = v.get('byteOffset', 0)
        im = Image.open(io.BytesIO(b[o:o + v['byteLength']])).convert('RGB')
    else:
        j = json.load(open(path, encoding='utf-8'))
        d = os.path.dirname(path)
        b = open(os.path.join(d, j['buffers'][0]['uri']), 'rb').read()
        t = os.path.join(d, j['images'][0]['uri'])
        im = TEX.setdefault(t, Image.open(t).convert('RGB'))
    city, tris = 'city' in os.path.basename(t), []

    def walk(i, off):
        n = j['nodes'][i]
        assert not ({'rotation', 'matrix', 'scale'} & n.keys()), path
        off = [p + q for p, q in zip(off, n.get('translation', (0, 0, 0)))]
        for q in j['meshes'][n['mesh']]['primitives'] if 'mesh' in n else ():
            pos, uv = accessor(j, b, q['attributes']['POSITION']), accessor(j, b, q['attributes']['TEXCOORD_0'])
            ix = [x[0] for x in accessor(j, b, q['indices'])]
            for k in range(0, len(ix), 3):
                f = ix[k:k + 3]
                u, v = (sum(uv[x][a] for x in f) / 3 % 1 for a in (0, 1))
                c = im.getpixel((min(im.width - 1, int(u * im.width)), min(im.height - 1, int(v * im.height))))
                tris.append((tuple(tuple(p + o for p, o in zip(pos[x], off)) for x in f), c, 1 if city and u < .25 and v > .75 else 0))
        for c in n.get('children', ()):
            walk(c, off)
    for i in j['scenes'][j.get('scene', 0)]['nodes']:
        walk(i, [0, 0, 0])
    return tris


def windows(tris):
    """Каждое окно целиком либо горит (тёплый или холодный свет), либо тёмное."""
    par = {}

    def find(a):
        while par.setdefault(a, a) != a:
            a = par[a]
        return a
    key = lambda p: tuple(round(v, 3) for v in p)
    for t, _, w in tris:
        if w:
            for p in t[1:]:
                par[find(key(p))] = find(key(t[0]))
    out, seen = [], {}
    for t, c, w in tris:
        if w:
            r = seen.setdefault(find(key(t[0])), len(seen))
            q = (r * 7 + r // 5 * 3) % 10
            c, w = ((255, 216, 138), 1) if q < 5 else ((255, 236, 190), 1) if q < 6 else ((150, 214, 255), 1) if q < 7 else ((44, 58, 92), 0)
        out.append((t, c, w))
    return out


def build(name, src, size, axis, root):
    pack, f = src.split('/')
    ext = '.obj' if pack in ('nat', 'farm', 'ani') else '.gltf.glb' if pack == 'dun' else '.gltf'
    path = sorted(p for p in glob.glob(os.path.join(root, pack, '**', f + ext), recursive=True))[0]
    tris = obj(path) if ext == '.obj' else gltf(path)
    if pack == 'nat':
        tris = [(t, fresh(c), w) for t, c, w in tris]
    if name in PETALS:                                      # лепестки — всё, что не стебли
        tris = [(t, c if c[1] > c[0] and c[1] > c[2] * 1.35 else PETALS[name], w) for t, c, w in tris]
    if name.startswith('house'):
        tris = windows(tris)
    elif name.startswith('car'):
        tris = [(t, (60, 84, 120) if w else c, 0) for t, c, w in tris]
    lo = [min(p[a] for t in tris for p in t[0]) for a in range(3)]
    hi = [max(p[a] for t in tris for p in t[0]) for a in range(3)]
    k = size / (hi[1] - lo[1] if axis == 'y' else max(h - l for h, l in zip(hi, lo)))
    mid = ((lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2)
    pts = [[(p[a] - mid[a]) * k for a in range(3)] for t in tris for p in t[0]]
    q = max(abs(v) for p in pts for v in p) / 32767
    p16 = struct.pack('<%dh' % (len(pts) * 3), *(round(v / q) for p in pts for v in p))
    ci = struct.pack('<%dH' % len(tris), *(color(c, w) for _, c, w in tris))
    print('%s %d tris %s' % (name, len(tris), 'x'.join('%.1f' % ((h - l) * k) for h, l in zip(hi, lo))), end=' | ')
    return {'q': round(q, 9), 'p': base64.b64encode(p16).decode(), 'c': base64.b64encode(ci).decode()}


root = sys.argv[1]
models = {n: build(n, *v, root) for n, v in LIST.items()}
pal = [('#%02x%02x%02x' % c) + ('*' if w else '') for c, w in PAL]
with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
    f.write('/* Kay Lousberg (kaylousberg.com) и Quaternius (quaternius.com), CC0. Собрано tools/build-scenery.py — руками не править */\n')
    f.write('Z.SCENERY=%s;\n' % json.dumps({'pal': pal, 'm': models}, separators=(',', ':')))
print('\npalette', len(pal), 'size', os.path.getsize(OUT) // 1024, 'KB')
