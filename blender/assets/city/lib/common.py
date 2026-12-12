"""Geometry in Blender XY, Z up. Map points enter with a south-positive Z."""
import json
from collections import defaultdict
from math import atan2, cos, floor, hypot, sin, tau
from pathlib import Path

from lib.shapes import Mesh, rect

STONE = 'e4d8bf'
ASPHALT = '424957'
WHITE = 'fff6de'
DARK = '222f3b'
TEAL = '137276'
WINDOW = '457087'
BRICK = '974b37'
GOLD = 'ffb936'


def read_map() -> dict:
    source = Path(__file__).resolve().parents[4] / '.cache/downtown.json'
    return json.loads(source.read_text(encoding='utf8'))


def xy(points):
    return [(x, -z) for x, z in points]


def polygon(points):
    ring = xy(points)
    if sum(a*d-b*c for (a, b), (c, d) in edges(ring)) < 0:
        ring.reverse()
    return ring


def edges(points):
    return zip(points, points[1:]+points[:1])


def cell(x, y):
    return floor(x/200), floor(-y/200)


def district(x, y):
    z = -y
    if -14350 <= x <= -10070 and -13520 <= z <= -5920:
        return 'lake'
    if -8040 <= x <= -5460 and -4610 <= z <= -1380:
        return 'speedway'
    if 345 <= x <= 2320 and -12280 <= z <= -10150:
        return 'ripple'
    if not (-2080 <= x <= 2190 and -2040 <= z <= 2190):
        return None
    if x < -530 or (x < 0 and z > 530):
        return 'west'
    if x >= 480 or z > 530:
        return 'east'
    return 'center'


class Layer(Mesh):
    def __init__(self, batch):
        super().__init__()
        self.batch = batch

    def face(self, points, color):
        self.batch.triangles += len(points)-2
        super().face(points, color)


class Batch:
    """One material per layer per cell, ground-centered at the common origin."""
    def __init__(self, streamed=False):
        self.streamed = streamed
        self.layers = defaultdict(lambda: Layer(self))
        self.triangles = 0

    def at(self, x=0, y=0):
        suffix = '_%d_%d' % cell(x, y) if self.streamed else ''
        return lambda name: self.layers[name+suffix]

    def finish(self):
        print('Baking', len(self.layers), 'layers,', self.triangles, 'triangles including collision')
        for name, mesh in self.layers.items():
            if mesh.faces:
                if self.streamed and not name.startswith('COL_'):
                    obj = mesh.finish(name.split('_')[0], True)
                    obj.name = name
                    obj.data.name = name
                else:
                    mesh.finish(name, not name.startswith('COL_'))


def segment(mesh, a, b, width, z, color, offset=0, pad=0):
    x, y = a
    dx, dy = b[0]-x, b[1]-y
    dist = hypot(dx, dy)
    if dist < 0.01:
        return
    mesh.face(rect(x+dx/2-dy*offset/dist, y+dy/2+dx*offset/dist, z,
                   dist+pad, width, angle=atan2(dy, dx)), color)


def pillar(mesh, x, y, start, end, radius, color, sides=8):
    mesh.lathe(x, y, [(start, radius), (end, radius)], color, sides)


def strip(mesh, points, width, height, color, offset=0):
    """Connected strip with mitered joins to avoid gaps between curved segments."""
    normals = []
    for (x, y), (a, b) in zip(points, points[1:]):
        d = max(0.001, hypot(a-x, b-y))
        normals.append(((y-b)/d, (a-x)/d))
    last = None
    for i, (x, y) in enumerate(points):
        ax, ay = normals[max(i-1, 0)]
        bx, by = normals[min(i, len(normals)-1)]
        scale = max(0.35, 1 + ax*bx + ay*by)
        here = [(x+(ax+bx)*r/scale, y+(ay+by)*r/scale, height)
                for r in (offset-width/2, offset+width/2)]
        if last:
            mesh.face([last[0], here[0], here[1], last[1]], color)
        last = here


class Wall:
    """A vertical sign or facade. Positive depth is outside a CCW block."""
    def __init__(self, a, b):
        self.x, self.y = a
        dx, dy = b[0]-self.x, b[1]-self.y
        self.d = max(0.001, hypot(dx, dy))
        self.u, self.v = dx/self.d, dy/self.d
        self.angle = atan2(dy, dx)

    def at(self, distance, depth=0):
        return self.x+distance*self.u+depth*self.v, self.y+distance*self.v-depth*self.u

    def panel(self, mesh, left, right, low, high, color, depth=0.08):
        x, y = self.at(left, depth)
        a, b = self.at(right, depth)
        mesh.face([(x, y, low), (a, b, low), (a, b, high), (x, y, high)], color)

    def box(self, mesh, x, y, z, width, depth, height, color):
        mesh.box(*self.at(x, y), z, width, depth, height, color, angle=self.angle)

    def label(self, mesh, text, center, depth, z, width, color):
        # Custom 3x5 block lettering in horizontal runs, no font dependency.
        step = width/(len(text)*4-1)
        for i, letter in enumerate(text.upper()):
            for j, row in enumerate(LETTERS.get(letter, '00000')):
                bits = int(row)
                for a, b in SPANS[bits]:
                    left = center-width/2 + step*(i*4+a)
                    self.panel(mesh, left, left+step*(b-a), z+(1.5-j)*step, z+(2.5-j)*step, color, depth)


SPANS = [(), ((2, 3),), ((1, 2),), ((1, 3),), ((0, 1),), ((0, 1), (2, 3)), ((0, 2),), ((0, 3),)]
LETTERS = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-', [
    '25755', '65656', '74447', '65556', '74647', '74644', '74557', '55755', '72227',
    '11152', '55655', '44447', '57755', '57555', '75557', '75744', '75573', '75655',
    '74717', '72222', '55557', '55552', '55775', '55255', '55222', '71247', '75557',
    '26227', '71747', '71717', '55711', '74717', '74757', '71111', '75757', '75717', '00700',
]))


def band(mesh, x, y, z, radius, color, n=12, width=0.3):
    for i in range(n):
        a = i*tau/n
        b = (i+1)*tau/n
        mesh.face([(x+r*cos(t), y+r*sin(t), z) for t, r in
                   [(a, radius), (b, radius), (b, radius-width), (a, radius-width)]], color)
