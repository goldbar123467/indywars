"""Extract a single, consistently dated road layer using the shared Geofabrik extract.

uv run --no-project --python 3.12 --with osmium==4.4.0 python tools/county.py
"""
import gzip
import json
from pathlib import Path

import osmium

SOURCE = Path('data/osm/indiana.osm.pbf')
DEST = Path('data/osm/county')
TYPES = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary'}
TYPES |= {k + '_link' for k in TYPES}
TYPES |= {'residential', 'living_street', 'unclassified'}
KEYS = {'highway', 'ref', 'name', 'oneway', 'lanes', 'maxspeed', 'bridge', 'tunnel', 'area', 'layer', 'junction'}


def main() -> None:
    DEST.mkdir(parents=True, exist_ok=True)
    ways = []
    source = osmium.FileProcessor(SOURCE).with_locations().with_filter(
        osmium.filter.EntityFilter(osmium.osm.WAY)).with_filter(osmium.filter.TagFilter(
            *(('highway', road) for road in sorted(TYPES))))
    for way in source:
        if not way.nodes or not way.nodes[0].location.valid():
            continue
        node = way.nodes[0]
        if not (39.60 < node.lat < 39.96 and -86.37 < node.lon < -85.91):
            continue
        if not any(39.63 <= n.lat <= 39.93 and -86.34 <= n.lon <= -85.94 for n in way.nodes if n.location.valid()):
            continue
        tags = {k: way.tags[k] for k in sorted(KEYS) if k in way.tags}
        geometry = [{'lon': n.lon, 'lat': n.lat} for n in way.nodes if n.location.valid()]
        ways.append({'id': way.id, 'type': 'way', 'tags': tags, 'geometry': geometry})
    if not ways:
        raise ValueError('No road data found in Indiana extract')
    header = source.header.get('osmosis_replication_timestamp')
    obj = {'osm3s': {'timestamp_osm_base': header}, 'elements': ways}
    path = DEST / 'county.json.gz'
    path.with_suffix('.temp').write_bytes(gzip.compress(json.dumps(obj, separators=(',', ':')).encode(), compresslevel=5, mtime=0))
    path.with_suffix('.temp').replace(path)
    print(header, len(ways), path.stat().st_size)
    controls = []
    points = osmium.FileProcessor(SOURCE, osmium.osm.NODE).with_filter(osmium.filter.TagFilter(
        ('highway','stop'),('highway','traffic_signals'),('highway','bus_stop')))
    for n in points:
        if 39.63 <= n.lat <= 39.93 and -86.34 <= n.lon <= -85.94:
            controls.append({'id':n.id,'lat':n.lat,'lon':n.lon,'type':'node','tags':{'highway': n.tags['highway']}})
    obj['elements'] = controls
    (DEST / 'controls.json.gz').write_bytes(gzip.compress(json.dumps(obj).encode(),mtime=0))
    print(len(controls), 'traffic controls')


if __name__ == '__main__':
    main()
