// Sungai rendah bertebing simen, jambatan rata, dan bangunan dianjak dari jalan
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { keMeter } from './map.js';
import { LEBAR } from './city.js';

const DALAM = 2.3;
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
  const tebing = (a, b) => {
    const l = jauh(a, b), n = Math.ceil(l / 4);
    if (!n) return;
    const nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, sudut = -Math.atan2(b.z - a.z, b.x - a.x);
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n, p = { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
      const air1 = diAir({ x: p.x + nx, z: p.z + nz }), air2 = diAir({ x: p.x - nx, z: p.z - nz });
      if (air1 === air2 || jalan.some(j => jauh(p, dekat(p, j.a, j.b)) < j.r)) continue;
      blok(p.x, -DALAM / 2, p.z, sudut, l / n + 0.3, DALAM, 0.6);
      blok(p.x, 0.08, p.z, sudut, l / n + 0.3, 0.22, 1.1);
    }
  };
  for (const l of garis) {
    const d = jauh(l.a, l.b) || 1, nx = -(l.b.z - l.a.z) / d * l.r, nz = (l.b.x - l.a.x) / d * l.r;
    for (const k of [1, -1]) tebing({ x: l.a.x + nx * k, z: l.a.z + nz * k }, { x: l.b.x + nx * k, z: l.b.z + nz * k });
  }
  for (const t of kolam) t.slice(1).forEach((b, i) => tebing(t[i], b));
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
  if (!simen.length) return;
  const m = new THREE.Mesh(mergeGeometries(simen), new THREE.MeshStandardMaterial({ color: 0xaaa59b, roughness: 0.9 }));
  m.receiveShadow = true;
  scene.add(m);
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
