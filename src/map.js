// Kawasan dipilih melalui pautan, contohnya ?kawasan=ayer-keroh (selatan, barat, utara, timur)
const KAWASAN = {
  bandaraya: { nama: 'Bandaraya Melaka', bbox: '2.1850,102.2440,2.2025,102.2540', pusat: { lat: 2.1944, lon: 102.2493 }, fail: 'melaka' },
  'hilir-selatan': { nama: 'Bandar Hilir Selatan', bbox: '2.1736,102.2391,2.1850,102.2528', pusat: { lat: 2.1793, lon: 102.2460 }, fail: 'hilir-selatan' },
  'hilir-barat': { nama: 'Bandar Hilir Barat', bbox: '2.1850,102.2391,2.2025,102.2440', pusat: { lat: 2.1937, lon: 102.2416 }, fail: 'hilir-barat' },
  'hilir-utara': { nama: 'Bandar Hilir Utara', bbox: '2.2025,102.2391,2.2086,102.2528', pusat: { lat: 2.2055, lon: 102.2460 }, fail: 'hilir-utara' },
  peringgit: { nama: 'Peringgit', bbox: '2.2085,102.2435,2.2170,102.2550', pusat: { lat: 2.2128, lon: 102.2492 }, fail: 'peringgit' },
  mitc: { nama: 'MITC Ayer Keroh', bbox: '2.2315,102.2770,2.2400,102.2860', pusat: { lat: 2.2357, lon: 102.2817 }, fail: 'mitc' },
  'ayer-keroh': { nama: 'Ayer Keroh', bbox: '2.2660,102.2904,2.2820,102.3064', pusat: { lat: 2.2739, lon: 102.2984 }, fail: 'ayer-keroh' }
};
const pilihan = new URLSearchParams(location.search).get('kawasan');
export const ID = KAWASAN[pilihan] ? pilihan : 'bandaraya';
export const BANDARAYA = ID === 'bandaraya';
export const NAMA = KAWASAN[ID].nama;
const { bbox: BBOX, pusat: PUSAT, fail: FAIL } = KAWASAN[ID];
const SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];
const KUNCI = BANDARAYA ? 'melaka-v3' : `melaka-v1-${ID}`;

// Tukar latitud/longitud kepada meter dalam dunia 3D
export function keMeter({ lat, lon }) {
  return {
    x: (lon - PUSAT.lon) * 111320 * Math.cos(PUSAT.lat * Math.PI / 180),
    z: -(lat - PUSAT.lat) * 110540
  };
}

export async function muatPeta() {
  try {
    const simpan = localStorage.getItem(KUNCI);
    if (simpan) return JSON.parse(simpan);
  } catch {}
  try { // peta yang dihantar bersama game
    const res = await fetch(`/data/${FAIL}.json`);
    if (res.ok) return await res.json();
  } catch {}
  const q = `[out:json][timeout:25];(way[highway](${BBOX});way[building](${BBOX});way[waterway](${BBOX});way[natural=water](${BBOX}););out geom;`;
  for (const url of SERVERS) {
    try {
      const henti = new AbortController();
      setTimeout(() => henti.abort(), 30000);
      const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }), signal: henti.signal });
      if (!res.ok) continue;
      const { elements } = await res.json();
      if (!elements?.length) continue;
      try { localStorage.setItem(KUNCI, JSON.stringify(elements)); } catch {}
      return elements;
    } catch {}
  }
  throw new Error('Pelayan peta tidak menjawab');
}
