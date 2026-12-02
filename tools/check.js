// Verifica que cada lugar se pueda alcanzar a pie desde el Riu Bambu.
global.window = {}; require('../places.js'); const g = require('../graph.json');
const R = 6371000, rad = Math.PI / 180;
const d = (a, b) => R * Math.hypot((b[1] - a[1]) * rad * Math.cos((a[0] + b[0]) / 2 * rad), (b[0] - a[0]) * rad);
const adj = g.p.map(() => []); g.e.forEach(([i, j, w]) => { adj[i].push([j, w]); adj[j].push([i, w]); });
const near = p => { let b = -1, bd = 1e9; g.p.forEach((q, i) => { const x = d(p, q); if (x < bd) { bd = x; b = i; } }); return [b, bd]; };
const from = [18.72268, -68.45727]; const [s] = near(from);
const dist = new Array(g.p.length).fill(Infinity); dist[s] = 0; const Q = [[0, s]];
while (Q.length) { Q.sort((a, b) => a[0] - b[0]); const [du, u] = Q.shift(); if (du > dist[u]) continue; for (const [v, w] of adj[u]) if (du + w < dist[v]) { dist[v] = du + w; Q.push([dist[v], v]); } }
let bad = 0;
for (const p of window.PLACES) { const [n, bd] = near([p.lat, p.lon]); const ok = isFinite(dist[n]); if (!ok) bad++;
  console.log(p.id.padEnd(16), 'snap', bd.toFixed(0).padStart(3), 'm | recto', d(from, [p.lat, p.lon]).toFixed(0).padStart(5), '| ruta', ok ? dist[n].toFixed(0) : 'INALCANZABLE'); }
process.exit(bad ? 1 : 0);
