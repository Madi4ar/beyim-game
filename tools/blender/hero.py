"""Мягкие тени на теле героев (под подбородком, между ног, под мышками): по одному байту на вершину -> js/models/shade.js
Запуск после tools/build-models.py: blender --background --factory-startup --python tools/blender/hero.py"""
import os, json, math, struct, base64
from mathutils import Vector
from mathutils.bvhtree import BVHTree

DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'js', 'models')
s = open(os.path.join(DIR, 'pro.js'), encoding='utf-8').read()
g = base64.b64decode(json.loads(s[s.index('=') + 1:].rstrip().rstrip(';'))['glb']['medium'])
n = struct.unpack_from('<I', g, 12)[0]
j, b = json.loads(g[20:20 + n]), g[28 + n:]


def acc(i):
    a = j['accessors'][i]
    v = j['bufferViews'][a['bufferView']]
    f = '<%d%s' % ({'SCALAR': 1, 'VEC3': 3}[a['type']], {5126: 'f', 5123: 'H', 5125: 'I'}[a['componentType']])
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    return [struct.unpack_from(f, b, o + k * struct.calcsize(f)) for k in range(a['count'])]


p = j['meshes'][0]['primitives'][0]
P, N = ([Vector(v) for v in acc(p['attributes'][k])] for k in ('POSITION', 'NORMAL'))
I = [v[0] for v in acc(p['indices'])]
bvh = BVHTree.FromPolygons(P, [I[k:k + 3] for k in range(0, len(I), 3)])
R, FAR, out = 160, 1.1, []
for v, m in zip(P, N):
    q, s = m.to_track_quat('Z', 'Y'), 0
    for i in range(R):
        u, a = (i + .5) / R, i * 2.399963
        d = bvh.ray_cast(v + m * .025, q @ Vector((math.sqrt(u) * math.cos(a), math.sqrt(u) * math.sin(a), math.sqrt(1 - u))), FAR)[3]
        s += 1 if d is None else (d / FAR) ** .6
    out.append(round(255 * min(1, s / R * 1.08)))
with open(os.path.join(DIR, 'shade.js'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('/* Тени на теле героев. Собрано tools/blender/hero.py — руками не править */\nZ.HEROSHADE="%s";\n' % base64.b64encode(bytes(out)).decode())
print('verts', len(out), 'min', min(out), 'mean', sum(out) // len(out))
