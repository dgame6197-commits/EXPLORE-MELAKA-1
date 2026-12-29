// Sungai rendah bertebing simen, jambatan rata, dan bangunan dianjak dari jalan
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { keMeter } from './map.js';
import { LEBAR } from './city.js';

const DALAM = 4;
let garis = [], kolam = [], jalan = [];

const dekat = (p, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z;
  const f = THREE.MathUtils.clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return { x: a.x + dx * f, z: a.z + dz * f };
};
const jauh = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const dalam = (p, t) => t.reduce((d, a, i) => {
  const b = t[(i + 1) % t.length];
  return (a.z > p.z) !== (b.z > p.z) && p.x < (b.x - a.x) * (p.z - a.z) / (b.z - a.z) + a.x ? !d : d;
}, false);
const diAir = p => kolam.some(t => dalam(p, t)) || garis.some(g => jauh(p, dekat(p, g.a, g.b)) < g.r);
export function diSungai(x, z) {
  const p = { x, z };
  return diAir(p) && !jalan.some(s => jauh(p, dekat(p, s.a, s.b)) < s.r);
}

// panggil sebelum bandar dibina
export function sediaPeta(elemen) {
  const petak = new Map();
  for (const e of elemen) {
    if (!e.geometry) continue;
    const tag = e.tags || {}, t = e.geometry.map(keMeter);
    if (tag.natural === 'water' && t.length > 3) kolam.push(t);
    else if (tag.waterway && !tag.tunnel) for (let i = 1; i < t.length; i++) garis.push({ a: t[i - 1], b: t[i], r: tag.waterway === 'river' ? 15 : 2 });
    else if (tag.highway) for (let i = 1; i < t.length; i++) {
      const s = { a: t[i - 1], b: t[i], r: (LEBAR[tag.highway] || 6) / 2 };
      jalan.push(s);
      const n = Math.ceil(jauh(s.a, s.b) / 10) || 1;
      for (let k = 0; k <= n; k++) {
        const kunci = `${Math.floor((s.a.x + (s.b.x - s.a.x) * k / n) / 30)},${Math.floor((s.a.z + (s.b.z - s.a.z) * k / n) / 30)}`;
        if (!petak.has(kunci)) petak.set(kunci, new Set());
        petak.get(kunci).add(s);
      }
    }
  }
  // anjak bucu bangunan yang termakan jalan ke tepi jalan
  for (const e of elemen) {
    if (!e.tags?.building || !e.geometry) continue;
    e.asal = e.geometry.map(keMeter);
    for (const g of e.geometry) {
      const p = keMeter(g), asal = { ...p };
      const x = Math.floor(p.x / 30), z = Math.floor(p.z / 30);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of petak.get(`${x + i},${z + j}`) || []) {
        const q = dekat(p, s.a, s.b), d = jauh(p, q), had = s.r + 0.6;
        if (d >= had) continue;
        const l = jauh(s.a, s.b) || 1;
        const nx = d > 0.05 ? (p.x - q.x) / d : -(s.b.z - s.a.z) / l, nz = d > 0.05 ? (p.z - q.z) / d : (s.b.x - s.a.x) / l;
        p.x = q.x + nx * had; p.z = q.z + nz * had;
      }
      g.lon += (p.x - asal.x) / (111320 * Math.cos(2.1944 * Math.PI / 180));
      g.lat -= (p.z - asal.z) / 110540;
    }
  }
}

export function binaSungai(scene, tanah) {
  // lubang pada tanah mengikut bentuk sungai
  const c = document.createElement('canvas');
  c.width = c.height = 2048;
  const g = c.getContext('2d'), s = 2048 / 2400, X = p => (p.x + 1200) * s, Y = p => (p.z + 1200) * s;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 2048, 2048);
  g.strokeStyle = g.fillStyle = '#000'; g.lineCap = 'round';
  for (const l of garis) { g.lineWidth = l.r * 2 * s; g.beginPath(); g.moveTo(X(l.a), Y(l.a)); g.lineTo(X(l.b), Y(l.b)); g.stroke(); }
  for (const t of kolam) { g.beginPath(); t.forEach(p => g.lineTo(X(p), Y(p))); g.fill(); }
  tanah.material.alphaMap = new THREE.CanvasTexture(c);
  tanah.material.alphaTest = 0.5;
  tanah.material.needsUpdate = true;
  for (const o of scene.children) if (o.name === 'air') o.position.y = 0.15 - DALAM;

  const simen = [], o = new THREE.Object3D();
  const blok = (x, y, z, sudut, l, t, p) => {
    const b = new THREE.BoxGeometry(l, t, p);
    o.position.set(x, y, z); o.rotation.y = sudut; o.updateMatrix();
    simen.push(b.applyMatrix4(o.matrix));
  };
  const topeng = g.getImageData(0, 0, 2048, 2048).data, L = 3;
  const air = (i, j) => topeng[(j * 2048 + i) * 4] < 128;
  const jiran = new Map(), titik = new Map();
  const sambung = (a, b) => {
    for (const [p, q] of [[a, b], [b, a]]) {
      const k = p.join();
      titik.set(k, p);
      if (!jiran.has(k)) jiran.set(k, []);
      jiran.get(k).push(q.join());
    }
  };
  for (let i = 0; i + L < 2048; i += L) for (let j = 0; j + L < 2048; j += L) {
    const a = air(i, j), b = air(i + L, j), c = air(i + L, j + L), d = air(i, j + L);
    const tepi = [];
    if (a !== b) tepi.push([i + L / 2, j]);
    if (b !== c) tepi.push([i + L, j + L / 2]);
    if (c !== d) tepi.push([i + L / 2, j + L]);
    if (d !== a) tepi.push([i, j + L / 2]);
    for (let k = 0; k + 1 < tepi.length; k += 2) sambung(tepi[k], tepi[k + 1]);
  }
  const siap = new Set();
  const rantai = [...jiran.keys()].sort((a, b) => jiran.get(a).length - jiran.get(b).length);
  for (const mula of rantai) {
    if (siap.has(mula)) continue;
    let t = [], k = mula;
    while (k) { siap.add(k); t.push(titik.get(k)); k = jiran.get(k).find(n => !siap.has(n)); }
    if (t.length > 2 && jiran.get(mula).includes(t[t.length - 1].join())) t.push(t[0]);
    for (let kali = 0; kali < 3; kali++) // licinkan
      t = t.flatMap((p, n) => n === 0 || n === t.length - 1 ? [p] : [[(t[n - 1][0] + 2 * p[0] + t[n + 1][0]) / 4, (t[n - 1][1] + 2 * p[1] + t[n + 1][1]) / 4]]);
    const w = t.filter((p, n) => n % 3 === 0 || n === t.length - 1).map(([x, y]) => ({ x: x / s - 1200, z: y / s - 1200 }));
    for (let n = 1; n < w.length; n++) {
      const a = w[n - 1], b = w[n], l = jauh(a, b), p = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      if (l < 0.1 || jalan.some(r => jauh(p, dekat(p, r.a, r.b)) < r.r + 0.3)) continue;
      const sudut = -Math.atan2(b.z - a.z, b.x - a.x);
      blok(p.x, -DALAM / 2, p.z, sudut, l + 0.3, DALAM, 0.8);
      blok(p.x, 0.08, p.z, sudut, l + 0.3, 0.2, 1.4);
      for (const y of [0.65, 1.05]) blok(p.x, y, p.z, sudut, l + 0.05, 0.08, 0.08);
      blok(a.x, 0.65, a.z, sudut, 0.12, 0.95, 0.12);
    }
  }
  // lantai dan susur jambatan
  for (const j of jalan) {
    const l = jauh(j.a, j.b), n = Math.ceil(l / 3);
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n, p = { x: j.a.x + (j.b.x - j.a.x) * f, z: j.a.z + (j.b.z - j.a.z) * f };
      if (!diAir(p)) continue;
      const sudut = -Math.atan2(j.b.z - j.a.z, j.b.x - j.a.x), nx = -(j.b.z - j.a.z) / l * j.r, nz = (j.b.x - j.a.x) / l * j.r;
      blok(p.x, -0.3, p.z, sudut, l / n + 0.2, 0.5, j.r * 2);
      for (const sisi of [1, -1]) blok(p.x + nx * sisi, 0.85, p.z + nz * sisi, sudut, l / n + 0.1, 0.14, 0.14), blok(p.x + nx * sisi, 0.4, p.z + nz * sisi, sudut, 0.14, 0.9, 0.14);
    }
  }
  const m = new THREE.Mesh(mergeGeometries(simen), new THREE.MeshStandardMaterial({ color: 0xaaa59b, roughness: 0.9 }));
  m.receiveShadow = true;
  scene.add(m);
  return binaBot(scene);
}

function binaBot(scene) {
  // sambungkan ruas sungai utama menjadi satu laluan
  const baki = garis.filter(l => l.r > 10);
  if (!baki.length) return;
  const laluan = [baki[0].a, baki[0].b];
  baki.shift();
  for (let cari = true; cari;) {
    cari = false;
    for (let i = baki.length - 1; i >= 0; i--) {
      const { a, b } = baki[i], awal = laluan[0], akhir = laluan[laluan.length - 1];
      if (jauh(a, akhir) < 1) laluan.push(b);
      else if (jauh(b, akhir) < 1) laluan.push(a);
      else if (jauh(b, awal) < 1) laluan.unshift(a);
      else if (jauh(a, awal) < 1) laluan.unshift(b);
      else continue;
      baki.splice(i, 1);
      cari = true;
    }
  }
  const ukur = [0];
  for (let i = 1; i < laluan.length; i++) ukur.push(ukur[i - 1] + jauh(laluan[i - 1], laluan[i]));
  const panjang = ukur[ukur.length - 1];
  const bahan = color => new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  const bot = [0, 0.7, 1.35].map((mula, n) => {
    const g = new THREE.Group();
    const letak = (geo, warna, y, z = 0) => {
      const m = new THREE.Mesh(geo, bahan(warna));
      m.position.set(0, y, z);
      g.add(m);
    };
    letak(new THREE.BoxGeometry(3, 0.8, 8), [0xc0392b, 0x1f6f8b, 0xe0a020][n], 0.3);
    letak(new THREE.ConeGeometry(2.1, 2.2, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1, 0.27, 1), 0xf4f1ea, 0.3, 5);
    for (const z of [-2.8, 0, 2.8]) letak(new THREE.BoxGeometry(2.7, 1.4, 0.12), 0xdddddd, 1.4, z);
    letak(new THREE.BoxGeometry(3.2, 0.18, 6.6), 0xf4f1ea, 2.2);
    scene.add(g);
    return { g, s: mula * panjang };
  });
  return dt => {
    for (const b of bot) {
      b.s = (b.s + dt * 4) % (panjang * 2);
      const balik = b.s > panjang, d = balik ? panjang * 2 - b.s : b.s;
      let i = 1;
      while (i < ukur.length - 1 && ukur[i] < d) i++;
      const p = laluan[i - 1], q = laluan[i], f = (d - ukur[i - 1]) / (ukur[i] - ukur[i - 1] || 1);
      const arah = Math.atan2(q.x - p.x, q.z - p.z) + (balik ? Math.PI : 0);
      // kekal di sebelah kiri supaya bot tidak bertembung
      b.g.position.set(p.x + (q.x - p.x) * f + Math.cos(arah) * 4, 0.15 - DALAM, p.z + (q.z - p.z) * f - Math.sin(arah) * 4);
      b.g.rotation.y = arah;
    }
  };
}

// gabungkan objek statik yang sama bahan supaya telefon tidak lag
export function gabung(scene, mula) {
  const baharu = scene.children.slice(mula), kumpulan = new Map(), buang = [];
  scene.updateMatrixWorld(true);
  for (const akar of baharu) akar.traverse(m => {
    if (!m.isMesh || m.isInstancedMesh || Array.isArray(m.material) || !m.geometry.attributes.uv || !m.geometry.attributes.normal || m.geometry.attributes.color) return;
    const kunci = m.material.uuid + m.castShadow;
    if (!kumpulan.has(kunci)) kumpulan.set(kunci, { bahan: m.material, bayang: m.castShadow, senarai: [] });
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const nama of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(nama)) geo.deleteAttribute(nama);
    geo.clearGroups();
    kumpulan.get(kunci).senarai.push(geo.applyMatrix4(m.matrixWorld));
    buang.push(m);
  });
  buang.forEach(m => m.removeFromParent());
  for (const k of kumpulan.values()) {
    const m = new THREE.Mesh(mergeGeometries(k.senarai), k.bahan);
    m.castShadow = k.bayang;
    m.receiveShadow = true;
    scene.add(m);
  }
}
