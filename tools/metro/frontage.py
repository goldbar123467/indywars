"""Add a facade orientation hint without shipping a second road network."""

import json
import sys
from itertools import batched
from pathlib import Path

import numpy as np
import osmium
import shapely as geo

sys.dont_write_bytecode = True
from buildings import OUTPUT, PBF, REGION, project


def streets() -> geo.STRtree:
    south, west, north, east = json.loads(REGION.read_text(encoding="utf-8"))["extent"]
    # Avoid freeways, driveways and rear service alleys. Only a rough bearing is
    # retained. Actual entrances cannot be inferred from a footprint.
    kinds = ("residential", "primary", "secondary", "tertiary", "living_street", "unclassified")
    source = (
        osmium.FileProcessor(PBF)
        .with_locations()
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
        .with_filter(osmium.filter.TagFilter(*[("highway", kind) for kind in kinds]))
    )
    lines = []
    for way in source:
        if not way.nodes or any(way.tags.get(k, "no") != "no" for k in ("tunnel", "bridge", "area")):
            continue
        first = way.nodes[0]
        if (first.location.valid() and west - 0.02 < first.lon < east + 0.02
                and south - 0.02 < first.lat < north + 0.02):
            points = [project(n.lon, n.lat) for n in way.nodes if n.location.valid()]
            if len(points) >= 2:
                lines.append(geo.LineString(points))
    if not lines:
        raise ValueError("No streets in source")
    return geo.STRtree(lines)


def annotate(source: Path) -> None:
    index = streets()
    staged = source.with_suffix(".oriented")
    with source.open(encoding="utf-8") as rows, staged.open("w", encoding="utf-8", newline="\n") as out:
        for batch in batched(rows, 8192):
            centers = []
            for line in batch:
                ring = json.loads(line)[0]
                centers.append([sum(p[i] for p in ring) / len(ring) for i in (0, 1)])
            xy = np.asarray(centers)
            points = geo.points(xy)
            nearest = index.geometries[index.nearest(points)]
            edges = geo.shortest_line(points, nearest)
            delta = geo.get_coordinates(geo.get_point(edges, 1)) - xy
            angles = np.rint(np.degrees(np.arctan2(delta[:, 1], delta[:, 0])))
            for row, angle, dist in zip(batch, angles, geo.length(edges), strict=True):
                info = json.loads(row)[:5]
                info.append(int(angle) if 0 < dist < 100 else None)
                out.write(json.dumps(info, separators=(",", ":"), allow_nan=False) + "\n")
    staged.replace(source)


if __name__ == "__main__":
    annotate(OUTPUT)
