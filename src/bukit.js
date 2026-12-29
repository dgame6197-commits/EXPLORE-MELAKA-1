// Bukit Melaka: ketinggian tanah, tembok depan dan jalan menaik
import * as THREE from 'three';
import { keMeter } from './map.js';
import { LEBAR } from './city.js';

let data = null;
const jarakGaris = (p, a, b) => {
  const dx = b.u - a.u, dv = b.v - a.v;
  const f = THREE.MathUtils.clamp(((p.u - a.u) * dx + (p.v - a.v) * dv) / (dx * dx + dv * dv || 1), 0, 1);
  return Math.hypot(p.u - a.u - dx * f, p.v - a.v - dv * f);
};
const didalam = p => data.P.reduce((d, a, i) => {
  const b = data.P[(i + 1) % data.P.length];
  return (a.v > p.v) !== (b.v > p.v) && p.u < (b.u - a.u) * (p.v - a.v) / (b.v - a.v) + a.u ? !d : d;
}, false);
// data.depan titik lengkung tembok; data.masuk tempat jalan menembusi tembok
const tinggiSetempat = p => {
  const rabung = 8 * Math.max(0, 1 - jarakGaris(p, data.rabung[0], data.rabung[1]) / 26);
  if (!didalam(p)) return rabung;
  const n = data.depan.length;
  const tepiDepan = Math.min(...data.depan.slice(1).map((b, i) => jarakGaris(p, data.depan[i], b)), jarakGaris(p, data.P[data.P.length - 1], data.depan[0]));
  const landai = Math.min(...data.P.slice(n - 1, -1).map((a, i) => jarakGaris(p, a, data.P[n + i])));
  const masuk = Math.min(99, ...data.masuk.map(m => Math.hypot(p.u - m.u, p.v - m.v)));
  return Math.max(rabung, Math.min(7, 3 + tepiDepan * 0.3, landai * 0.3, Math.max(0, masuk - 4) * 0.35));
};
// Bukit St. Paul: tinggi 20 m, jejari 100 m, puncak rata (sama seperti game lama)
export const BUKIT_PAUL = { ...keMeter({ lat: 2.192646, lon: 102.249614 }), r: 100, h: 20 };
function arasPaul(x, z) {
  const d = Math.hypot(x - BUKIT_PAUL.x, z - BUKIT_PAUL.z);
  if (d >= BUKIT_PAUL.r) return 0;
  const t = Math.min(1, (BUKIT_PAUL.r - d) / (BUKIT_PAUL.r - 25));
  return BUKIT_PAUL.h * t * t * (3 - 2 * t);
}
export const aras = (x, z) => Math.max(arasMelaka(x, z), arasPaul(x, z));
function arasMelaka(x, z) {
  if (!data) return 0;
  const dx = x - data.o.x, dz = z - data.o.z;
  return tinggiSetempat({ u: dx * data.kos - dz * data.sn, v: dx * data.sn + dz * data.kos });
}

export function binaBukit(scene, elemen, s, depan, alat) {
  const { bahan, letak, kotak, papan, pokok, MERAH, PUTIH } = alat;
  const sudut = depan.rotation.y, sn = Math.sin(sudut), kos = Math.cos(sudut), o = depan.position;
  const setempat = p => ({ u: (p.x - o.x) * kos - (p.z - o.z) * sn, v: (p.x - o.x) * sn + (p.z - o.z) * kos });
  const dunia = (u, v) => ({ x: o.x + kos * u + sn * v, z: o.z - sn * u + kos * v });
  const sisi = s.t.map(setempat);
  const u0 = Math.max(...sisi.map(p => p.u));
  const vD = Math.max(...sisi.filter(p => p.u > u0 - 3).map(p => p.v));
  // hujung kanan: simpang jalan
  const bil = new Map();
  for (const e of elemen) if (e.tags?.highway && e.geometry) e.nodes.forEach((n, i) => {
    const t = bil.get(n) || { n: 0, p: setempat(keMeter(e.geometry[i])) };
    t.n += i === 0 || i === e.nodes.length - 1 ? 1 : 2;
    bil.set(n, t);
  });
  const simpang = [...bil.values()].filter(t => t.n >= 3 && t.p.u > u0 + 30 && t.p.u < u0 + 90 && Math.abs(t.p.v - vD) < 25)
    .sort((a, b) => Math.abs(a.p.u - u0 - 55) - Math.abs(b.p.u - u0 - 55))[0];
  const uH = simpang ? simpang.p.u : u0 + 55;
  // sempadan depan melengkung mengikut garisan merah, dari Stadthuys ke simpang
  const depanLengkung = Array.from({ length: 9 }, (_, i) => {
    const f = i / 8;
    return { u: u0 + (uH - u0) * f, v: vD + Math.sin(Math.PI * Math.min(1, f * 1.4)) * 7 * (1 - f * 0.5) };
  });
  const paul = setempat(BUKIT_PAUL);
  const tengah = { u: u0 + 18, v: vD - 16 };
  data = { o: { x: o.x, z: o.z }, sn, kos, depan: depanLengkung, masuk: [], rabung: [tengah, paul],
    P: [...depanLengkung, { u: u0 + 26, v: vD - 36 }, { u: u0, v: vD - 32 }] };
  // cari tempat jalan menembusi tembok supaya tanah dilandaikan di situ
  for (const e of elemen) {
    if (!e.tags?.highway || !e.geometry || /foot|path|steps|pedestrian/.test(e.tags.highway)) continue;
    const t = e.geometry.map(g => setempat(keMeter(g)));
    for (let i = 1; i < t.length; i++) for (let k = 1; k < depanLengkung.length; k++) {
      const a = t[i - 1], b = t[i], c = depanLengkung[k - 1], d = depanLengkung[k];
      const det = (b.u - a.u) * (d.v - c.v) - (b.v - a.v) * (d.u - c.u);
      if (!det) continue;
      const f = ((c.u - a.u) * (d.v - c.v) - (c.v - a.v) * (d.u - c.u)) / det, h = ((c.u - a.u) * (b.v - a.v) - (c.v - a.v) * (b.u - a.u)) / det;
      if (f >= 0 && f <= 1 && h >= 0 && h <= 1) data.masuk.push({ u: a.u + (b.u - a.u) * f, v: a.v + (b.v - a.v) * f });
    }
  }

  for (const e of elemen) if (e.tags?.building && e.geometry && e.geometry.some(g => tinggiSetempat(setempat(keMeter(g))) > 0.5)) e.diganti = e.dibuang = true;

  const rata = (titik, warna) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(titik, 3));
    g.computeVertexNormals();
    const m = letak(scene, g, new THREE.MeshStandardMaterial({ color: warna, side: THREE.DoubleSide, roughness: 0.95 }), 0, 0, 0);
    m.castShadow = false;
  };
  const rumput = [], N = 2;
  const sudutPetak = (u, v) => {
    const w = dunia(u, v);
    return [w.x, Math.max(0.005, tinggiSetempat({ u, v }) - 0.02), w.z];
  };
  const us = [...data.P.map(p => p.u), paul.u - 26, paul.u + 26], vs = [...data.P.map(p => p.v), paul.v - 26, paul.v + 26];
  for (let u = Math.min(...us); u < Math.max(...us); u += N) for (let v = Math.min(...vs); v < Math.max(...vs); v += N) {
    if (tinggiSetempat({ u: u + N / 2, v: v + N / 2 }) <= 0.02) continue;
    const a = sudutPetak(u, v), b = sudutPetak(u + N, v), c = sudutPetak(u, v + N), d = sudutPetak(u + N, v + N);
    rumput.push(...a, ...c, ...b, ...b, ...c, ...d);
  }
  rata(rumput, 0x5f9a3c);

  // jalan tar ikut bentuk bukit
  const tar = [];
  for (const e of elemen) {
    if (!e.tags?.highway || !e.geometry) continue;
    const t = e.geometry.map(keMeter), r = (LEBAR[e.tags.highway] || 6) / 2;
    for (let i = 1; i < t.length; i++) {
      const a = t[i - 1], b = t[i], d = Math.hypot(b.x - a.x, b.z - a.z) || 1, n = Math.ceil(d / 1.5);
      const nx = -(b.z - a.z) / d * r, nz = (b.x - a.x) / d * r;
      for (let k = 0; k < n; k++) {
        const titik = (j, sisiJalan) => {
          const x = a.x + (b.x - a.x) * j / n + nx * sisiJalan, z = a.z + (b.z - a.z) * j / n + nz * sisiJalan;
          return [x, aras(x, z) + 0.12, z];
        };
        const q = [titik(k, 1), titik(k, -1), titik(k + 1, 1), titik(k + 1, -1)];
        if (q.some(p => tinggiSetempat(setempat({ x: p[0], z: p[2] })) > 0.05)) tar.push(...q[0], ...q[1], ...q[2], ...q[2], ...q[1], ...q[3]);
      }
    }
  }
  rata(tar, 0x45474a);

  // tembok merah melengkung dan tembok sisi; terbuka di tempat jalan masuk
  const tepi = [data.P[data.P.length - 1], ...depanLengkung];
  for (let i = 1; i < tepi.length - 1; i++) { // ruas terakhir menurun ke simpang
    const p = dunia(tepi[i - 1].u, tepi[i - 1].v), q = dunia(tepi[i].u, tepi[i].v);
    const l = Math.hypot(q.x - p.x, q.z - p.z), bil = Math.ceil(l / 2), arahT = -Math.atan2(q.z - p.z, q.x - p.x);
    for (let k = 0; k < bil; k++) {
      const f = (k + 0.5) / bil, x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f, c = setempat({ x, z });
      if (data.masuk.some(m => Math.hypot(c.u - m.u, c.v - m.v) < 6)) continue;
      letak(scene, kotak(l / bil + 0.15, 3, 0.8), MERAH, x, 1.5, z).rotation.y = arahT;
      letak(scene, kotak(l / bil + 0.15, 0.25, 1), PUTIH, x, 3.1, z).rotation.y = arahT;
    }
  }
  const m1 = depanLengkung[2], m2 = depanLengkung[5];
  const pa = dunia(m1.u, m1.v), pb = dunia(m2.u, m2.v), arahP = Math.atan2(-(pb.z - pa.z), pb.x - pa.x);
  const papanG = new THREE.Group();
  papanG.position.set((pa.x + pb.x) / 2, 0, (pa.z + pb.z) / 2);
  papanG.rotation.y = arahP;
  scene.add(papanG);
  papan(papanG, '✿ SELAMAT DATANG BANDARAYA MELAKA ✿', 17, 1.6, 0, 2.5, 1.3, '#c41f1f', '#fffdf5');
  for (let i = 0; i < 9; i++) {
    const c = dunia(u0 + 5 + (i % 5) * 7, vD - 7 - Math.floor(i / 5) * 10), y = aras(c.x, c.z);
    if (!y || data.masuk.some(m => Math.hypot(u0 + 5 + (i % 5) * 7 - m.u, vD - 7 - Math.floor(i / 5) * 10 - m.v) < 8)) continue;
    const g = new THREE.Group();
    g.position.set(c.x, y, c.z);
    scene.add(g);
    pokok(g, 0, 0);
  }
  const w = dunia(u0 + 16, vD);
  return { x: w.x, z: w.z, sudut };
}
