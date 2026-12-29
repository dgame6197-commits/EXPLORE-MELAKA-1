// Dijalankan oleh Vercel semasa build: simpan peta bersama game
import { mkdirSync, writeFileSync } from 'node:fs';
const KAWASAN = { melaka: '2.1850,102.2440,2.2025,102.2540', peringgit: '2.2085,102.2435,2.2170,102.2550', mitc: '2.2315,102.2770,2.2400,102.2860', 'ayer-keroh': '2.2660,102.2904,2.2820,102.3064' };
for (const [fail, bbox] of Object.entries(KAWASAN)) {
const q = '[out:json][timeout:60];(way[highway](B);way[building](B);way[waterway](B);way[natural=water](B););out geom;'.replaceAll('B', bbox);
for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
  try {
    const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'User-Agent': 'explore-melaka' }, signal: AbortSignal.timeout(90000) });
    const { elements } = await res.json();
    if (!elements?.length) continue;
    mkdirSync('public/data', { recursive: true });
    writeFileSync(`public/data/${fail}.json`, JSON.stringify(elements));
    console.log('Peta disimpan:', fail, elements.length);
    break;
  } catch (e) { console.warn('Gagal ambil peta:', url, e.message); }
}
}
