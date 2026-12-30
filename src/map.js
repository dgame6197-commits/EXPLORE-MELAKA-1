import { KAWASAN, soalan } from './kawasan.js';

const pilihan = new URLSearchParams(location.search).get('kawasan');
export const ID = KAWASAN[pilihan] ? pilihan : 'bandaraya';
export const BANDARAYA = ID === 'bandaraya';
export const { nama: NAMA, separuh: SEPARUH } = KAWASAN[ID];
const { pusat: PUSAT, fail: FAIL } = KAWASAN[ID];
const SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];
const KUNCI = `melaka-v4-${ID}`;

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
  const q = soalan(KAWASAN[ID]);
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
