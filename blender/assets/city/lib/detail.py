"""Bake near-field dressing in 200 m cells. The base shell never streams out."""
from assets.city.lib.common import Batch, read_map
from assets.city.lib.facades import facades
from assets.city.lib.places import attractions
from assets.city.lib.street import avenue, lamps, markings, public_stops


def detail(zone):
    world = read_map()
    batch = Batch(streamed=True)
    attractions(batch, world, zone)
    lamps(batch, world, zone)
    public_stops(batch, world, zone)
    routes = markings(batch, world, zone, batch.triangles+67000)
    facades(batch, world, zone, 303000)
    avenue(batch, routes, 391000)
    batch.finish()
