"""The map of the local authorities -> a small GeoJSON keyed by the authority id. For display only, not a legal document.

Four public sources make one full map:
  GovMap (Survey of Israel)   the jurisdiction of every authority, and the areas that belong to no authority
  CBS statistical areas       the area of the larger cities in Judea and Samaria, where GovMap publishes no jurisdiction.
                              For the small localities the layer holds one identical marker and not an area, so it is not used for them
  CBS localities file         a point for every authority there, and for every locality of a regional council
  Natural Earth               the outline of Judea and Samaria, as a background
The borders are simplified together, as one topology, so neighbours keep one shared line.
"""
import collections
import json

import numpy as np
import pyogrio
import pyproj
import shapely
import topojson
from shapely import set_precision
from shapely.geometry import Polygon, mapping, shape
from shapely.ops import unary_union
from shapely.validation import make_valid

from authorities import Resolver, key
from common import GOLD, RAW, clean, load, save, sheet

ALIAS = {"ג'סר אל-זרקא": "ג'סר א-זרקא", "גוש חלב (ג'יש)": "ג'ש (גוש חלב)", "עוספייא": "עספיא", "באקה אל גרבייה (באקה אל ררבי": "באקה אל-גרביה", "רג'ר": "ע'ג'ר", "שבלי - אום אל רנם": "שבלי - אום אל-גנם"}      # spelling of the map -> official list
JS = "אזור יהודה והשומרון"
# where the name of a district is written: the narrow ones along the coast get their label in the sea
LABEL = {"חיפה": (34.6, 32.68), "המרכז": (34.5, 32.36), "תל אביב": (34.42, 32.08), "ירושלים": (35.02, 31.74), JS: (35.3, 32.2), "הצפון": (35.4, 32.85), "הדרום": (34.85, 30.75)}
ITM = pyproj.Transformer.from_crs(2039, 4326, always_xy=True)
wgs = lambda g: shapely.transform(g, lambda c: np.column_stack(ITM.transform(c[:, 0], c[:, 1])))


def solid(g):
    """only the areas of a geometry, without the stray lines and points that cutting leaves"""
    g = make_valid(g)
    return unary_union([p for p in (g.geoms if hasattr(g, "geoms") else [g]) if p.geom_type in ("Polygon", "MultiPolygon")])


def flat(rings):
    """rings come flat: a ring inside another one is a hole"""
    ps = sorted((make_valid(Polygon(r)) for r in rings if len(r) >= 4), key=lambda p: -p.area)
    g = ps[0]
    for p in ps[1:]: g = g.difference(p) if g.contains(p.representative_point()) else g.union(p)
    return g


def out(features, tolerance):
    """[(name, short, geometry)] -> features with shared, simplified borders"""
    fs = [dict(type="Feature", properties=dict(name=n, short=s), geometry=mapping(set_precision(solid(g), 1e-5))) for n, s, g in features]
    gj = json.loads(topojson.Topology(dict(type="FeatureCollection", features=fs), prequantize=False, toposimplify=tolerance, prevent_oversimplify=True).to_geojson())
    rnd = lambda c: [round(c[0], 4), round(c[1], 4)] if isinstance(c[0], (int, float)) else [rnd(x) for x in c]
    for f in gj["features"]:
        m = mapping(solid(shape(f["geometry"])))
        f["geometry"] = dict(type=m["type"], coordinates=rnd(m["coordinates"]))
        f.pop("id", None)
    return gj["features"]


if __name__ == "__main__":
    R = Resolver()
    rings, none, miss = collections.defaultdict(list), [], collections.Counter()
    for a in load(RAW / "govmap/authorities.json"):
        kind = "מועצה מקומית" if "תעשייתית" in a["kind"] else a["kind"]
        if kind == "ללא שיפוט": none.append(("water" if a["name"].endswith("אזור הכנרת") else "none", flat(a["rings"]))); continue
        n = ALIAS.get(a["name"], a["name"])
        i = R({"עירייה": "עיריית ", "מועצה מקומית": "מועצה מקומית ", "מועצה אזורית": "מועצה אזורית "}[kind] + n, kind)
        if not i: miss[(a["name"], a["kind"])] += 1; continue
        rings[i] += a["rings"]
    area = {i: flat(r) for i, r in rings.items()}
    inside = unary_union([g.buffer(0) for g in area.values()] + [g.buffer(0) for _, g in none])

    # Judea and Samaria: which authority every locality belongs to
    rows = [r for r in sheet(RAW / "cbs/bycode2024.xlsx", "קובץ יישובים 2024")[1:] if r[1] is not None]
    owner, member = {b["code"]: b["id"] for b in R.loc}, {}
    council = {key(b["short"]): b["id"] for b in R.loc if b["district"] == JS}
    for r in rows:
        if r[3] == 7: member[int(r[1])] = owner.get(int(r[1])) or council.get(key(clean(r[28])) if r[28] else "")
    meta, _, geom, data = pyogrio.raw.read(f"/vsizip/{RAW / 'cbs/statisticalareas_2020_demography.gdb.zip'}")
    built = collections.defaultdict(list)
    for c, g in zip(data[list(meta["fields"]).index("SEMEL_YISHUV")], geom):
        if member.get(int(c)): built[member[int(c)]].append(shapely.from_wkb(g).buffer(0))
    for i, gs in built.items():
        g = shapely.force_2d(unary_union(gs))
        if i not in area and g.area > 1e6 and R.by_id[i]["group"] != "מועצה אזורית": area[i] = wgs(g).difference(inside)
    meta, _, geom, data = pyogrio.raw.read(f"/vsizip/{RAW / 'naturalearth/ne_10m_admin_0_map_units.zip'}")
    outline = shapely.from_wkb(geom[list(data[list(meta["fields"]).index("GU_A3")]).index("WEB")])
    # the outline is coarser than the jurisdictions: close the slits between them, then keep what belongs to no jurisdiction
    closed = unary_union([outline, inside]).buffer(0.03).buffer(-0.03).difference(inside).buffer(-0.0015).buffer(0.0015)
    js = max(getattr(solid(closed), "geoms", [solid(closed)]), key=lambda p: p.area)

    feats = [(i, R.by_id[i]["short"], g) for i, g in area.items() if R.by_id[i]["district"] != JS]
    feats += [(f"_{k}-{n}", "", g) for n, (k, g) in enumerate(none)]
    shapes = out([("_js", "", js)], 0.001) + out(feats, 0.0012) + out([(i, R.by_id[i]["short"], g) for i, g in area.items() if R.by_id[i]["district"] == JS], 0.0002)

    # a point for every authority whose shape is too small to see, or has none
    xy = {int(r[1]): ITM.transform(int(str(r[20]).strip()[:6]), int(str(r[20]).strip()[6:])) for r in rows if r[20] and len(str(r[20]).strip()) == 12}
    points = {}
    for b in R.loc:
        if b["id"] in area and b["district"] != JS: continue
        c = xy.get(b["code"]) if b["group"] != "מועצה אזורית" else None
        if not c:           # a regional council: the middle of its localities, at the locality closest to it
            p = [xy[k] for k, o in member.items() if o == b["id"] and k in xy]
            if p: m = np.mean(p, axis=0); c = min(p, key=lambda q: (q[0] - m[0]) ** 2 + (q[1] - m[1]) ** 2)
        if c: points[b["id"]] = [round(float(c[0]), 4), round(float(c[1]), 4)]

    places = [[round(float(xy[int(r[1])][0]), 4), round(float(xy[int(r[1])][1]), 4), clean(r[0]), member[int(r[1])]] for r in rows
              if int(r[1]) in xy and member.get(int(r[1])) and R.by_id[member[int(r[1])]]["group"] == "מועצה אזורית" and not clean(r[0]).startswith("נפת ")]

    by = collections.defaultdict(list)
    for i, g in area.items(): by[R.by_id[i]["district"]].append(g.buffer(0.0006))
    by[JS] = [js.buffer(0.0006)]
    whole = {d: unary_union(g) for d, g in by.items()}
    for _, g in none:       # an area of no authority is drawn with the district it touches most
        d = max(whole, key=lambda k: whole[k].intersection(g.buffer(0.002)).area)
        whole[d] = whole[d].union(g.buffer(0.0006))
    taken, cut = None, []
    for d in sorted(whole, key=lambda k: k != JS, reverse=True):
        g = solid(whole[d].buffer(0.002).buffer(-0.002))
        g = solid(g.difference(taken)) if taken is not None else g
        taken = g if taken is None else taken.union(g)
        cut.append((d, d, unary_union([Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 5e-4]) for p in getattr(g, "geoms", [g]) if p.area > 2e-5])))
    districts = out(cut, 0.002)
    for f in districts: f["properties"]["cp"] = LABEL[f["properties"]["name"]]
    save(GOLD / "geo.json", dict(type="FeatureCollection", features=shapes, points=points, places=places, districts=dict(type="FeatureCollection", features=districts)))
    have = {f["properties"]["name"] for f in shapes}
    print("shapes", sum(not h.startswith("_") for h in have), "points", len(points), "localities of regional councils", len(places), "bytes", (GOLD / "geo.json").stat().st_size, "not matched", dict(miss))
    print("no place on the map:", [b["name"] for b in R.loc if b["id"] not in have and b["id"] not in points], "| points only:", [b["short"] for b in R.loc if b["id"] not in have and b["id"] in points])
