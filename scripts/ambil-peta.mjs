// Dijalankan oleh Vercel semasa build: simpan peta bersama game
import { mkdirSync, writeFileSync } from 'node:fs';
import { KAWASAN, soalan } from '../src/kawasan.js';
for (const kawasan of Object.values(KAWASAN)) {
  const { fail } = kawasan, q = soalan(kawasan);
for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
  try {
    const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'User-Agent': 'explore-melaka' }, signal: AbortSignal.timeout(90000) });
    const { elements } = await res.json();
    if (!elements?.length) continue;
    for (const r of elements.filter(e => e.type === 'relation')) {
      for (const m of r.members || []) {
        const g = m.geometry;
        if (m.role !== 'outer' || !g || g[0].lat !== g[g.length - 1].lat || g[0].lon !== g[g.length - 1].lon) continue;
        elements.push({ type: 'way', tags: r.tags, geometry: g, nodes: g.map((_, i) => (i === g.length - 1 ? `r${r.id}-0` : `r${r.id}-${i}`)) });
      }
    }
    mkdirSync('public/data', { recursive: true });
    writeFileSync(`public/data/${fail}.json`, JSON.stringify(elements));
    console.log('Peta disimpan:', fail, elements.length);
    break;
  } catch (e) { console.warn('Gagal ambil peta:', url, e.message); }
}
}

// nama bangunan dan kedai untuk papan tanda (Bandar Hilir dan Jonker)
const tanya = '[out:json][timeout:60];(nwr[name](2.1880,102.2440,2.1990,102.2550);nwr["addr:housenumber"]["addr:street"~"Hang Jebat"](2.1880,102.2440,2.1990,102.2550););out tags center bb;';
for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
  try {
    const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: tanya }), headers: { 'User-Agent': 'explore-melaka' }, signal: AbortSignal.timeout(90000) });
    const { elements } = await res.json();
    if (!elements?.length) continue;
    for (const e of elements) if (e.center) Object.assign(e, e.center);
    mkdirSync('public/data', { recursive: true });
    writeFileSync('public/data/nama.json', JSON.stringify(elements));
    console.log('Nama disimpan:', elements.length);
    break;
  } catch (e) { console.warn('Gagal ambil nama:', url, e.message); }
}
