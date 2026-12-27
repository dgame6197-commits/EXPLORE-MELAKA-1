// Kawasan: sekitar Stadthuys, Bandar Hilir (selatan, barat, utara, timur)
const BBOX = '2.1900,102.2440,2.1990,102.2540';
const PUSAT = { lat: 2.1944, lon: 102.2493 };
const SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];
const KUNCI = 'melaka-v1';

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
    const res = await fetch('/data/melaka.json');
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
