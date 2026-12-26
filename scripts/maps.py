"""Draws the maps on the Photos page and saves them to src/maps/.

Only needed for a new place or a new look; the site itself never runs this.

    pip install shapely
    python scripts/maps.py              # every place
    python scripts/maps.py iceland      # just one

To add a place, give it an entry in PLACES named like its folder in
src/assets/photos/, lowercase with dashes ("Costa Rica" is costa-rica).

Data: Natural Earth (public domain), and Portland's neighborhoods from
github.com/codeforgermany/click_that_hood.
"""

import json
import math
import sys
import tempfile
import urllib.request
from pathlib import Path

import shapely
from shapely.geometry import Point, Polygon, box, shape
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.validation import make_valid

OUT = Path(__file__).parent.parent / 'src' / 'maps'
CACHE = Path(tempfile.gettempdir()) / 'natural-earth'
NATURAL_EARTH = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_{}.geojson'
PORTLAND = 'https://raw.githubusercontent.com/codeforgermany/click_that_hood/main/public/data/portland.geojson'


def load(name, url=None):
    file = CACHE / f'{name}.json'
    if not file.exists():
        CACHE.mkdir(exist_ok=True)
        print('downloading', name)
        urllib.request.urlretrieve(url or NATURAL_EARTH.format(name), file)
    return [f for f in json.loads(file.read_text())['features'] if f['geometry']]


def prop(feature, key):
    return {k.lower(): v for k, v in feature['properties'].items()}.get(key)


def geometry(feature):
    return make_valid(shape(feature['geometry']))


def country(name, *bounds):
    land = next(geometry(f) for f in load('admin_0_countries') if prop(f, 'admin') == name)
    return land.intersection(box(*bounds)) if bounds else land


def state(name):
    found = [geometry(f) for f in load('admin_1_states_provinces') if prop(f, 'name') == name]
    return max(found, key=lambda g: g.area)


def neighborhoods():
    return [(prop(f, 'name'), geometry(f)) for f in load('portland', PORTLAND)]


def portland():
    hoods = [g for _, g in neighborhoods()]
    return {
        'land': unary_union([g.buffer(0.0004) for g in hoods]).buffer(-0.0004),
        'borders': hoods,
        'city': True,
    }


# land:    what the simple map shows
# borders: lines to draw inside it
# focus:   west, south, east, north. Where the detailed map opens, if not on all of it
# wide:    draw rivers, roads and towns beyond the land's own edge too
PLACES = {
    'canadian-rockies': lambda: {
        'land': state('Alberta'),
        'focus': (-118.7, 50.5, -114.0, 53.2),
        'wide': (-122, 48.5, -110, 56),
    },
    'hawaii': lambda: {'land': state('Hawaii').intersection(box(-161, 18, -154, 23))},
    'iceland': lambda: {'land': country('Iceland')},
    'korea': lambda: {'land': country('South Korea', 125.9, 33, 129.7, 38.7)},
    'pacific-northwest': lambda: {
        'land': unary_union([state('Oregon'), state('Washington')]),
        'borders': [state('Oregon'), state('Washington')],
        'show_borders': True,
    },
    'philippines': lambda: {'land': country('Philippines', 116.5, 4.3, 127, 19)},
    'portland': portland,
}

# Two names that lost an accent in the source data.
NAMES = {'Hvannadalshnkur': 'Hvannadalshnúkur'}


def draw(place):
    land = place['land']
    west, south, east, north = land.bounds
    squeeze = math.cos(math.radians((south + north) / 2))
    scale = 1000 / max((east - west) * squeeze, north - south)
    sx, sy = scale * squeeze, scale
    detail = 0.12 / scale

    def at(lon, lat):
        return (lon - west) * sx, (north - lat) * sy

    def path(geom, tolerance, digits=1, smallest=0.0):
        out = ''
        for g in getattr(geom.simplify(tolerance), 'geoms', [geom.simplify(tolerance)]):
            if hasattr(g, 'geoms'):
                out += path(g, 0, digits, smallest)
            elif g.geom_type == 'Polygon' and g.area >= smallest:
                for ring in (g.exterior, *g.interiors):
                    points = [at(*xy[:2]) for xy in ring.coords][:-1]
                    out += 'M' + 'L'.join(f'{x:.{digits}f},{y:.{digits}f}' for x, y in points) + 'Z'
            elif g.geom_type == 'LineString':
                out += 'M' + 'L'.join(f'{x:.{digits}f},{y:.{digits}f}' for x, y in (at(*xy[:2]) for xy in g.coords))
        return out

    w, h = east - west, north - south
    frame = box(west - 1.7 * w, south - 1.7 * h, east + 1.7 * w, north + 1.7 * h)
    city = place.get('city')
    area = frame if city else box(*place['wide']) if 'wide' in place else make_valid(land.simplify(detail * 2))
    inside, near = prep(area), prep(area.buffer(0.05))

    def lines(*names, keep=lambda f: True, tolerance=detail):
        shapes = [geometry(f) for n in names for f in load(n) if keep(f)]
        return ''.join(path(g.intersection(area), tolerance) for g in shapes if inside.intersects(g))

    def points(name, rank, keep=lambda f: True):
        found = [f for f in load(name) if keep(f) and near.contains(shape(f['geometry']))]
        found.sort(key=lambda f: -(prop(f, rank) or 0))
        return [
            [NAMES.get(prop(f, 'name'), prop(f, 'name')), *(round(v, 1) for v in at(*f['geometry']['coordinates'][:2]))]
            for f in found
        ]

    if city:
        towns = [[n, *(round(v, 1) for v in at(*g.representative_point().coords[0]))] for n, g in neighborhoods()]
        around = 'M-9999,-9999H9999V9999H-9999Z'
    else:
        towns = points('populated_places_simple', 'pop_max')[:40]
        others = [geometry(f) for f in load('admin_0_countries') if box(*shape(f['geometry']).bounds).intersects(frame)]
        clipped = [make_valid(shapely.clip_by_rect(g.simplify(detail * 8), *frame.bounds)) for g in others]
        around = path(unary_union(clipped), detail * 6, 0, 30 / (sx * sy))

    # The simple map: the real coast without the smallest islands and inlets.
    parts = sorted(getattr(land, 'geoms', [land]), key=lambda g: -g.area)
    big = [Polygon(g.exterior) for g in parts if g.area > parts[0].area * 0.001 and g.geom_type == 'Polygon']
    simple = ''.join(path(g, 3.2 / scale, 0) for g in big)

    result = {
        'width': round(w * sx),
        'height': round(h * sy),
        'origin': [west, north, sx, sy],
        'simple': simple,
        'land': path(land, detail),
        'around': around,
        'borders': ''.join(path(g.boundary, detail) for g in place.get('borders', [])),
        'rivers': lines('rivers_lake_centerlines', 'rivers_north_america', 'rivers_europe'),
        'lakes': lines('lakes', 'lakes_north_america'),
        'roads': lines(
            'roads',
            keep=lambda f: prop(f, 'type') in ('Major Highway', 'Secondary Highway', 'Road', 'Beltway'),
            tolerance=detail * 2,
        ),
        'ice': '' if city else lines('glaciated_areas'),
        'towns': towns,
        'peaks': points('geography_regions_elevation_points', 'elevation', lambda f: prop(f, 'featurecla') == 'mountain')[:14],
    }
    if city:
        result['city'] = True
    if place.get('show_borders'):
        result['simpleBorders'] = ''.join(path(g.boundary, 3.2 / scale, 0) for g in place['borders'])
    if 'focus' in place:
        a, b, c, d = place['focus']
        result['focus'] = [round(v) for v in (*at(a, d), *at(c, b))]
    return result


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for slug in sys.argv[1:] or PLACES:
        file = OUT / f'{slug}.json'
        file.write_text(json.dumps(draw(PLACES[slug]()), ensure_ascii=False, separators=(',', ':')) + '\n')
        print(file.name, f'{file.stat().st_size // 1024} KB')
