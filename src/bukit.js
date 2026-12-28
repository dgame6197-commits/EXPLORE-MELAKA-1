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
// tembok di depan dan kiri; dua sisi kanan landai supaya jalan boleh naik
const tinggiSetempat = p => {
  if (!didalam(p)) return 0;
  const [A, B, C, D] = data.P;
  const landai = Math.min(jarakGaris(p, B, C), jarakGaris(p, C, D));
  return Math.min(7, 3 + Math.min(jarakGaris(p, A, B), jarakGaris(p, D, A)) * 0.3, landai * 0.3);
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
  data = { o: { x: o.x, z: o.z }, sn, kos, P: [{ u: u0, v: vD }, { u: uH, v: vD }, { u: u0 + 20, v: vD - 36 }, { u: u0, v: vD - 32 }] };

  for (const e of elemen) if (e.tags?.building && e.geometry && e.geometry.some(g => didalam(setempat(keMeter(g))))) e.diganti = e.dibuang = true;

  const rata = (titik, warna) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(titik, 3));
    g.computeVertexNormals();
    const m = letak(scene, g, new THREE.MeshStandardMaterial({ color: warna, side: THREE.DoubleSide, roughness: 0.95 }), 0, 0, 0);
    m.castShadow = false;
  };
  const rumput = [], N = 1.5;
  const sudutPetak = (u, v) => {
    const p = { u, v: Math.min(v, vD - 0.01) }, w = dunia(p.u, p.v);
    return [w.x, Math.max(0.005, tinggiSetempat({ u: Math.max(p.u, u0 + 0.01), v: p.v })), w.z];
  };
  for (let u = u0; u < uH; u += N) for (let v = vD - 37; v < vD; v += N) {
    if (!didalam({ u: u + N / 2, v: v + N / 2 })) continue;
    const a = sudutPetak(u, v), b = sudutPetak(u + N, v), c = sudutPetak(u, v + N), d = sudutPetak(u + N, v + N);
    rumput.push(...a, ...c, ...b, ...b, ...c, ...d);
  }
  rata(rumput, 0x6fae3c);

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
        if (q.some(p => didalam(setempat({ x: p[0], z: p[2] })))) tar.push(...q[0], ...q[1], ...q[2], ...q[2], ...q[1], ...q[3]);
      }
    }
  }
  rata(tar, 0x45474a);

  // tembok merah selari dengan Stadthuys, dan di sisi kiri
  for (const [a, b] of [[data.P[0], data.P[1]], [data.P[3], data.P[0]]]) {
    const p = dunia(a.u, a.v), q = dunia(b.u, b.v), l = Math.hypot(q.x - p.x, q.z - p.z);
    const hujungLandai = b === data.P[1] ? 10 : 0; // tembok menurun sebelum simpang
    const panjang = l - hujungLandai, x = p.x + (q.x - p.x) * panjang / 2 / l, z = p.z + (q.z - p.z) * panjang / 2 / l;
    const r = -Math.atan2(q.z - p.z, q.x - p.x);
    letak(scene, kotak(panjang, 3, 0.8), MERAH, x, 1.5, z).rotation.y = r;
    letak(scene, kotak(panjang, 0.25, 1), PUTIH, x, 3.1, z).rotation.y = r;
  }
  for (const [du, dv] of [[6, -8], [14, -7], [24, -9], [9, -18], [18, -22], [6, -28]]) {
    const p = dunia(u0 + du, vD + dv), g = new THREE.Group();
    g.position.set(p.x, aras(p.x, p.z), p.z);
    scene.add(g);
    pokok(g, 0, 0);
  }
  const t = dunia(u0 + 18, vD - 17), tanda = new THREE.Group();
  tanda.position.set(t.x, aras(t.x, t.z), t.z);
  tanda.rotation.y = sudut;
  scene.add(tanda);
  papan(tanda, 'BUKIT MELAKA', 14, 2, 0, 1.6, 3, '#ffffff');
  letak(tanda, kotak(14, 3.5, 6), PUTIH, 0, 1.8, -10);
  for (let i = -2; i <= 2; i++) letak(tanda, new THREE.ConeGeometry(2, 1.6, 4).rotateY(Math.PI / 4), 0x8d9096, i * 2.8, 4.3, -10);

  const w = dunia(u0 + 16, vD);
  return { x: w.x, z: w.z, sudut };
}
