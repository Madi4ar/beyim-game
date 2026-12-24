"""Сборка моделей Kenney (CC0) в js/models/*.js: только нужные анимации, всё встроено
(игра открывается и без сервера).
Запуск: python tools/build-models.py <папка animated-characters-protagonists>
Нужен Pillow."""
import sys, json, struct, base64, io, os
from PIL import Image
import costumes

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'models')
PRO_SKINS = ['skater-masculine', 'adventurer', 'skater-feminine']
PRO_CLIPS = ['idle', 'run', 'jump', 'crouch', 'death']


def load(path):
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n]), b[28 + n:]


def raw(j, b, i):
    """Плотные байты аксессора."""
    a = j['accessors'][i]
    v = j['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    s = n * {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}[a['componentType']]
    st = v.get('byteStride', s)
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    return b''.join(b[o + k * st:o + k * st + s] for k in range(a['count']))


class Glb:
    def __init__(self, path):
        self.src, self.b = load(path)
        self.acc, self.views, self.bin, self.seen, self.anims = [], [], bytearray(), {}, []
        s = self.src
        self.meshes = [{'name': m['name'], 'primitives': [
            {'attributes': {k: self.copy(s, self.b, v) for k, v in p['attributes'].items() if k != 'TANGENT'},
             'indices': self.copy(s, self.b, p['indices'])} for p in m['primitives']]} for m in s['meshes']]
        self.skins = [dict(k, inverseBindMatrices=self.copy(s, self.b, k['inverseBindMatrices'])) for k in s['skins']]
        self.names = {n['name']: i for i, n in enumerate(s['nodes'])}

    def copy(self, j, b, i):
        a = j['accessors'][i]
        data = raw(j, b, i)
        key = (data, a['type'], a['componentType'])
        if key not in self.seen:
            while len(self.bin) % 4:
                self.bin.append(0)
            self.views.append({'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)})
            self.bin += data
            self.acc.append({k: v for k, v in a.items() if k not in ('bufferView', 'byteOffset')} | {'bufferView': len(self.views) - 1})
            self.seen[key] = len(self.acc) - 1
        return self.seen[key]

    def clip(self, j, b, anim, name, scale):
        sam, ch = [], []
        for c in anim['channels']:
            node = j['nodes'][c['target']['node']]['name']
            if node not in self.names or (not scale and c['target']['path'] == 'scale'):
                continue
            s = anim['samplers'][c['sampler']]
            sam.append({'input': self.copy(j, b, s['input']), 'output': self.copy(j, b, s['output']),
                        'interpolation': s.get('interpolation', 'LINEAR')})
            ch.append({'sampler': len(sam) - 1, 'target': {'node': self.names[node], 'path': c['target']['path']}})
        self.anims.append({'name': name, 'samplers': sam, 'channels': ch})

    def pack(self):
        while len(self.bin) % 4:
            self.bin.append(0)
        s = self.src
        j = {'asset': {'version': '2.0'}, 'scene': s.get('scene', 0), 'scenes': s['scenes'], 'nodes': s['nodes'],
             'meshes': self.meshes, 'skins': self.skins, 'animations': self.anims, 'accessors': self.acc,
             'bufferViews': self.views, 'buffers': [{'byteLength': len(self.bin)}]}
        t = json.dumps(j, separators=(',', ':')).encode()
        t += b' ' * (-len(t) % 4)
        return (struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(self.bin)) + struct.pack('<I4s', len(t), b'JSON') + t +
                struct.pack('<I4s', len(self.bin), b'BIN\0') + bytes(self.bin))


def png(im):
    o = io.BytesIO()
    im.save(o, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(o.getvalue()).decode()


def write(name, models, tex):
    p = os.path.join(OUT, name + '.js')
    with open(p, 'w', encoding='utf-8', newline='\n') as f:
        f.write('/* Kenney (www.kenney.nl), CC0. Собрано tools/build-models.py — руками не править */\n')
        f.write('Z.MODELS.%s=%s;\n' % (name, json.dumps({'glb': models, 'tex': tex}, separators=(',', ':'))))
    print(name, os.path.getsize(p) // 1024, 'KB')


pro = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
g = Glb(os.path.join(pro, 'Models', 'GLB format', 'character-medium.glb'))
for n in PRO_CLIPS:
    j, b = load(os.path.join(pro, 'Animations', 'GLB format', n + '.glb'))
    g.clip(j, b, next(a for a in j['animations'] if a['name'].lower() == n), n, False)
tex = {}
for n in PRO_SKINS:
    im = Image.open(os.path.join(pro, 'Skins', n + '.png')).convert('RGB')
    if n.startswith('skater'):                      # казахский костюм; мелкий узор — в полном размере
        c = costumes.GIRL if n.endswith('feminine') else costumes.BOY
        tex[n] = png(costumes.costume(im, c).quantize(128, dither=Image.Dither.NONE))
        tex['hat-' + n] = png(costumes.hat_band(c).quantize(32))
        continue
    tex[n] = png(im.resize((512, 512), Image.LANCZOS).quantize(128))
for n, c in costumes.HEROES.items():
    im = Image.open(os.path.join(pro, 'Skins', 'skater-%s.png' % ('feminine' if c['girl'] else 'masculine')))
    tex[n] = png(costumes.costume(im, c).quantize(128, dither=Image.Dither.NONE))
    if 'cape' in c:
        tex['cape-' + n] = png(costumes.cape(c).quantize(32))
    if n == 'dombra':
        tex['hat-' + n] = png(costumes.hat_band(c).quantize(32))
write('pro', {'medium': base64.b64encode(g.pack()).decode()}, tex)
