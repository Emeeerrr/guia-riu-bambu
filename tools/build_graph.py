"""Convierte los caminos de OpenStreetMap (osm-ways.json) en un grafo compacto para rutas a pie.
Datos (c) colaboradores de OpenStreetMap, licencia ODbL."""
import json, math, sys, os
here = os.path.dirname(os.path.abspath(__file__))
d = json.load(open(os.path.join(here, 'osm-ways.json')))
nodes = {e['id']: (e['lat'], e['lon']) for e in d['elements'] if e['type'] == 'node'}
ways = [e['nodes'] for e in d['elements'] if e['type'] == 'way']
idx, pts, adj = {}, [], {}
def nid(o):
    if o not in idx:
        idx[o] = len(pts); lat, lon = nodes[o]; pts.append([round(lat, 6), round(lon, 6)])
    return idx[o]
def dist(a, b):
    (la1, lo1), (la2, lo2) = pts[a], pts[b]
    x = math.radians(lo2 - lo1) * math.cos(math.radians((la1 + la2) / 2)); y = math.radians(la2 - la1)
    return 6371000 * math.hypot(x, y)
edges = set()
for w in ways:
    for a, b in zip(w, w[1:]):
        if a in nodes and b in nodes and a != b:
            i, j = nid(a), nid(b); edges.add((min(i, j), max(i, j)))
weights = {}
# --- Camino por la playa: línea paralela a la orilla, ~22 m tierra adentro (el mar queda al noreste)
coast = json.load(open(os.path.join(here, 'osm-coast.json')))['elements'][0]['geometry']
coast = [(p['lat'], p['lon']) for p in coast if 18.7105 < p['lat'] < 18.7295 and -68.4635 < p['lon'] < -68.4405]
M_LAT = 111320.0
def m_lon(lat): return 111320.0 * math.cos(math.radians(lat))
beach = []
for k in range(len(coast) - 1):
    (a_lat, a_lon), (b_lat, b_lon) = coast[k], coast[k + 1]
    dn, de = (b_lat - a_lat) * M_LAT, (b_lon - a_lon) * m_lon(a_lat)
    L = math.hypot(dn, de) or 1
    nn, ne = -de / L, dn / L                     # una normal
    if nn + ne > 0: nn, ne = -nn, -ne            # la que apunta tierra adentro (suroeste)
    steps = max(1, int(L // 15))
    for s in range(steps):
        t = s / steps
        lat = a_lat + (b_lat - a_lat) * t + nn * 22 / M_LAT
        lon = a_lon + (b_lon - a_lon) * t + ne * 22 / m_lon(a_lat)
        beach.append(len(pts)); pts.append([round(lat, 6), round(lon, 6)])
base_n = len(pts) - len(beach)
for a, b in zip(beach, beach[1:]): edges.add((a, b))
for bi in beach:   # conectar la playa con los caminos cercanos
    best, bd = None, 1e9
    for i in range(base_n):
        x = dist(bi, i)
        if x < bd: best, bd = i, x
    if bd < 45: edges.add((min(best, bi), max(best, bi))); weights[(min(best, bi), max(best, bi))] = bd * 1.2

# componentes conexas
parent = list(range(len(pts)))
def find(x):
    while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
    return x
for i, j in edges: parent[find(i)] = find(j)
# unir pedazos separados por menos de 60 m (los mapas a veces dejan huecos)
from collections import defaultdict
for _ in range(5):
    comps = defaultdict(list)
    for i in range(len(pts)): comps[find(i)].append(i)
    roots = sorted(comps, key=lambda r: -len(comps[r]))
    if len(roots) < 2: break
    main = set(comps[roots[0]]); added = False
    for r in roots[1:]:
        if len(comps[r]) < 10: continue
        best = min(((dist(i, j), i, j) for i in comps[r] for j in main), default=None)
        if best and best[0] < 60:
            _, i, j = best; e = (min(i, j), max(i, j)); edges.add(e); weights[e] = best[0] * 1.3
            parent[find(i)] = find(j); added = True
    if not added: break
from collections import Counter
size = Counter(find(i) for i in range(len(pts)))
keep = {i for i in range(len(pts)) if size[find(i)] >= 30}
remap = {o: n for n, o in enumerate(sorted(keep))}
out_pts = [pts[o] for o in sorted(keep)]
out_edges = [[remap[i], remap[j], round(weights.get((i, j), dist(i, j)), 1)] for i, j in sorted(edges) if i in keep and j in keep]
json.dump({'p': out_pts, 'e': out_edges}, open(os.path.join(here, '..', 'graph.json'), 'w'), separators=(',', ':'))
print('nodos', len(out_pts), 'aristas', len(out_edges), 'componentes', len({find(o) for o in keep}))
