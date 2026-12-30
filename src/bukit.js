// Bukit Melaka: ketinggian tanah, tembok depan dan jalan menaik
import * as THREE from 'three';
import { keMeter } from './map.js';
import { LEBAR } from './city.js';

let data = null;

// lengkung licin dengan titik setiap lebih kurang 1 m
export function licin(titik) {
  if (titik.length < 3) return titik;
  const c = new THREE.CatmullRomCurve3(titik.map(p => new THREE.Vector3(p.x, 0, p.z)), false, 'centripetal');
  return c.getSpacedPoints(Math.ceil(c.getLength())).map(v => ({ x: v.x, z: v.z }));
}
// jalur berterusan: dua muka sisi dan permukaan atas
export function pita(t, y0, y1, lebar) {
  const pos = [], uv = [];
  let jarak = 0;
  const tepi = t.map((p, i) => {
    const a = t[Math.max(0, i - 1)], b = t[Math.min(t.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    if (i) jarak += Math.hypot(p.x - t[i - 1].x, p.z - t[i - 1].z);
    const nx = -(b.z - a.z) / d * lebar / 2, nz = (b.x - a.x) / d * lebar / 2;
    return { kiri: [p.x + nx, p.z + nz], kanan: [p.x - nx, p.z - nz], u: jarak / 3 };
  });
  const muka = (A, ya, B, yb, a, b, va, vb) => {
    for (const [q, y, e, v] of [[a[A], ya, a, va], [b[A], ya, b, va], [b[B], yb, b, vb], [a[A], ya, a, va], [b[B], yb, b, vb], [a[B], yb, a, vb]]) {
      pos.push(q[0], y, q[1]); uv.push(e.u, v);
    }
  };
  for (let i = 1; i < tepi.length; i++) {
    const a = tepi[i - 1], b = tepi[i];
    muka('kiri', y0, 'kiri', y1, a, b, 0, (y1 - y0) / 3);
    muka('kanan', y0, 'kanan', y1, a, b, 0, (y1 - y0) / 3);
    muka('kiri', y1, 'kanan', y1, a, b, 0, lebar / 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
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
const tepiJalan = p => Math.max(0, Math.min(99, ...data.jalan.map(j => jarakGaris(p, j.a, j.b) - j.r - 0.4)));
const tinggiSetempat = p => Math.min(tinggiAsal(p), tepiJalan(p) * 1.3);
const tinggiAsal = p => {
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
  const skor = t => Math.abs(jarak(t, pusat) - 120) - (t.kota ? 100 : 0);
  const F = [...nod.values()].filter(t => t.n >= 3 && jarak(t, pusat) > 35 && jarak(t, pusat) < 190).sort((a, b) => skor(a) - skor(b))[0];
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
  const jiran = new Map();
  for (const e of elemen) if (e.tags?.highway && e.geometry && !/foot|path|steps|pedestrian/.test(e.tags.highway)) for (let i = 1; i < e.nodes.length; i++) {
    const a = e.nodes[i - 1], b = e.nodes[i], pa = keMeter(e.geometry[i - 1]), pb = keMeter(e.geometry[i]);
    const h = (LEBAR[e.tags.highway] || 6) / 2;
    if (!jiran.has(a)) jiran.set(a, { ...pa, ke: [] });
    if (!jiran.has(b)) jiran.set(b, { ...pb, ke: [] });
    jiran.get(a).ke.push([b, jarak(pa, pb), h]);
    jiran.get(b).ke.push([a, jarak(pa, pb), h]);
  }
  const semua = [...jiran.keys()];
  const paling = p => semua.reduce((a, b) => jarak(jiran.get(b), p) < jarak(jiran.get(a), p) ? b : a);
  const mula = paling(Q), tamat = paling(F);
  const kos = new Map([[mula, 0]]), dari = new Map(), giliran = [mula];
  for (let i = 0; i < giliran.length && i < 20000; i++) for (const [n, d, h] of jiran.get(giliran[i]).ke) {
    const baru = kos.get(giliran[i]) + d;
    if (baru < (kos.get(n) ?? 400)) { kos.set(n, baru); dari.set(n, [giliran[i], h]); giliran.push(n); }
  }
  let ikut = [];
  for (let n = tamat; dari.has(n); n = dari.get(n)[0]) ikut.unshift({ ...jiran.get(n), h: dari.get(n)[1] });
  // anjak garisan jalan ke sebelah bukit
  const pusatBukit = { x: (S.x + T.x + Q.x + F.x) / 4, z: (S.z + T.z + Q.z + F.z) / 4 };
  const tepiBukit = ikut.map((p, i) => {
    const a = ikut[Math.max(0, i - 1)], b = ikut[Math.min(ikut.length - 1, i + 1)], d = jarak(a, b) || 1;
    let ux = -(b.z - a.z) / d, uz = (b.x - a.x) / d;
    if ((pusatBukit.x - p.x) * ux + (pusatBukit.z - p.z) * uz < 0) { ux = -ux; uz = -uz; }
    return { u: p.x + ux * (p.h + 1.2), v: p.z + uz * (p.h + 1.2) };
  });
  const depanLengkung = [setempat(S), ...(tepiBukit.length > 2 ? tepiBukit : lengkung)];
  const P = [...depanLengkung, setempat(T)];
  const tengah = { u: P.reduce((a, p) => a + p.u, 0) / P.length, v: P.reduce((a, p) => a + p.v, 0) / P.length };
  const paul = setempat(BUKIT_PAUL);
  data = { o: { x: 0, z: 0 }, sn: 0, kos: 1, depan: depanLengkung, masuk: [], rabung: [tengah, paul], P, jalan: [] };
  for (const e of elemen) {
    if (!e.tags?.highway || !e.geometry || /foot|path|steps|pedestrian/.test(e.tags.highway)) continue;
    const t = e.geometry.map(g => setempat(keMeter(g)));
    for (let i = 1; i < t.length; i++) {
      if (jarakGaris(tengah, t[i - 1], t[i]) > 160) continue;
      const a = t[i - 1], b = t[i], n = Math.ceil(Math.hypot(b.u - a.u, b.v - a.v) / 3) || 1;
      const di = k => ({ u: a.u + (b.u - a.u) * k / n, v: a.v + (b.v - a.v) * k / n });
      for (let k = 0; k < n; k++) if (!didalam(di(k + 0.5))) data.jalan.push({ a: di(k), b: di(k + 1), r: (LEBAR[e.tags.highway] || 6) / 2 });
    }
  }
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

  const rata = (titik, warna, map) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(titik, 3));
    g.computeVertexNormals();
    const uv = [];
    for (let i = 0; i < titik.length; i += 3) uv.push(titik[i] / 8, titik[i + 2] / 8);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = letak(scene, g, new THREE.MeshStandardMaterial({ color: warna, map, side: THREE.DoubleSide, roughness: 1 }), 0, 0, 0);
    m.castShadow = false;
  };
  const rumput = [], N = 1;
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
  const tekstur = (asas, lukis) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = asas; g.fillRect(0, 0, 128, 128);
    lukis?.(g);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = Math.random() < 0.5 ? '#0000002e' : '#ffffff26';
      g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  rata(rumput, 0xffffff, tekstur('#5d8d43'));

  // tar mengikut bentuk bukit
  const tar = [];
  for (const e of elemen) {
    if (!e.tags?.highway || !e.geometry || /foot|path|steps|pedestrian/.test(e.tags.highway)) continue;
    const t = e.geometry.map(keMeter), lebar = (LEBAR[e.tags.highway] || 6) / 2;
    for (let i = 1; i < t.length; i++) {
      const a = t[i - 1], b = t[i], d = jarak(a, b) || 1, bil = Math.ceil(d / 1.5);
      const ox = -(b.z - a.z) / d * lebar, oz = (b.x - a.x) / d * lebar;
      for (let k = 0; k < bil; k++) {
        const titik = (j, sisi) => {
          const x = a.x + (b.x - a.x) * j / bil + ox * sisi, z = a.z + (b.z - a.z) * j / bil + oz * sisi;
          return [x, aras(x, z) + 0.12, z];
        };
        const q = [titik(k, 1), titik(k, -1), titik(k + 1, 1), titik(k + 1, -1)];
        if (q.some(v => tinggiSetempat({ u: v[0], v: v[2] }) > 0.05)) tar.push(...q[0], ...q[1], ...q[2], ...q[2], ...q[1], ...q[3]);
      }
    }
  }
  rata(tar, 0x45474a);
  const batu = tekstur('#8d857a', g => {
    for (let y = 0; y < 6; y++) for (let x = -1; x < 4; x++) {
      g.fillStyle = ['#a39a8d', '#948a7e', '#b0a89b'][(x + y * 2 + 3) % 3];
      g.fillRect(x * 40 + (y % 2) * 20, y * 21 + 2, 37, 18);
    }
  });
  const dinding = new THREE.MeshStandardMaterial({ map: batu, roughness: 1, side: THREE.DoubleSide });
  const putihDua = new THREE.MeshStandardMaterial({ color: PUTIH, side: THREE.DoubleSide });
  const lengkok = licin(depanLengkung.slice(0, -1).map(p => dunia(p.u, p.v)));
  const garisDepan = [];
  let larian = [];
  const tutup = () => {
    if (larian.length > 1) {
      letak(scene, pita(larian, 0, 3, 0.8), dinding, 0, 0, 0);
      letak(scene, pita(larian, 3, 3.25, 1.05), putihDua, 0, 0, 0);
    }
    larian = [];
  };
  const mulaPapan = depanLengkung[1];
  let lepas = false;
  for (const q of lengkok) {
    if (tepiJalan({ u: q.x, v: q.z }) < 0.3) { tutup(); continue; }
    larian.push(q);
    lepas ||= Math.hypot(q.x - mulaPapan.u, q.z - mulaPapan.v) < 1.5;
    if (lepas) garisDepan.push(q);
  }
  tutup();
  // tulisan mengikut lengkung: setiap keping membawa sebahagian perkataan
  const tulisan = tekstur('#fffdf5', null);
  const c = tulisan.image, g2 = c.getContext('2d');
  c.width = 1536; c.height = 128;
  g2.fillStyle = '#fffdf5'; g2.fillRect(0, 0, 1536, 128);
  g2.fillStyle = '#c41f1f'; g2.font = 'bold 76px Georgia'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
  g2.fillText('✿ SELAMAT DATANG BANDARAYA MELAKA ✿', 768, 68, 1500);
  const n = Math.min(garisDepan.length - 1, 32), awal = Math.max(0, Math.floor((garisDepan.length - 1 - n) / 2));
  const bahagian = garisDepan.slice(awal, awal + n + 1);
  const luar = bahagian.map((p, i) => {
    const a = bahagian[Math.max(0, i - 1)], b = bahagian[Math.min(n, i + 1)], d = jarak(a, b) || 1;
    let ux = -(b.z - a.z) / d, uz = (b.x - a.x) / d;
    if ((p.x - tengah.u) * ux + (p.z - tengah.v) * uz < 0) { ux = -ux; uz = -uz; }
    return { x: p.x + ux * 0.5, z: p.z + uz * 0.5, ux, uz };
  });
  if (n > 1) {
    // pastikan dibaca dari kiri ke kanan apabila dilihat dari jalan
    const m = luar[n >> 1];
    if ((luar[n].x - luar[0].x) * m.uz - (luar[n].z - luar[0].z) * m.ux < 0) luar.reverse();
    const pos = [], uv = [];
    for (let i = 1; i <= n; i++) {
      const a = luar[i - 1], b = luar[i], u0 = (i - 1) / n, u1 = i / n;
      pos.push(a.x, 1.1, a.z, b.x, 1.1, b.z, b.x, 2.7, b.z, a.x, 1.1, a.z, b.x, 2.7, b.z, a.x, 2.7, a.z);
      uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    letak(scene, geo, new THREE.MeshStandardMaterial({ map: tulisan, side: THREE.DoubleSide }), 0, 0, 0);
  }
  for (const sudutP of P) for (const f of [0.3, 0.6]) {
    const x = tengah.u + (sudutP.u - tengah.u) * f, z = tengah.v + (sudutP.v - tengah.v) * f;
    if (!didalam({ u: x, v: z }) || tepiJalan({ u: x, v: z }) < 2 || data.masuk.some(m => Math.hypot(x - m.u, z - m.v) < 7)) continue;
    const g = new THREE.Group();
    g.position.set(x, aras(x, z), z);
    g.scale.setScalar(0.7);
    scene.add(g);
    pokok(g, 0, 0);
  }
}
