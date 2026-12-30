// kotak: kawasan penuh; induk: jalan utama sahaja supaya kawasan berjauhan bersambung
export const KAWASAN = {
  bandaraya: { nama: 'Bandaraya Melaka', fail: 'melaka', pusat: { lat: 2.1944, lon: 102.2493 }, separuh: 2700,
    kotak: ['2.1736,102.2391,2.2086,102.2540', '2.2085,102.2435,2.2170,102.2550'] },
  'ayer-keroh': { nama: 'Ayer Keroh', fail: 'ayer-keroh', pusat: { lat: 2.2739, lon: 102.2984 }, separuh: 5000,
    kotak: ['2.2660,102.2904,2.2820,102.3064', '2.2315,102.2770,2.2400,102.2860'], induk: '2.2315,102.2770,2.2820,102.3064' }
};

export function soalan({ kotak, induk }) {
  const q = kotak.map(b => `way[highway](${b});way[building](${b});way[waterway](${b});way[natural=water](${b});relation[building](${b});`).join('');
  const utama = induk ? `way[highway~"^(trunk|primary|secondary|tertiary)$"](${induk});` : '';
  return `[out:json][timeout:90];(${q}${utama});out geom;`;
}
