// 12 mercu tanda tambahan (Stadthuys, Christ Church, menara jam, St. Paul dan Taming Sari sudah ada)
import * as THREE from 'three';
import { keMeter, SEPARUH } from './map.js';
import { LEBAR } from './city.js';
import { aras } from './bukit.js';
import { halangan } from './warisan.js';
import { bumbung } from './dutchsquare.js';

// [dinding, tinggi, jenis bumbung, menara]
const GAYA = {
  'MUZIUM ISTANA KESULTANAN MELAKA': ['#6b4429', 7, 'limas'],
  'DATARAN PAHLAWAN MEGAMALL': ['#e8d9bd', 14],
  'MAHKOTA PARADE': ['#f1ead9', 14],
  'AEON MALL BANDARAYA MELAKA': ['#f4f4f2', 14],
  'THE SHORE SHOPPING GALLERY': ['#d8dde2', 14, '', 2],
  'HATTEN CITY': ['#d9c7a3', 15, '', 3],
  'MITC MELAKA': ['#e6e6e0', 13],
  'HOSPITAL MELAKA': ['#f2efe6', 20],
  'UTC MELAKA': ['#f0ece0', 14],
  'DATARAN BANDARAYA MBMB': ['#efe3c8', 14, 'limas'],
  'WISMA NEGERI MELAKA': ['#f3ead4', 20, 'limas']
};

const dalamTapak = (p, t) => t.reduce((d, a, i) => {
  const b = t[(i + 1) % t.length];
  return (a.z > p.z) !== (b.z > p.z) && p.x < (b.x - a.x) * (p.z - a.z) / (b.z - a.z) + a.x ? !d : d;
}, false);

// dinding naik tepat di atas garis tapak OpenStreetMap
function ikutTapak(scene, t, [warna, tinggi, jenis, menara], asas, tajuk, ke) {
  const bentuk = new THREE.Shape(t.map(p => new THREE.Vector2(p.x, -p.z)));
  const [, , rata] = muka(8, 8, 8, warna);
  letak(scene, new THREE.ExtrudeGeometry(bentuk, { depth: tinggi, bevelEnabled: false }).rotateX(-Math.PI / 2), rata, 0, asas, 0);
  const tingkap = muka(4, 3.5, 4, warna)[4];
  const pos = [], uv = [];
  let depan = null;
  t.forEach((a, i) => {
    const b = t[(i + 1) % t.length], l = Math.hypot(b.x - a.x, b.z - a.z);
    if (l < 1) return;
    let nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
    const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    if (dalamTapak({ x: x + nx * 0.3, z: z + nz * 0.3 }, t)) { nx = -nx; nz = -nz; }
    const u = Math.max(1, Math.round(l / 4)), v = Math.max(1, Math.round(tinggi / 3.5)), o = 0.06;
    for (const [p, y, uu, vv] of [[a, 0, 0, 0], [b, 0, u, 0], [b, tinggi, u, v], [a, 0, 0, 0], [b, tinggi, u, v], [a, tinggi, 0, v]]) {
      pos.push(p.x + nx * o, asas + y, p.z + nz * o);
      uv.push(uu, vv);
    }
    const skor = l - Math.hypot(x - ke.x, z - ke.z);
    if (!depan || skor > depan.skor) depan = { skor, x, z, nx, nz, l };
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const kaca = tingkap.clone();
  kaca.side = THREE.DoubleSide;
  letak(scene, geo, kaca, 0, 0, 0);
  if (jenis === 'limas') bumbung(scene, t, asas + tinggi, (x, z) => dalamTapak({ x, z }, t));
  const cx = t.reduce((s, p) => s + p.x, 0) / t.length, cz = t.reduce((s, p) => s + p.z, 0) / t.length;
  for (let i = 0; i < (menara || 0); i++) { // menara tinggi di dalam tapak
    const p = t[Math.floor(i * t.length / menara)], g = new THREE.Group();
    g.position.set(cx + (p.x - cx) * 0.45, asas + tinggi, cz + (p.z - cz) * 0.45);
    scene.add(g);
    blok(g, 11, 44 + i * 8, 11, '#e9e2d0');
  }
  if (depan) {
    const g = new THREE.Group();
    g.position.set(depan.x, asas, depan.z);
    g.rotation.y = Math.atan2(depan.nx, depan.nz);
    scene.add(g);
    nama(g, tajuk, Math.min(depan.l * 0.9, 30), Math.min(6.5, tinggi - 1.5), 0.4);
    K(g, Math.min(depan.l * 0.4, 10), 0.4, 4, 0xeeeeee, 0, 4, 2);
  }
}

const simpan = {};
const M = w => simpan[w] ||= new THREE.MeshStandardMaterial({ color: w, roughness: 0.75 });
function letak(g, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, typeof mat === 'number' ? M(mat) : mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
const K = (g, l, t, p, w, x = 0, y = 0, z = 0) => letak(g, new THREE.BoxGeometry(l, t, p), w, x, y + t / 2, z);
function atap(g, l, t, p, w, x = 0, y = 0, z = 0) { // bumbung limas
  const m = letak(g, new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4), w, x, y + t / 2, z);
  m.scale.set(l, t, p);
}
function muka(l, t, p, dinding, kaca = '#35566b') { // blok bertingkap
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = dinding; g.fillRect(0, 0, 64, 64);
  g.fillStyle = kaca; g.fillRect(10, 14, 44, 38);
  g.fillStyle = '#ffffff70'; g.fillRect(31, 14, 2, 38);
  const sisi = lebar => {
    const x = new THREE.CanvasTexture(c);
    x.wrapS = x.wrapT = THREE.RepeatWrapping;
    x.repeat.set(Math.max(1, Math.round(lebar / 4)), Math.max(1, Math.round(t / 3.5)));
    x.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: x, roughness: 0.6 });
  };
  const a = sisi(p), b = sisi(l), rata = M(new THREE.Color(dinding).getHex());
  return [a, a, rata, rata, b, b];
}
const blok = (g, l, t, p, w, x = 0, y = 0, z = 0, kaca) => K(g, l, t, p, muka(l, t, p, w, kaca), x, y, z);
function nama(g, teks, l, y, z) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#1b2430'; x.fillRect(0, 0, 1024, 96);
  x.fillStyle = '#fff'; x.font = 'bold 58px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(teks, 512, 50, 990);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  letak(g, new THREE.PlaneGeometry(l, l * 96 / 1024), new THREE.MeshBasicMaterial({ map: t }), 0, y, z);
}
// pusat beli-belah: podium, pintu kaca dan kanopi
function beliBelah(g, l, p, dinding, aksen) {
  blok(g, l, 14, p, dinding);
  blok(g, l * 0.3, 18, 4, aksen, 0, 0, p / 2, '#7fc3dd');
  K(g, l * 0.4, 0.5, 5, 0xeeeeee, 0, 4, p / 2 + 4);
  K(g, l + 1, 1, p + 1, 0xb9b9b9, 0, 14, 0);
}

// [nama, lat, lon, lebar, dalam, corak nama OSM, pembina]
const SENARAI = [
  ['A FAMOSA', 2.19187, 102.25027, 12, 6, /famosa|santiago/i, g => {
    const batu = 0x8d7f6d;
    for (const x of [-4, 4]) K(g, 4, 7, 4, batu, x);
    letak(g, new THREE.TorusGeometry(2.3, 0.9, 8, 20, Math.PI), batu, 0, 4.5, 0);
    K(g, 12, 2.2, 3.6, batu, 0, 7);
    K(g, 6, 2.5, 2, 0x9a8b77, 0, 9.2);
    for (const x of [-5, -3, 3, 5]) K(g, 0.9, 1, 3.6, batu, x, 9.2);
    for (const x of [-9, 9]) letak(g, new THREE.CylinderGeometry(0.5, 0.6, 3, 12).rotateZ(Math.PI / 2), 0x222222, x, 1, 3);
  }],
  ['MUZIUM ISTANA KESULTANAN MELAKA', 2.19288, 102.25044, 36, 14, /istana|sultanate/i, g => {
    for (let x = -16; x <= 16; x += 4) for (const z of [-5, 5]) K(g, 0.7, 2.5, 0.7, 0x4a2e1c, x, 0, z);
    blok(g, 34, 4.5, 12, '#6b4429', 0, 2.5, 0, '#2a1a10');
    atap(g, 40, 3.5, 18, 0x3b2517, 0, 7);
    for (const [x, s] of [[0, 1], [-11, 0.7], [11, 0.7]]) {
      atap(g, 14 * s, 5 * s, 14 * s, 0x2f1d12, x, 9);
      atap(g, 8 * s, 4 * s, 8 * s, 0x3b2517, x, 9 + 3.4 * s);
    }
    for (let i = 0; i < 5; i++) K(g, 5, 0.5, 0.8, 0x6b4429, 0, i * 0.5, 9 - i * 0.7);
  }],
  ['DATARAN PAHLAWAN MEGAMALL', 2.1899, 102.2503, 60, 36, /dataran pahlawan/i, g => {
    beliBelah(g, 60, 36, '#e8d9bd', '#b5553a');
    for (const x of [-24, 24]) atap(g, 14, 6, 14, 0xa4492f, x, 15, 8);
  }],
  ['MAHKOTA PARADE', 2.19065, 102.2491, 50, 30, /mahkota parade/i, g => beliBelah(g, 50, 30, '#f1ead9', '#2f6f8f')],
  ['AEON MALL BANDARAYA MELAKA', 2.2127, 102.2458, 70, 44, /aeon/i, g => {
    beliBelah(g, 70, 44, '#f4f4f2', '#a0206a');
    nama(g, 'ÆON', 16, 12, 24.2);
  }],
  ['THE SHORE SHOPPING GALLERY', 2.2001, 102.2462, 44, 26, /the shore/i, g => {
    beliBelah(g, 44, 26, '#d8dde2', '#1f8a8a');
    for (const x of [-12, 12]) blok(g, 12, 48, 12, '#cfd8de', x, 15, -4);
  }],
  ['HATTEN CITY', 2.1856, 102.2505, 56, 34, /hatten/i, g => {
    beliBelah(g, 56, 34, '#d9c7a3', '#6a4f8f');
    for (const [x, t] of [[-18, 62], [0, 74], [18, 62]]) {
      blok(g, 13, t, 14, '#e9e2d0', x, 15, -6);
      K(g, 14, 2, 15, 0x7a5a3a, x, 15 + t, -6);
    }
  }],
  ['MITC MELAKA', 2.2359, 102.2812, 60, 34, /mitc|international trade/i, g => {
    blok(g, 60, 12, 34, '#e6e6e0');
    letak(g, new THREE.CylinderGeometry(17, 17, 40, 32, 1, false, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), 0x3f7f9f, 0, 12, 0).scale.set(1, 0.45, 1);
    for (let x = -18; x <= 18; x += 6) K(g, 0.8, 9, 0.8, 0xffffff, x, 0, 19);
    K(g, 40, 0.8, 6, 0xffffff, 0, 9, 19);
  }],
  ['HOSPITAL MELAKA', 2.2132, 102.2525, 56, 24, /hospital melaka/i, g => {
    blok(g, 56, 22, 18, '#f2efe6');
    blok(g, 14, 28, 24, '#dfe8ea');
    K(g, 2, 6, 0.4, 0xc0201f, 0, 20, 12.2); K(g, 6, 2, 0.4, 0xc0201f, 0, 22, 12.2);
    K(g, 20, 0.6, 8, 0xc0201f, 0, 4, 15);
  }],
  ['UTC MELAKA', 2.2012, 102.2462, 36, 22, /\butc\b|transformasi bandar/i, g => {
    blok(g, 36, 14, 22, '#f0ece0');
    K(g, 37, 2.4, 23, 0x1d4f9c, 0, 14);
    K(g, 37, 0.8, 23, 0xe0b020, 0, 4);
  }],
  ['DATARAN BANDARAYA MBMB', 2.235, 102.282, 50, 20, /mbmb|majlis bandaraya/i, g => {
    blok(g, 42, 14, 12, '#efe3c8', 0, 0, -12);
    atap(g, 46, 5, 16, 0xa4492f, 0, 14, -12);
    K(g, 50, 0.3, 24, 0xb8735a, 0, 0, 8);
    for (let x = -18; x <= 18; x += 6) K(g, 0.25, 12, 0.25, 0xdddddd, x, 0, 16);
  }],
  ['WISMA NEGERI MELAKA', 2.2362, 102.2818, 48, 22, /seri negeri|wisma negeri/i, g => {
    blok(g, 48, 18, 20, '#f3ead4');
    atap(g, 52, 6, 24, 0x2f6b62, 0, 18);
    blok(g, 14, 26, 14, '#f3ead4', 0, 0, 3);
    atap(g, 18, 9, 18, 0x2f6b62, 0, 26, 3);
    for (let x = -6; x <= 6; x += 3) letak(g, new THREE.CylinderGeometry(0.6, 0.6, 9, 12), 0xffffff, x, 4.5, 13);
    K(g, 16, 1.2, 6, 0xffffff, 0, 9, 12);
  }]
];

export function binaMercu(scene, elemen) {
  const jalan = [];
  for (const e of elemen) if (e.tags?.highway && e.geometry && !/foot|path|steps/.test(e.tags.highway)) {
    const t = e.geometry.map(keMeter);
    for (let i = 1; i < t.length; i++) jalan.push({ a: t[i - 1], b: t[i], r: (LEBAR[e.tags.highway] || 6) / 2 });
  }
  const tengah = e => {
    const t = e.geometry.map(keMeter);
    return { x: t.reduce((s, p) => s + p.x, 0) / t.length, z: t.reduce((s, p) => s + p.z, 0) / t.length };
  };
  for (const [tajuk, lat, lon, l, d, corak, bina] of SENARAI) {
    let p = keMeter({ lat, lon });
    if (Math.abs(p.x) > SEPARUH - 50 || Math.abs(p.z) > SEPARUH - 50) continue; // di luar kawasan ini
    const calon = elemen.filter(e => e.tags?.building && e.geometry && e.geometry.length > 3 && !e.dibuang).map(e => {
      const t = (e.asal || e.geometry.map(keMeter)).slice(0, -1);
      const luas = Math.abs(t.reduce((s, a, i) => { const b = t[(i + 1) % t.length]; return s + a.x * b.z - b.x * a.z; }, 0)) / 2;
      return { e, t, luas, ...tengah(e) };
    });
    const osm = calon.find(c => corak.test(c.e.tags.name || '')) || (GAYA[tajuk] && (calon.find(c => dalamTapak(p, c.t)) ||
      calon.filter(c => c.luas > 250 && Math.hypot(c.x - p.x, c.z - p.z) < 70).sort((a, b) => b.luas - a.luas)[0]));
    if (osm) p = { x: osm.x, z: osm.z };
    if (osm && GAYA[tajuk]) {
      osm.e.diganti = osm.e.dibuang = true;
      halangan.push(osm.t);
      let ke = p, min = 1e9;
      for (const s of jalan) { const j = Math.hypot(s.a.x - p.x, s.a.z - p.z); if (j < min) { min = j; ke = s.a; } }
      const aras0 = aras(p.x, p.z), gaya = [...GAYA[tajuk]];
      const tingkat = parseInt(osm.e.tags['building:levels']);
      if (tingkat) gaya[1] = tingkat * 3.5;
      ikutTapak(scene, osm.t, gaya, aras0, tajuk, ke);
      continue;
    }
    // hadapkan ke jalan terdekat dan undur supaya tidak menutup jalan
    let q = null, jauh = 1e9, r = 3;
    for (const s of jalan) {
      const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z;
      const f = THREE.MathUtils.clamp(((p.x - s.a.x) * dx + (p.z - s.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const c = { x: s.a.x + dx * f, z: s.a.z + dz * f }, j = Math.hypot(p.x - c.x, p.z - c.z);
      if (j < jauh) { jauh = j; q = c; r = s.r; }
    }
    let sudut = 0;
    if (q && jauh > 0.1) {
      const nx = (p.x - q.x) / jauh, nz = (p.z - q.z) / jauh, perlu = r + d / 2 + 2;
      sudut = Math.atan2(-nx, -nz);
      if (jauh < perlu) p = { x: q.x + nx * perlu, z: q.z + nz * perlu };
    }
    const cs = Math.cos(sudut), sn = Math.sin(sudut);
    const penjuru = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: p.x + cs * a * l / 2 + sn * b * d / 2, z: p.z - sn * a * l / 2 + cs * b * d / 2 }));
    // buang bangunan biasa yang bertindih
    const jejari = Math.hypot(l, d) / 2;
    for (const e of elemen) if (e.tags?.building && e.geometry) {
      const t = tengah(e);
      if (Math.hypot(t.x - p.x, t.z - p.z) < jejari) e.diganti = e.dibuang = true;
    }
    if (!tajuk.startsWith('A FAMOSA')) halangan.push(penjuru);
    const g = new THREE.Group();
    g.position.set(p.x, aras(p.x, p.z), p.z);
    g.rotation.y = sudut;
    scene.add(g);
    bina(g);
    nama(g, tajuk, Math.min(l, 30), tajuk === 'A FAMOSA' ? 12.5 : 6.5, d / 2 + 2.4);
  }
}
