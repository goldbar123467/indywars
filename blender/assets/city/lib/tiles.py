"""County GLBs. Each 4 km group contains independently culled 200 m cells."""
import os
from collections import defaultdict
from math import hypot
from pathlib import Path

import bpy

from assets.city.lib.common import ASPHALT, WHITE, Batch, polygon, read_map, segment, strip, xy
from lib.shapes import Mesh

OUT = Path(__file__).resolve().parents[4] / '.cache'


def road_surface(batch, road):
    width = road['width']
    points = xy(road['points'])
    kind = road['class']
    freeway = kind.startswith('motorway')
    sidewalk = '878881' if freeway else 'cbc8bb'
    # Split at cell changes, keeping shared endpoints in both adjacent strips.
    run = []
    active = None
    for a,b in zip(points,points[1:]):
        x,y = (a[0]+b[0])/2,(a[1]+b[1])/2
        layer = batch.at(x,y)('Roads')
        if layer is not active:
            if run:
                strip(active,run,width+4.8,-0.06,sidewalk)
                strip(active,run,width,0,ASPHALT)
            active = layer
            run = [a]
        run.append(b)
        if hypot(a[0]-b[0],a[1]-b[1])<5:
            continue
        if road['oneway']=='no' and width>=8:
            segment(layer,a,b,0.19,0.019,'f0c55a',pad=-3)
        if width>=12 or freeway:
            for side in (-1,1):
                segment(layer,a,b,0.15,0.02,WHITE,offset=side*(width/2-0.46))
        if freeway:
            for j in range(1,road['lanes']):
                segment(layer,a,b,0.122,0.016,'d2d2cb',width*(j/road['lanes']-0.5),-1)
    if run:
        strip(active,run,width+4.8,-0.06,sidewalk)
        strip(active,run,width,0,ASPHALT)


def shell(batch, proxy, building):
    ring = polygon(building['points'])
    key,h = building['id'],building['height']
    stone = batch.at(*ring[0])('Buildings')
    roof = [(x,y,h) for x,y in ring]
    stone.loft([[(x,y,-0.31) for x,y in ring],roof],
               ['d5c9b4','9a5a46','b6886c','b4bdb5','cabb9b','d6cec1'][key%6],False)
    stone.face(roof,'655c54' if building.get('house') else 'a6a7a0')
    proxy.loft([[(x,y,-0.4) for x,y in ring],[(x,y,4) for x,y in ring]],'Rubber',False)


def export(key, roads, buildings):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    batch = Batch(streamed=True)
    proxy = Mesh()
    for road in roads:
        road_surface(batch,road)
    for building in buildings:
        shell(batch,proxy,building)
    batch.finish()
    if proxy.faces:
        proxy.finish('COL_'+key)
    path = OUT / (key+'.glb')
    result = bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', export_yup=True,
                                      export_cameras=False, export_lights=False, export_apply=True,
                                      export_vertex_color='ACTIVE', export_extras=False,
                                      export_animations=False)
    if 'FINISHED' not in result or not path.exists():
        raise RuntimeError('County export failed: '+key)


def build_tiles():
    world = read_map()
    roads, buildings = defaultdict(list), defaultdict(list)
    for road in world['roads']:
        if 'tile' in road:
            roads[road['tile']].append(road)
    for building in world['buildings']:
        if 'tile' in building:
            buildings[building['tile']].append(building)
    # Optional modular sharding for independent Blender background processes.
    step = int(os.environ.get('CITY_SHARDS','1'))
    start = int(os.environ.get('CITY_SHARD','0'))
    for key in sorted(set(roads)|set(buildings))[start::step]:
        print('Baking',key,len(roads[key]),'roads and',len(buildings[key]),'shells')
        export(key,roads[key],buildings[key])
