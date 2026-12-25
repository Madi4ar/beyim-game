"""Казахский аул: юрта, казан, дастархан с домброй, алтыбақан. Модели строятся в Blender,
мягкие тени запекаются в цвета вершин -> js/models/kazakh.js
Запуск: blender --background --factory-startup --python tools/blender/kazakh.py -- [куда сохранить .blend]
Формат: треугольники без индексов; p — Int16 (x,y,z), c — Uint8 (r,g,b) на каждую вершину."""
import bpy, sys, os, json, math, struct, base64
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'js', 'models', 'kazakh.js')
FELT, FELT2, ROOF = '#f7f0df', '#e9dcc0', '#fbf6ea'
RED, GOLD, BLUE, WOOD, WOOD2, DARK, ROPE = '#b3262e', '#ffc93c', '#1f8a9e', '#a8622c', '#7a4320', '#3a2418', '#c79a5b'
tris = []                                       # (три точки, цвет, отбрасывает ли тень)
MODELS = {}


def quad(a, b, c, d, col, out, solid=True):
    """Четырёхугольник, повёрнутый лицом в сторону out."""
    n = (b - a).cross(c - a) + (c - a).cross(d - a)
    if n.dot(out) < 0:
        b, d = d, b
    for t in ((a, b, c), (a, c, d)):
        if (t[1] - t[0]).cross(t[2] - t[0]).length > 1e-9:
            tris.append((t, col, solid))


def box(size, m, col, skip=()):
    x, y, z = (s / 2 for s in size)
    for k, (n, u, v) in enumerate((((x, 0, 0), (0, y, 0), (0, 0, z)), ((0, y, 0), (z * 0, 0, z), (x, 0, 0)), ((0, 0, z), (x, 0, 0), (0, y, 0)))):
        n, u, v = Vector(n), Vector(u), Vector(v)
        for s in (1, -1):
            if (k, s) in skip:
                continue
            quad(*(m @ (n * s + p) for p in (u + v, v - u, -u - v, u - v)), col, m.to_3x3() @ (n * s))


# --- Силуэт: (радиус, высота). Стены чуть расширяются, крыша выпуклая
WALL = [(2.2, 0), (2.21, .14), (2.22, .5), (2.23, .95), (2.23, 1.3), (2.23, 1.46)]
DOME = [(2.36, 1.38), (2.2, 1.66), (1.93, 1.97), (1.56, 2.28), (1.1, 2.56), (.62, 2.74)]
N = 32


def along(prof, t):
    """Точка силуэта на расстоянии t метров от начала и нормаль к нему."""
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        l = math.hypot(r1 - r0, z1 - z0)
        if t <= l or (r1, z1) == prof[-1]:
            k = t / l
            return r0 + (r1 - r0) * k, z0 + (z1 - z0) * k, (z1 - z0) / l, (r0 - r1) / l
        t -= l


def on(prof, a, t, lift):
    """Точка на поверхности: угол a (0 — дверь), t — вверх по силуэту. Учитывает гранёность стен."""
    r, z, nr, nz = along(prof, t)
    s = 2 * math.pi / N
    f = (a % s) - s / 2
    r = r * math.cos(s / 2) / math.cos(f) + nr * lift
    return Vector((r * math.sin(a), -r * math.cos(a), z + nz * lift))


def ring(prof, t0, t1, col, lift=0., a0=0., a1=2 * math.pi):
    s = 2 * math.pi / N
    cuts = [a0] + [k * s for k in range(N + 1) if a0 + 1e-4 < k * s < a1 - 1e-4] + [a1]
    for a, b in zip(cuts, cuts[1:]):
        e, m = 1e-6, (a + b) / 2                # чуть внутрь, чтобы угол относился к своей грани
        p = [on(prof, a + e, t0, lift), on(prof, b - e, t0, lift), on(prof, b - e, t1, lift), on(prof, a + e, t1, lift)]
        quad(*p, col, Vector((math.sin(m), -math.cos(m), .3)), lift == 0)


def surf(prof, a, t, lift):
    """Лист для рисования на стене или крыше: (u, v) в метрах -> точка."""
    def P(q):
        v = max(0, t + q[1])
        return on(prof, a + q[0] / along(prof, v)[0], v, lift)
    return P, Vector((math.sin(a), -math.cos(a), .4))


def sheet(m, lift=.012):
    """Лист для рисования на плоскости: u — вдоль x, v — вдоль y матрицы, лицом по z."""
    return (lambda q: m @ Vector((q[0], q[1], lift))), m.to_3x3() @ Vector((0, 0, 1))


def stroke(s, pts, w, col):
    """Лента по точкам (u, v): рисует орнамент прямо по поверхности."""
    L = []
    for i, p in enumerate(pts):
        q0, q1 = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        dx, dy = q1[0] - q0[0], q1[1] - q0[1]
        l = math.hypot(dx, dy) or 1
        k = w / 2 * (1 if i < len(pts) - 1 else .55)
        L.append([(p[0] + g * dy / l * k, p[1] - g * dx / l * k) for g in (1, -1)])
    for (a0, b0), (a1, b1) in zip(L, L[1:]):
        quad(s[0](a0), s[0](b0), s[0](b1), s[0](a1), col, s[1], False)


def horns(s, h, w, col, steps=11, x=0, y=0, f=1):
    """«Қошқар мүйіз»: стебель и два завитка бараньих рогов; f=-1 — вниз."""
    at = lambda q: [(x + u, y + v * f) for u, v in q]
    stroke(s, at([(0, 0), (0, h * .3), (0, h * .62)]), w, col)
    for g in (1, -1):
        pts = []
        for i in range(steps + 1):
            k = i / steps
            e, r = math.pi - k * math.pi * 1.6, h * (.27 - .13 * k)
            pts.append((g * (h * .27 + r * math.cos(e)), h * .66 + r * math.sin(e)))
        stroke(s, at(pts), w, col)


def rev(prof, col, c=(0, 0, 0), n=12, inside=False):
    """Тело вращения: профиль снизу вверх (r, z)."""
    c = Vector(c)
    P = lambda q, a: c + Vector((q[0] * math.sin(a), -q[0] * math.cos(a), q[1]))
    for p, q in zip(prof, prof[1:]):
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            m, dr, dz = (a + b) / 2, q[0] - p[0], q[1] - p[1]
            o = Vector((dz * math.sin(m), -dz * math.cos(m), -dr))
            quad(P(p, a), P(p, b), P(q, b), P(q, a), col, -o if inside else o)


def pole(p, q, r, col, n=6, r2=None):
    p, q = Vector(p), Vector(q)
    d = (q - p).to_track_quat('Z', 'Y')
    r2 = r if r2 is None else r2
    P = lambda c, k, a: c + d @ Vector((k * math.cos(a), k * math.sin(a), 0))
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        o = d @ Vector((math.cos((a + b) / 2), math.sin((a + b) / 2), 0))
        quad(P(p, r, a), P(p, r, b), P(q, r2, b), P(q, r2, a), col, o)
        quad(q, q, P(q, r2, a), P(q, r2, b), col, q - p)
        quad(p, p, P(p, r, a), P(p, r, b), col, p - q)


arc = lambda prof: sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(prof, prof[1:]))
def levels(prof):
    t, out = 0, [0]
    for a, b in zip(prof, prof[1:]):
        t += math.hypot(b[0] - a[0], b[1] - a[1])
        out.append(t)
    return out


# --- Войлок стен и крыши
lv = levels(WALL)
for k, (p, q) in enumerate(zip(lv, lv[1:])):
    ring(WALL, p, q - 1e-6, FELT2 if k == 0 else FELT)
lv = levels(DOME)
for p, q in zip(lv, lv[1:]):
    ring(DOME, p, q - 1e-6, ROOF)
for i in range(N):                              # низ карниза
    a, b = 2 * math.pi * i / N, 2 * math.pi * (i + 1) / N
    quad(on(DOME, a, 0, 0), on(DOME, b, 0, 0), on(WALL, b, 1.38, 0), on(WALL, a, 1.38, 0), FELT2, Vector((0, 0, -1)))

# --- Пояс «басқұр» с орнаментом, верёвки
D = .29                                         # половина дверного проёма в радианах
A0, A1 = D, 2 * math.pi - D
ring(WALL, .74, 1.24, RED, .02, A0, A1)
for t in (.70, 1.21):
    ring(WALL, t, t + .07, GOLD, .035, A0, A1)
ring(WALL, .3, .345, ROPE, .02, A0, A1)
M = 15
for i in range(M):
    horns(surf(WALL, A0 + (A1 - A0) * (i + .5) / M, .8, .04), .4, .06, GOLD, 9)

# --- Крыша: кайма, зубцы, крупные рога и верёвки между ними
ring(DOME, .0, .17, RED, .02)
ring(DOME, .17, .21, GOLD, .03)
for i in range(N):
    stroke(surf(DOME, 2 * math.pi * (i + .5) / N, .03, .035), [(0, 0), (0, .12)], .15, GOLD)
for i in range(8):
    a = 2 * math.pi * (i + .5) / 8
    horns(surf(DOME, a, .3, .035), .92, .1, RED, 12)
    stroke(surf(DOME, a + math.pi / 8, .21, .025), [(0, v) for v in (0, .3, .7, 1.1, 1.5, 1.85)], .05, ROPE)
T = arc(DOME)
ring(DOME, T - .2, T - 1e-6, BLUE, .02)
ring(DOME, T - .25, T - .2, GOLD, .03)

# --- Шаңырақ: обод и выгнутые перекрестья
R0, R1, ZT = .5, .68, 2.72
for i in range(16):
    a, b = 2 * math.pi * i / 16, 2 * math.pi * (i + 1) / 16
    P = lambda r, z, a: Vector((r * math.sin(a), -r * math.cos(a), z))
    o = P(1, 0, (a + b) / 2)
    quad(P(R1, ZT, a), P(R1, ZT, b), P(R1, ZT + .16, b), P(R1, ZT + .16, a), RED, o)
    quad(P(R0, ZT + .16, a), P(R0, ZT + .16, b), P(R1, ZT + .16, b), P(R1, ZT + .16, a), GOLD, Vector((0, 0, 1)))
    quad(P(R0, ZT, a), P(R0, ZT, b), P(R0, ZT + .16, b), P(R0, ZT + .16, a), WOOD2, -o)
    quad(P(0, ZT + .01, a), P(0, ZT + .01, a), P(R0, ZT + .01, b), P(R0, ZT + .01, a), DARK, Vector((0, 0, 1)))
for g in (0, math.pi / 2):
    for off in (-.13, 0, .13):
        w = math.sqrt(.59 ** 2 - off ** 2)
        for i in range(6):
            p = [Vector((-w + 2 * w * k / 6, off, ZT + .14 + .24 * (1 - (2 * k / 6 - 1) ** 2))) for k in (i, i + 1)]
            d = p[1] - p[0]
            m = Matrix.Rotation(g, 4, 'Z') @ Matrix.Translation((p[0] + p[1]) / 2) @ d.to_track_quat('X', 'Z').to_matrix().to_4x4()
            box((d.length * 1.04, .055, .055), m, WOOD, {(0, 1), (0, -1)})

# --- Дверь «сықырлауық»: рама, две створки с узором, порог и свёрнутый войлок
y = -2.24
at = lambda x, yy, z: Matrix.Translation((x, yy, z))
box((1.14, .3, 1.36), at(0, y + .1, .68), DARK)
for s in (1, -1):
    box((.13, .36, 1.36), at(s * .56, y + .02, .68), RED)
    box((.45, .08, 1.14), at(s * .235, y - .08, .64), WOOD)
    for z in (.38, .92):
        box((.31, .04, .4), at(s * .235, y - .13, z), BLUE)
        box((.17, .04, .17), at(s * .235, y - .155, z) @ Matrix.Rotation(math.pi / 4, 4, 'Y'), GOLD)
    box((.05, .07, .16), at(s * .055, y - .15, .65), GOLD)
box((1.3, .4, .14), at(0, y, 1.3), RED)
box((1.3, .06, .05), at(0, y - .2, 1.3), GOLD)
box((1.24, .46, .09), at(0, y - .04, .045), WOOD2)
for i in range(8):                              # рулон войлока над дверью
    a, b = 2 * math.pi * i / 8, 2 * math.pi * (i + 1) / 8
    c = lambda x, g: Vector((x, y - .14 + .12 * math.cos(g), 1.45 + .12 * math.sin(g)))
    o = Vector((0, math.cos((a + b) / 2), math.sin((a + b) / 2)))
    quad(c(-.6, a), c(.6, a), c(.6, b), c(-.6, b), FELT2, o)
    for s in (1, -1):
        e = Vector((s * .6, y - .14, 1.45))
        quad(e, e, c(s * .6, a), c(s * .6, b), ROPE, Vector((s, 0, 0)))
        quad(c(s * .4 - .03, a) + o * .02, c(s * .4 + .03, a) + o * .02, c(s * .4 + .03, b) + o * .02, c(s * .4 - .03, b) + o * .02, RED, o)

MODELS['yurt'] = tris

# --- Казан на огне: камни, тренога, котёл с бауырсаками
IRON, IRON2, STONE, STONE2, OIL, BUN = '#3b4048', '#565d69', '#9a9488', '#7f796f', '#e0912a', '#f2b44c'
tris = []
for i in range(9):
    a = 2 * math.pi * i / 9
    box((.25, .19, .2), at(.62 * math.sin(a), -.62 * math.cos(a), .09) @ Matrix.Rotation(a + i * .4, 4, 'Z') @ Matrix.Rotation(.25, 4, 'X'), STONE if i % 2 else STONE2)
for i in range(4):
    a = math.pi * i / 4 + .3
    pole((-.42 * math.cos(a), -.42 * math.sin(a), .05), (.42 * math.cos(a), .42 * math.sin(a), .13), .055, WOOD2 if i % 2 else WOOD)
for i in range(3):
    a = 2 * math.pi * i / 3 + .5
    pole((.66 * math.sin(a), -.66 * math.cos(a), 0), (.5 * math.sin(a), -.5 * math.cos(a), .84), .035, IRON)
rev([(0, .46), (.3, .5), (.52, .64), (.64, .86), (.66, .95)], IRON, n=16)
rev([(.66, .95), (.72, .96), (.72, 1.0), (.6, 1.0)], IRON2, n=16)
rev([(.52, .8), (.6, 1.0)], IRON, n=16, inside=True)
rev([(.58, .93), (0, .93)], OIL, n=16)
for i in range(11):
    a, d = i * 2.4, .13 * math.sqrt(i)
    box((.17, .17, .12), at(d * math.sin(a), d * math.cos(a), .96) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(.3, 4, 'Y'), BUN)
for s in (1, -1):
    pole((s * .7, -.12, .95), (s * .82, -.12, .99), .028, IRON2)
    pole((s * .7, .12, .95), (s * .82, .12, .99), .028, IRON2)
    pole((s * .82, -.14, .99), (s * .82, .14, .99), .028, IRON2)
MODELS['kazan'] = tris

# --- Пламя: светится само, поэтому без теней
tris = []
for i in range(7):
    a, d, h = i * 2.4, .1 * math.sqrt(i) + (.05 if i else 0), .56 - .05 * i
    c = Vector((d * math.sin(a), d * math.cos(a), .06))
    lean = Vector((.25 * d * math.sin(a), .25 * d * math.cos(a), 0))
    pole(c, c + lean + Vector((0, 0, h * .35)), .06, '#ff7a1a', 5, .11)
    pole(c + lean + Vector((0, 0, h * .35)), c + lean * 2 + Vector((0, 0, h)), .11, '#ffb020' if i % 2 else '#ff8f1f', 5, .004)
    pole(c + Vector((0, -.08, 0)), c + Vector((0, -.1, h * .55)), .06, '#ffe37a', 5, .004)
MODELS['flame'] = tris


def dombra(m):
    """Домбра: корпус-капля, гриф с ладами, две струны. Локально лежит в плоскости xy, лицом по z."""
    side, face, neck = '#8a4418', '#e8a552', '#6b3414'
    O = []
    for i in range(18):
        a = 2 * math.pi * i / 18
        k = (1 + math.cos(a)) / 2                # 1 — верх, у грифа
        O.append((.235 * math.sin(a) * (1 - .45 * k ** 2), .3 + .33 * math.cos(a)))
    P = lambda p, z, s=1: m @ Vector((p[0] * s, .3 + (p[1] - .3) * s, z))
    n = m.to_3x3() @ Vector((0, 0, 1))
    mid = m @ Vector((0, .3, .0))
    for p, q in zip(O, O[1:] + O[:1]):
        quad(P(p, 0, .8), P(q, 0, .8), P(q, .13), P(p, .13), side, (P(p, .1) + P(q, .1)) / 2 - mid)
        quad(P((0, .3), .13), P((0, .3), .13), P(p, .13), P(q, .13), face, n)
        quad(P((0, .3), 0), P((0, .3), 0), P(p, 0, .8), P(q, 0, .8), side, -n)
    box((.062, .86, .06), m @ at(0, 1.02, .12), neck)
    box((.1, .2, .05), m @ at(0, 1.53, .11), side)
    for y0 in (.72, .86, .99, 1.11, 1.22, 1.32):
        box((.066, .014, .064), m @ at(0, y0, .121), '#f5e3b8')
    for s in (1, -1):
        box((.09, .03, .03), m @ at(s * .08, 1.5 + s * .04, .11), DARK)
        box((.008, 1.32, .008), m @ at(s * .014, .81, .168), '#fffbe8')
    box((.15, .022, .04), m @ at(0, .17, .15), neck)
    s = sheet(m, .134)
    for i in range(8):
        a, b = math.pi * i / 4, math.pi * (i + 1) / 4
        quad(*(s[0](q) for q in ((0, .42), (0, .42), (.035 * math.cos(a), .42 + .035 * math.sin(a)), (.035 * math.cos(b), .42 + .035 * math.sin(b)))), DARK, n, False)
    for g in (1, -1):
        horns(s, .13, .02, RED, 7, g * .12, .22)


# --- Дастархан: ковёр, низкий стол, сундук и домбра
tris = []
C = Matrix.Identity(4)
box((3.0, 2.2, .04), at(0, 0, .02), RED)
s = sheet(C, .046)
for x, yy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
    e = [(x * 1.36, -.96), (x * 1.36, .96)] if x else [(-1.36, yy * .96), (1.36, yy * .96)]
    stroke(s, e + [e[-1]], .07, GOLD)
for x in (-1.05, -.35, .35, 1.05):
    horns(s, .42, .05, GOLD, 9, x, -.88)
for x in range(-13, 14):
    for yy in (1, -1):
        box((.05, .1, .02), at(x * .11, yy * 1.14, .015), GOLD)
rev([(.42, .04), (.4, .1), (.16, .14), (.14, .3), (.56, .33), (.66, .36), (.66, .41), (0, .41)], WOOD, (0, -.05, 0), 16)
rev([(.6, .414), (.52, .414)], GOLD, (0, -.05, 0), 16)
rev([(.1, .41), (.2, .5), (.22, .55), (.18, .55), (0, .5)], '#f6fbff', (0, -.05, 0), 10)
for i in range(9):
    a, d = i * 2.4, .055 * math.sqrt(i)
    box((.09, .09, .07), at(d * math.sin(a), -.05 + d * math.cos(a), .6 - .015 * i) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(.4, 4, 'X'), BUN)
for i in range(5):
    a = 2 * math.pi * i / 5 + .3
    o = (.42 * math.sin(a), -.05 - .42 * math.cos(a), 0)
    rev([(.035, .41), (.075, .5), (.06, .5), (0, .47)], '#ffffff', o, 8)
    rev([(.0755, .47), (.078, .495)], BLUE, o, 8)
for x, c, g in ((-1.05, BLUE, .3), (1.08, '#e8792b', -.25), (-.98, '#7a4bc4', -.2)):
    yy = .5 if c == '#7a4bc4' else -.3
    m = at(x, yy, .05) @ Matrix.Rotation(g, 4, 'Z') @ Matrix.Rotation(math.pi / 4, 4, 'Z')
    for k0, z0, k1, z1 in ((.3, 0, .38, .09), (.38, .09, .24, .2)):
        Q = lambda k, z, i: m @ Vector((k * math.cos(math.pi / 2 * i), k * math.sin(math.pi / 2 * i), z))
        for i in range(4):
            quad(Q(k0, z0, i), Q(k0, z0, i + 1), Q(k1, z1, i + 1), Q(k1, z1, i), c, Q(1, 0, i + .5) - m @ Vector((0, 0, 0)))
    quad(*(m @ Vector((.24 * math.cos(math.pi / 2 * i), .24 * math.sin(math.pi / 2 * i), .2)) for i in range(4)), GOLD, Vector((0, 0, 1)))
box((1.2, .55, .5), at(.1, .8, .31), WOOD2)
box((1.28, .62, .12), at(.1, .8, .62), RED)
for x in (-.46, .1, .66):
    box((.07, .58, .5), at(x, .8, .31), GOLD)
box((.16, .06, .16), at(.1, .5, .5), GOLD)
s = sheet(at(.1, .525, .1) @ Matrix.Rotation(math.pi / 2, 4, 'X'), .004)
for x in (-.28, .28):
    horns(s, .36, .045, GOLD, 9, x, .02)
dombra(at(.66, .3, .06) @ Matrix.Rotation(-.12, 4, 'Y') @ Matrix.Rotation(math.pi / 2 - .3, 4, 'X'))
MODELS['dastarkhan'] = tris

# --- Алтыбақан: качели на шести шестах; сиденье отдельно, чтобы качалось
tris = []
TOP = 3.3
for s in (1, -1):
    for i in range(3):
        a = 2 * math.pi * i / 3 + (0 if s > 0 else math.pi)
        d = Vector((math.cos(a) * .95, math.sin(a) * .95, -TOP))
        c = Vector((s * 1.55, 0, TOP))
        pole(c + d, c - d * .1, .075, WOOD, 7, .06)
        for k, col in ((.45, RED), (.5, GOLD), (.55, BLUE)):
            pole(c + d * (k + .024), c + d * (k - .024), .085, col, 7)
    rev([(.15, TOP - .16), (.19, TOP - .08), (.19, TOP + .06), (.13, TOP + .12)], RED, (s * 1.55, 0, 0), 8)
pole((-1.85, 0, TOP), (1.85, 0, TOP), .08, WOOD2, 7)
for x in (-.62, .62):
    pole((x - .07, 0, TOP), (x + .07, 0, TOP), .1, GOLD, 7)
MODELS['altybakan'] = tris
tris = []
SEAT = -2.65
for x in (-.62, .62):
    for yy in (.17, -.17):
        pole((x, 0, 0), (x, yy, SEAT), .022, ROPE, 5)
    for k in (.3, .55):
        box((.1, .05 + .3 * k, .1), at(x, 0, SEAT * k), RED)
box((1.5, .44, .07), at(0, 0, SEAT), WOOD)
box((1.1, .46, .04), at(0, 0, SEAT + .05), RED)
s = sheet(at(0, 0, SEAT + .07), .006)
for x in (-.36, 0, .36):
    horns(s, .3, .04, GOLD, 8, x, -.15)
MODELS['swing'] = tris

# --- Мягкие тени: из каждого угла грани пускаем лучи и смотрим, сколько неба видно
RAYS = []
for i in range(72):                             # лучи с косинусным распределением
    u, g = (i + .5) / 72, i * 2.399963
    RAYS.append(Vector((math.sqrt(u) * math.cos(g), math.sqrt(u) * math.sin(g), math.sqrt(1 - u))))
rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
SHADE = (.50, .40, .46)                         # тень не чёрная, а тёплая сиреневая


def bake(tris, ground=True, shade=True):
    V, F = [], []
    for t, _, solid in tris:
        if solid:                               # орнамент и верёвки — «краска», тени не дают
            F.append((len(V), len(V) + 1, len(V) + 2))
            V += t
    if ground:
        g = len(V)
        V += [Vector((x * 9, y * 9, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        F.append((g, g + 1, g + 2, g + 3))
    bvh, memo, cols = BVHTree.FromPolygons(V, F), {}, []
    for t, c, _ in tris:
        n, mid = (t[1] - t[0]).cross(t[2] - t[0]).normalized(), (t[0] + t[1] + t[2]) / 3
        q = n.to_track_quat('Z', 'Y')
        for p in t:
            if not shade:
                cols.append(rgb(c))
                continue
            p = p.lerp(mid, .06) + n * .012
            key = tuple(round(v, 3) for v in (*p, *n))
            if key not in memo:
                s = 0.
                for r in RAYS:
                    d = bvh.ray_cast(p, q @ r, 2.2)[3]
                    s += 1 if d is None else min(1, d / 2.2) ** .7
                memo[key] = min(1, s / len(RAYS) * 1.12)
            k = memo[key]
            cols.append([round(v * (s + (1 - s) * k)) for v, s in zip(rgb(c), SHADE)])
    return cols


# --- Запись: Blender (z вверх, лицо к -y) -> three.js (y вверх, лицо к +z)
data, done = {}, {}
for name, tris in MODELS.items():
    cols = bake(tris, name != 'swing', name != 'flame')
    V = [p for t in tris for p in t[0]]
    done[name] = (V, cols)
    pts = [(p.x, p.z, -p.y) for p in V]
    q = max(abs(v) for p in pts for v in p) / 32767
    data[name] = {'q': round(q, 9), 'p': base64.b64encode(struct.pack('<%dh' % (len(pts) * 3), *(round(v / q) for p in pts for v in p))).decode(),
                  'c': base64.b64encode(bytes(v for c in cols for v in c)).decode()}
    print(name, len(tris), 'tris')
with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
    f.write('/* Свои модели игры. Собрано tools/blender/kazakh.py в Blender — руками не править */\n')
    f.write('Z.KAZAKH=%s;\n' % json.dumps(data, separators=(',', ':')))
print('KB', os.path.getsize(OUT) // 1024)

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if args:                                        # .blend, чтобы посмотреть и поправить руками
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for n, (name, (V, cols)) in enumerate(done.items()):
        me = bpy.data.meshes.new(name)
        me.from_pydata(V, [], [(i * 3, i * 3 + 1, i * 3 + 2) for i in range(len(V) // 3)])
        layer = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
        for i, c in enumerate(cols):
            layer.data[i].color_srgb = [v / 255 for v in c] + [1]
        o = bpy.data.objects.new(name, me)
        o.location.x = n * 6
        bpy.context.scene.collection.objects.link(o)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args[0]))
