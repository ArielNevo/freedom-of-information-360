"""Municipal boundaries (Survey of Israel, through GovMap) -> a small GeoJSON keyed by the authority id.

The borders are simplified together, as one topology, so neighbours keep one shared line. For display only.
"""
import collections

import pyproj
import topojson
from shapely import set_precision
from shapely.geometry import Polygon, mapping, shape
from shapely.ops import unary_union
from shapely.validation import make_valid

from authorities import Resolver
from common import GOLD, RAW, load, save, sheet

ALIAS = {"ג'סר אל-זרקא": "ג'סר א-זרקא", "גוש חלב (ג'יש)": "ג'ש (גוש חלב)", "עוספייא": "עספיא", "באקה אל גרבייה (באקה אל ררבי": "באקה אל-גרביה", "רג'ר": "ע'ג'ר", "שבלי - אום אל רנם": "שבלי - אום אל-גנם"}      # spelling of the map -> official list

if __name__ == "__main__":
    R = Resolver()
    parts, miss = collections.defaultdict(list), collections.Counter()
    for a in load(RAW / "govmap/authorities.json"):
        kind = "מועצה מקומית" if "תעשייתית" in a["kind"] else a["kind"]
        if kind == "ללא שיפוט": continue
        n = ALIAS.get(a["name"], a["name"])
        prefix = {"עירייה": "עיריית ", "מועצה מקומית": "מועצה מקומית ", "מועצה אזורית": "מועצה אזורית "}[kind]
        i = R(prefix + n, kind)
        if not i: miss[(a["name"], a["kind"])] += 1; continue
        outer, holes = a["rings"][0], a["rings"][1:]
        for ring in a["rings"]:
            if len(ring) >= 4: parts[i].append(make_valid(Polygon(ring)))
    feats = []
    for i, ps in parts.items():
        # rings come flat: a ring inside another one is a hole, so symmetric difference gives the right shape
        ps.sort(key=lambda p: -p.area)
        g = ps[0]
        for p in ps[1:]: g = g.difference(p) if g.contains(p.representative_point()) else g.union(p)
        feats.append(dict(type="Feature", id=i, properties=dict(id=i, name=R.by_id[i]["short"]), geometry=mapping(set_precision(g, 1e-5))))
    topo = topojson.Topology(dict(type="FeatureCollection", features=feats), prequantize=False, toposimplify=0.0012, prevent_oversimplify=True)
    gj = __import__("json").loads(topo.to_geojson())
    for f in gj["features"]:
        g = make_valid(shape(f["geometry"]))
        polys = [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if p.geom_type in ("Polygon", "MultiPolygon")]
        m = mapping(unary_union(polys))
        rnd = lambda c: [round(c[0], 4), round(c[1], 4)] if isinstance(c[0], (int, float)) else [rnd(x) for x in c]
        f["geometry"] = dict(type=m["type"], coordinates=rnd(m["coordinates"]))
        f["properties"] = dict(name=f["properties"]["id"], short=f["properties"]["name"])
        f.pop("id", None)
    have = {f["properties"]["name"] for f in gj["features"]}
    # no boundary in the source (mostly localities beyond the Green Line): a point from the CBS localities file, when there is one
    itm, points = pyproj.Transformer.from_crs(2039, 4326, always_xy=True), {}
    xy = {int(r[1]): str(r[20]).strip() for r in sheet(RAW / "cbs/bycode2024.xlsx", "קובץ יישובים 2024")[1:] if r[1] is not None and r[20]}
    for b in R.loc:
        c = xy.get(b["code"])
        if b["id"] not in have and c and len(c) == 12 and b["group"] != "מועצה אזורית":
            lon, lat = itm.transform(int(c[:6]), int(c[6:]))
            points[b["id"]] = [round(lon, 4), round(lat, 4)]
    save(GOLD / "geo.json", dict(type="FeatureCollection", features=gj["features"], points=points))
    print("points", points)
    print("shapes", len(have), "bytes", (GOLD / "geo.json").stat().st_size, "not matched", dict(miss))
    print("authorities without a shape", [b["name"] for b in R.loc if b["id"] not in have and b["id"] not in points])
