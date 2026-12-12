"""Build projected outer rings from a shared Indiana PBF and two ML footprint tiles.

Run from the repository root with the pinned uv environment in build.mjs.
The staged data is ODbL. Microsoft inputs are CDLA Permissive 2.0.
"""

import gzip
import hashlib
import json
import math
import re
import shutil
from collections import Counter
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import osmium
import shapely as geo

PBF = Path("data/osm/indiana.osm.pbf")
OUTPUT = Path(".cache/metro-buildings.ndjson")
REGION = Path(__file__).with_name("region.json")
X_SCALE = 111320 * math.cos(math.radians(39.768522))
# Pinned rows of Microsoft's GlobalMLBuildingFootprints dataset-links.csv.
BASE = "https://bfppub.z5.web.core.windows.net/2026-11-12/global-buildings.geojsonl/RegionName=UnitedStates"
TILES = {
    "032000103": ("00000", "c2a56c16dee29c62d7596430db6d6ec7c38efaf1c7159e45cc3441a82c43aefa"),
    "032000121": ("00115", "094c66403a161516ef505227c245fe95d1abe41e0a8d79656976437cdd9135ad"),
}
DRIVABLE = {
    "motorway", "trunk", "primary", "secondary", "tertiary",
    "residential", "unclassified", "living_street", "busway", "service",
}
NON_SOLID = {"no", "roof", "bridge", "carport", "canopy", "construction", "ruins"}
type Metadata = tuple[float, str, str, str]  # height, kind, geometry source, height source


def cached_tile(key: str) -> Path:
    part, digest = TILES[key]
    file = OUTPUT.with_name(f"metro-buildings-{key}.geojsonl.gz")
    candidate = file if file.exists() else file.with_suffix(".partial")
    if candidate != file:
        url = f"{BASE}/quadkey={key}/part-{part}-4b4e6876-7466-49a9-940f-834dab87ccde.c000.csv.gz"
        with urlopen(url, timeout=120) as response, candidate.open("wb") as out:
            shutil.copyfileobj(response, out)
    with candidate.open("rb") as src:
        if hashlib.file_digest(src, "sha256").hexdigest() != digest:
            raise ValueError(f"Checksum mismatch for {candidate}")
    if candidate != file:
        candidate.replace(file)
    return file


def project(lon: float, lat: float) -> tuple[float, float]:
    return (lon + 86.158043) * X_SCALE, (39.768522 - lat) * 111132


def osm_height(tags: osmium.osm.TagList) -> tuple[float, str]:
    text = tags.get("height", "").strip().lower()
    match = re.fullmatch(r"""(\d+(?:\.\d+)?)\s*(m|ft|feet|')?\s*(?:(\d+)")?""", text)
    if match:
        meters = float(match[1])
        if match[2] in {"ft", "feet", "'"}:
            meters = 0.3048 * meters + 0.0254 * int(match[3] or 0)
        if 1 <= meters <= 250:
            return meters, "tag"
    levels = tags.get("building:levels", "")
    if re.fullmatch(r"\d+(?:\.\d+)?", levels) and 0 < float(levels) <= 60:
        return float(levels) * 3.4, "levels"
    return 0, "unknown"


def read_osm(
    extent: list[float],
) -> tuple[list[Metadata], list[geo.Polygon], list[geo.LineString]]:
    south, west, north, east = extent
    rows, shapes, roads = [], [], []
    # Assemble multipolygons too. Only outer rings are supported by the mesh format.
    osm = (
        osmium.FileProcessor(PBF)
        .with_areas(osmium.filter.KeyFilter("building"))
        .with_filter(osmium.filter.EntityFilter(osmium.osm.WAY | osmium.osm.AREA))
        .with_filter(osmium.filter.KeyFilter("building", "highway"))
    )
    for obj in osm:
        if obj.is_way():
            highway = obj.tags.get("highway", "").removesuffix("_link")
            if highway not in DRIVABLE or not obj.nodes:
                continue
            if highway == "service" and obj.tags.get("service") in {"driveway", "parking_aisle"}:
                continue
            if any(obj.tags.get(tag, "no") != "no" for tag in ("bridge", "tunnel", "area")):
                continue
            first = obj.nodes[0]
            # Pad the road crop so ways starting outside the rectangle can
            # still prevent false additions at its edges.
            if (
                first.location.valid()
                and west - 0.02 < first.lon < east + 0.02
                and south - 0.02 < first.lat < north + 0.02
            ):
                points = [project(n.lon, n.lat) for n in obj.nodes if n.location.valid()]
                if len(points) >= 2:
                    roads.append(geo.LineString(points))
            continue
        kind = obj.tags.get("building")
        if not kind or kind in NON_SOLID or obj.tags.get("location") == "underground":
            continue
        for ring in obj.outer_rings():
            first = ring[0]
            if not (west <= first.lon <= east and south <= first.lat <= north):
                continue
            shapes.append(geo.Polygon([project(n.lon, n.lat) for n in ring]))
            height, source = osm_height(obj.tags)
            rows.append((height, kind, "osm", source))
    print(f"OSM: {len(shapes):,} solid outlines, {len(roads):,} road ways", flush=True)
    return rows, shapes, roads


def read_ml(extent: list[float]) -> tuple[list[float], list[geo.Polygon]]:
    south, west, north, east = extent
    shapes, heights = [], []
    for key in TILES:
        with gzip.open(cached_tile(key), "rb") as src:
            for line in src:
                feature = json.loads(line)
                geometry = feature["geometry"]
                if geometry["type"] != "Polygon":
                    raise ValueError(f"Unexpected geometry in {key}")
                ring = geometry["coordinates"][0]
                lon, lat = ring[0]
                if west <= lon <= east and south <= lat <= north:
                    shapes.append(geo.Polygon([project(x, y) for x, y in ring]))
                    height = feature["properties"]["height"] or 0
                    heights.append(height if 1 <= height <= 250 else 0)
    print(f"Microsoft: {len(shapes):,} candidates", flush=True)
    return heights, shapes


def simplify(shapes: list[geo.Polygon]) -> tuple[np.ndarray, np.ndarray]:
    # Simplify in local meters, then snap to centimeters before checking validity.
    polys = geo.simplify(shapes, 0.35, preserve_topology=True)
    polys = geo.set_precision(polys, 0.01, mode="pointwise")
    valid = geo.is_valid(polys) & (geo.area(polys) > 1.0)
    return polys, valid


def main() -> None:
    OUTPUT.parent.mkdir(exist_ok=True)
    extent = json.loads(REGION.read_text(encoding="utf-8"))["extent"]
    rows, outlines, roads = read_osm(extent)
    street_index = geo.STRtree(roads)
    osm, usable = simplify(outlines)
    del outlines, roads
    # Keep the entire mapped building footprint clear of at-grade centerlines.
    blocked, _ = street_index.query(osm, predicate="intersects")
    usable[blocked] = False
    rows = [row for row, keep in zip(rows, usable, strict=True) if keep]
    osm = osm[usable]
    index = geo.STRtree(osm)
    heights, candidates = read_ml(extent)
    ml, usable = simplify(candidates)
    del candidates
    heights = np.asarray(heights)[usable]
    ml = ml[usable]
    # A predicted height may fill a missing tag only when an interior point
    # falls inside the mapped building and their footprint sizes are similar.
    mi, oi = index.query(geo.point_on_surface(ml), predicate="within")
    ratio = geo.area(ml)[mi] / geo.area(osm)[oi]
    keep = (ratio > 0.5) & (ratio < 2)
    predicted = np.zeros(len(osm))
    np.maximum.at(predicted, oi[keep], heights[mi[keep]])
    for i in np.flatnonzero(predicted):
        h, kind, _, _ = rows[i]
        if not h:
            rows[i] = (predicted[i], kind, "osm", "microsoft")

    # Avoid double walls from slightly shifted imagery. Apply a wider road
    # buffer to ML-only additions, whose outlines are less precise.
    duplicate, _ = index.query(ml, predicate="dwithin", distance=1)
    additional = np.ones(len(ml), dtype=bool)
    additional[duplicate] = False
    ids = np.flatnonzero(additional)
    blocked, _ = street_index.query(ml[ids], predicate="dwithin", distance=4)
    additional[ids[blocked]] = False
    for h in heights[additional]:
        rows.append((h, "yes", "microsoft", "microsoft" if h else "unknown"))
    print(f"Projected: {len(osm):,} OSM + {additional.sum():,} disjoint ML outlines", flush=True)
    print("Heights:", dict(Counter(row[3] for row in rows)), flush=True)

    staged = OUTPUT.with_suffix(".partial")
    with staged.open("w", encoding="utf-8", newline="\n") as out:
        for shape, (h, kind, provider, source) in zip(
            np.concatenate((osm, ml[additional])), rows, strict=True
        ):
            ring = [(round(x, 2), round(z, 2)) for x, z in shape.exterior.coords[:-1]]
            row = [ring, round(float(h), 2), kind, provider, source]
            out.write(json.dumps(row, separators=(",", ":"), allow_nan=False) + "\n")
    staged.replace(OUTPUT)
    print(f"Wrote {len(rows):,} unclosed rings to {OUTPUT}")


if __name__ == "__main__":
    main()
