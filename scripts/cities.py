"""Builds web/data/cities.json from the GeoNames dump (CC BY 4.0, https://www.geonames.org).

usage: python scripts/cities.py cities15000.zip admin1CodesASCII.txt web/data/cities.json
Each row: [name, region, country code, zone index, plain name if it differs]. Biggest cities first.
"""
import json, sys, unicodedata, zipfile

src, admin, out = sys.argv[1:4]
rows = [l.split("\t") for l in zipfile.ZipFile(src).read("cities15000.txt").decode("utf8").splitlines()]
region = {k: v for k, v in (l.split("\t")[:2] for l in open(admin, encoding="utf8"))}
plain = lambda s: "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c))
size = lambda r: int(r[14])
keep = [r for r in rows if r[7] != "PPLX" and "DUPLICATE" not in r[1] and (size(r) >= 100_000 or (r[8] == "US" and size(r) >= 25_000) or r[7] == "PPLC" or (r[8] in ("CA", "GB", "IE", "AU", "NZ") and size(r) >= 40_000))]
keep.sort(key=lambda r: -size(r))
zones = sorted({r[17] for r in keep}); at = {z: i for i, z in enumerate(zones)}
seen, cities = set(), []
for r in keep:
    name, asc, cc = r[1].replace("’", "'"), r[2].replace("`", "'"), r[8]
    name = {"New York City": "New York"}.get(name, name)
    reg = region.get(f"{cc}.{r[10]}", "") if cc in ("US", "CA", "AU") else ""
    if (name, reg, cc) in seen: continue
    seen.add((name, reg, cc)); row = [name, reg, cc, at[r[17]]]
    if asc != name and name != "New York": row.append(asc)
    cities.append(row)
json.dump({"source": "GeoNames, CC BY 4.0", "zones": zones, "cities": cities}, open(out, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
print(len(cities), "cities,", len(zones), "zones")
