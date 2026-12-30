// Dijalankan oleh Vercel semasa build: simpan peta bersama game
import { mkdirSync, writeFileSync } from 'node:fs';
const KAWASAN = { melaka: '2.1850,102.2440,2.2025,102.2540', 'hilir-selatan': '2.1736,102.2391,2.1850,102.2528', 'hilir-barat': '2.1850,102.2391,2.2025,102.2440', 'hilir-utara': '2.2025,102.2391,2.2086,102.2528', peringgit: '2.2085,102.2435,2.2170,102.2550', mitc: '2.2315,102.2770,2.2400,102.2860', 'ayer-keroh': '2.2660,102.2904,2.2820,102.3064' };
for (const [fail, bbox] of Object.entries(KAWASAN)) {
const q = '[out:json][timeout:60];(way[highway](B);way[building](B);way[waterway](B);way[natural=water](B);relation[building](B););out geom;'.replaceAll('B', bbox);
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
