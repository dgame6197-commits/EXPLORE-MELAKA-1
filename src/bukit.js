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
  const { bahan, letak, kotak, papan, pokok, MERAH, PUTIH, pusat } = alat;
  const setempat = p => ({ u: p.x, v: p.z });
  const dunia = (u, v) => ({ x: u, z: v });
  const jarak = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const nod = new Map();
  for (const e of elemen) if (e.tags?.highway && e.geometry && !/foot|path|steps|pedestrian/.test(e.tags.highway)) e.nodes.forEach((n, i) => {
    const t = nod.get(n) || { n: 0, kota: false, ...keMeter(e.geometry[i]) };
    t.n += i === 0 || i === e.nodes.length - 1 ? 1 : 2;
    t.kota ||= /jalan kota/i.test(e.tags.name || '');
    nod.set(n, t);
  });
  const skor = t => Math.abs(jarak(t, pusat) - 65) - (t.kota ? 30 : 0);
  const F = [...nod.values()].filter(t => t.n >= 3 && jarak(t, pusat) > 35 && jarak(t, pusat) < 120).sort((a, b) => skor(a) - skor(b))[0];
  if (!F) return;
  const l = jarak(F, pusat), ax = (F.x - pusat.x) / l, az = (F.z - pusat.z) / l;
  const Q = { x: pusat.x + ax * (pusat.r + 8), z: pusat.z + az * (pusat.r + 8) };
  const terdekat = p => s.t.reduce((a, b) => jarak(b, p) < jarak(a, p) ? b : a);
  const S = terdekat(Q), T = terdekat(F);
  // lengkung depan: membonjol menjauhi Stadthuys
  let nx = -az, nz = ax;
  if ((S.x - pusat.x) * nx + (S.z - pusat.z) * nz > 0) { nx = -nx; nz = -nz; }
  const K = { x: (Q.x + F.x) / 2 + nx * 14, z: (Q.z + F.z) / 2 + nz * 14 };
  const lengkung = Array.from({ length: 9 }, (_, i) => {
    const f = i / 8, g = 1 - f;
    return { u: g * g * Q.x + 2 * g * f * K.x + f * f * F.x, v: g * g * Q.z + 2 * g * f * K.z + f * f * F.z };
  });
  const depanLengkung = [setempat(S), ...lengkung];
  const P = [...depanLengkung, setempat(T)];
  const tengah = { u: P.reduce((a, p) => a + p.u, 0) / P.length, v: P.reduce((a, p) => a + p.v, 0) / P.length };
  const paul = setempat(BUKIT_PAUL);
  data = { o: { x: 0, z: 0 }, sn: 0, kos: 1, depan: depanLengkung, masuk: [], rabung: [tengah, paul], P };
  for (const e of elemen) {
    if (!e.tags?.highway || !e.geometry || /foot|path|steps|pedestrian/.test(e.tags.highway)) continue;
    const t = e.geometry.map(g => setempat(keMeter(g)));
    for (let i = 1; i < t.length; i++) for (let k = 2; k < depanLengkung.length; k++) {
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

  // tembok merah dari penjuru Stadthuys mengikut lengkung
  for (let i = 1; i < depanLengkung.length - 1; i++) {
    const p = dunia(depanLengkung[i - 1].u, depanLengkung[i - 1].v), q = dunia(depanLengkung[i].u, depanLengkung[i].v);
    const lj = jarak(p, q), bil = Math.ceil(lj / 2), arahT = -Math.atan2(q.z - p.z, q.x - p.x);
    for (let k = 0; k < bil; k++) {
      const f = (k + 0.5) / bil, x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f;
      if (data.masuk.some(m => Math.hypot(x - m.u, z - m.v) < 6)) continue;
      letak(scene, kotak(lj / bil + 0.15, 3, 0.8), MERAH, x, 1.5, z).rotation.y = arahT;
      letak(scene, kotak(lj / bil + 0.15, 0.25, 1), PUTIH, x, 3.1, z).rotation.y = arahT;
    }
  }
  // papan di tengah lengkung, menghadap ke luar
  const pa = lengkung[2], pb = lengkung[5];
  const mx = (pa.u + pb.u) / 2, mz = (pa.v + pb.v) / 2;
  let px = -(pb.v - pa.v), pz = pb.u - pa.u;
  const pl = Math.hypot(px, pz) || 1;
  px /= pl; pz /= pl;
  if ((mx - tengah.u) * px + (mz - tengah.v) * pz < 0) { px = -px; pz = -pz; }
  const papanG = new THREE.Group();
  papanG.position.set(mx, 0, mz);
  papanG.rotation.y = Math.atan2(px, pz);
  scene.add(papanG);
  const bonjol = Math.max(...lengkung.slice(2, 6).map(p => (p.u - mx) * px + (p.v - mz) * pz), 0);
  papan(papanG, '✿ SELAMAT DATANG BANDARAYA MELAKA ✿', Math.min(18, Math.hypot(pb.u - pa.u, pb.v - pa.v)), 1.7, 0, 2.4, bonjol + 0.7, '#c41f1f', '#fffdf5');
  for (const sudutP of P) for (const f of [0.3, 0.6]) {
    const x = tengah.u + (sudutP.u - tengah.u) * f, z = tengah.v + (sudutP.v - tengah.v) * f;
    if (!didalam({ u: x, v: z }) || data.masuk.some(m => Math.hypot(x - m.u, z - m.v) < 7)) continue;
    const g = new THREE.Group();
    g.position.set(x, aras(x, z), z);
    g.scale.setScalar(0.7);
    scene.add(g);
    pokok(g, 0, 0);
  }
}
