// Dijalankan oleh Vercel semasa build: simpan peta bersama game
import { mkdirSync, writeFileSync } from 'node:fs';
const q = '[out:json][timeout:60];(way[highway](B);way[building](B);way[waterway](B);way[natural=water](B););out geom;'.replaceAll('B', '2.1900,102.2440,2.1990,102.2540');
for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
  try {
    const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'User-Agent': 'explore-melaka' }, signal: AbortSignal.timeout(90000) });
    const { elements } = await res.json();
    if (!elements?.length) continue;
    mkdirSync('public/data', { recursive: true });
    writeFileSync('public/data/melaka.json', JSON.stringify(elements));
    console.log('Peta disimpan:', elements.length);
    break;
  } catch (e) { console.warn('Gagal ambil peta:', url, e.message); }
}
