"""Extract greens and building-use hints from the shared Geofabrik Indiana PBF.

Run from the repo root with the same uv environment as buildings.py:
uv run --no-project --python 3.12 --with osmium==4.4.0 --with shapely==2.2.0 python tools/metro/parks.py

Derived data © OpenStreetMap contributors, ODbL 1.0.
https://www.openstreetmap.org/copyright
"""

import json
import math
from collections import Counter, defaultdict
from collections.abc import Iterable, Iterator
from pathlib import Path

import osmium
import shapely as geo
from shapely.affinity import affine_transform
from shapely.geometry.base import BaseGeometry

SOURCE = Path("data/osm/indiana.osm.pbf")
CACHE = Path(".cache")
CHUNK = 400
GRID = 0.05  # Metres. Shared precision for intersections at chunk boundaries.
X_SCALE = 111320 * math.cos(math.radians(39.768522))
PROJECTION = (X_SCALE, 0, 0, -111132, 86.158043 * X_SCALE, 39.768522 * 111132)

# Higher-detail cover wins over a broader park label at the same elevation.
# A mask cuts out mapped water, paved areas and sports courts without emitting them.
GREEN = {
    "mask": {
        "natural": ("water",),
        "waterway": ("riverbank",),
        "landuse": ("reservoir", "basin"),
        "amenity": ("parking",),
        "leisure": ("swimming_pool",),
    },
    "pitch": {"leisure": ("pitch",)},
    "wood": {
        "natural": ("wood", "scrub"),
        "landuse": ("forest",),
    },
    "grass": {
        "landuse": ("grass", "meadow", "village_green"),
        "natural": ("grassland",),
    },
    "cemetery": {"landuse": ("cemetery",), "amenity": ("grave_yard",)},
    "golf_course": {"leisure": ("golf_course",)},
    "park": {
        "leisure": ("park", "nature_reserve", "dog_park", "garden"),
        "landuse": ("recreation_ground",),
    },
}
USES = {
    "amenity": ("school", "college", "university", "hospital", "place_of_worship"),
    "landuse": (
        "residential", "industrial", "commercial", "retail", "farmland",
        "farmyard", "railway", "garages", "institutional", "education",
    ),
}
COVER_TAGS = {
    (key, value): name
    for name, tags in GREEN.items()
    for key, values in tags.items()
    for value in values
}
USE_TAGS = {(key, value) for key, values in USES.items() for value in values}
Feature = tuple[geo.Polygon, str]


def classify(tags: osmium.osm.TagList) -> str | None:
    if tags.get("area") == "no" or tags.get("building", "no") != "no":
        return None
    if tags.get("amenity") == "parking" and tags.get("parking") == "underground":
        return None
    if tags.get("leisure") == "pitch":
        if tags.get("surface") in ("grass", "artificial_turf"):
            return "pitch"
        if "surface" not in tags and tags.get("sport") in (
            "soccer", "american_football", "baseball", "softball", "rugby_union"
        ):
            return "pitch"
        return "mask"
    for key in ("natural", "waterway", "leisure", "amenity", "landuse"):
        value = tags.get(key)
        if (key, value) in COVER_TAGS:
            return COVER_TAGS[key, value]
        if (key, value) in USE_TAGS:
            return value
    return None


def polygons(shape: BaseGeometry) -> Iterator[geo.Polygon]:
    """Clipping can also leave lines and points where two boundaries meet."""
    if isinstance(shape, geo.Polygon):
        if not shape.is_empty:
            yield shape
    elif isinstance(shape, (geo.MultiPolygon, geo.GeometryCollection)):
        for part in shape.geoms:
            yield from polygons(part)


def extract(bounds: geo.Polygon, outer: BaseGeometry) -> Iterator[Feature]:
    pairs = sorted(COVER_TAGS.keys() | USE_TAGS)
    # Assemble multipolygon relations before clipping so boundary-crossing
    # fragments and inner rings survive. Filter in native code before Python.
    source = (
        osmium.FileProcessor(SOURCE)
        .with_areas(osmium.filter.TagFilter(*pairs))
        .with_filter(osmium.filter.EntityFilter(osmium.osm.AREA))
        .with_filter(osmium.filter.TagFilter(*pairs))
    )
    factory = osmium.geom.WKBFactory()
    geo.prepare(bounds)
    counts: Counter[str] = Counter()
    for area in source:
        if not area.num_rings()[0]:
            continue
        shape = geo.from_wkb(factory.create_multipolygon(area))
        if not bounds.intersects(shape):
            continue
        kind = classify(area.tags)
        if not kind:
            continue
        shape = affine_transform(shape, PROJECTION)
        if not shape.is_valid:
            shape = geo.make_valid(shape)
        shape = geo.set_precision(shape.simplify(0.4), GRID)
        pieces = list(polygons(shape.intersection(outer)))
        if pieces:
            counts[kind] += 1
            for part in pieces:
                yield part, kind
    print("OSM areas intersecting outer extent:", dict(sorted(counts.items())), flush=True)


def greens(features: list[Feature]) -> Iterator[Feature]:
    """Partition cover per chunk. A polygon and its containing park never overlap."""
    index = geo.STRtree([shape for shape, _ in features])
    cells = set()
    for shape, kind in features:
        if kind != "mask":
            x0, z0, x1, z1 = shape.bounds
            for x in range(math.floor(x0 / CHUNK), math.ceil(x1 / CHUNK)):
                for z in range(math.floor(z0 / CHUNK), math.ceil(z1 / CHUNK)):
                    cells.add((x * CHUNK, z * CHUNK))
    for x, z in sorted(cells):
        cell = geo.set_precision(geo.box(x, z, x + CHUNK, z + CHUNK), GRID)
        layers = defaultdict(list)
        for i in sorted(index.query(cell, predicate="intersects")):
            shape, kind = features[i]
            layers[kind].extend(polygons(shape.intersection(cell)))
        available = cell
        for kind in GREEN:
            if not layers[kind] or available.is_empty:
                continue
            cover = geo.union_all(layers[kind], grid_size=GRID)
            if kind != "mask":
                for piece in polygons(available.intersection(cover)):
                    if piece.area >= 2:
                        yield piece, kind
            available = available.difference(cover)


def ring(line: geo.LinearRing) -> list[tuple[float, float]]:
    return [(round(x, 2), round(z, 2)) for x, z in line.coords[:-1]]


def emit(name: str, features: Iterable[Feature]) -> None:
    target = CACHE / f"metro-{name}.ndjson"
    pending = target.with_suffix(".ndjson.tmp")
    count = holes = vertices = 0
    areas = Counter()
    with pending.open("w", encoding="utf-8", newline="\n") as output:
        for shape, kind in features:
            row = [ring(shape.exterior), [ring(hole) for hole in shape.interiors], kind]
            output.write(json.dumps(row, separators=(",", ":"), allow_nan=False) + "\n")
            count += 1
            holes += len(shape.interiors)
            vertices += geo.get_num_coordinates(shape) - 1 - len(shape.interiors)
            areas[kind] += shape.area
    if not count:
        raise RuntimeError(f"No {name} found in {SOURCE} for the given region")
    pending.replace(target)
    print(f"{target}: {count} polygons, {holes} holes, {vertices} vertices", flush=True)
    if name == "parks":
        print("Green km²:", {k: round(v / 1e6, 3) for k, v in sorted(areas.items())},
              "total", round(areas.total() / 1e6, 3), flush=True)


def main() -> None:
    region = json.loads(Path(__file__).with_name("region.json").read_text(encoding="utf-8-sig"))
    south, west, north, east = region["extent"]
    bounds = geo.box(west, south, east, north)
    outer = geo.set_precision(affine_transform(bounds, PROJECTION), GRID)
    for rect in region["exclude"]:
        outer = outer.difference(geo.set_precision(geo.box(*rect), GRID))
    cover: list[Feature] = []
    uses: list[Feature] = []
    for feature in extract(bounds, outer):
        (cover if feature[1] in GREEN else uses).append(feature)
    CACHE.mkdir(exist_ok=True)
    # Prefer a smaller, specific site to a broad residential zone during lookup.
    emit("landuse", sorted(uses, key=lambda feature: feature[0].area))
    emit("parks", greens(cover))


if __name__ == "__main__":
    main()
