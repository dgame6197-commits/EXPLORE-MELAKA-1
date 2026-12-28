import * as THREE from 'three';
import { keMeter } from './map.js';
import { aras } from './bukit.js';

const DINDING = [0xf3ead8, 0xe8c9a0, 0xcfe0d6, 0xf0d5cc, 0xd9dde6, 0xf6f4ee];
const BUMBUNG = [0xa4492f, 0x8f3f2c, 0xb35a3a, 0x77787a];
const rawak = n => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); };

// Tekstur satu petak dinding dengan tingkap berbingkai
function teksturTingkap() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#ddd'; g.fillRect(0, 118, 128, 10);
  g.fillStyle = '#6b4a35'; g.fillRect(34, 28, 60, 76);
  g.fillStyle = '#34505e'; g.fillRect(40, 34, 48, 64);
  g.fillStyle = '#e9e2d2'; g.fillRect(62, 34, 4, 64); g.fillRect(40, 62, 48, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function mesh(pos, col, uv, map) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.85, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

function binaRumah(scene, elemen) {
  const d = { p: [], c: [], u: [] }, a = { p: [], c: [] }, kotak = [];
  const tambah = (o, v, warna) => { o.p.push(...v); o.c.push(warna.r, warna.g, warna.b); };
  elemen.forEach((e, n) => {
    const tag = e.tags || {};
    if (!tag.building || !e.geometry || e.nodes[0] !== e.nodes[e.nodes.length - 1]) return;
    const t = e.geometry.map(keMeter).slice(0, -1);
    if (t.length < 3) return;
    const xs = t.map(p => p.x), zs = t.map(p => p.z);
    kotak.push([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]);
    if (e.diganti) return; // dibina oleh dutchsquare.js; pokok tetap mengelak tapak ini
    const merah = /stadthuys|christ church/i.test(tag.name || '');
    const tingkat = parseInt(tag['building:levels']) || 2 + Math.floor(rawak(n) * 2);
    const h = tingkat * 3.2, asas = aras(xs[0], zs[0]);
    const warna = new THREE.Color(merah ? 0xa93a2c : DINDING[n % DINDING.length]);
    let u = 0;
    t.forEach((p, i) => {
      const q = t[(i + 1) % t.length];
      const w = Math.max(1, Math.round(Math.hypot(q.x - p.x, q.z - p.z) / 3));
      const v = [[p, 0, u], [q, 0, u + w], [q, h, u + w], [p, 0, u], [q, h, u + w], [p, h, u]];
      for (const [s, y, uu] of v) { tambah(d, [s.x, y + asas, s.z], warna); d.u.push(uu, y / 3.2); }
    });
    const atap = new THREE.Color(merah ? 0x8f3f2c : BUMBUNG[n % BUMBUNG.length]);
    const luas = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs));
    if (luas < 500 && t.length <= 8) { // bumbung curam untuk bangunan kecil
      const tengah = { x: xs.reduce((s, x) => s + x) / t.length, z: zs.reduce((s, z) => s + z) / t.length };
      t.forEach((p, i) => {
        const q = t[(i + 1) % t.length];
        for (const [s, y] of [[p, h], [q, h], [tengah, h + 2.5]]) tambah(a, [s.x, y + asas, s.z], atap);
      });
    } else {
      for (const f of THREE.ShapeUtils.triangulateShape(t.map(p => new THREE.Vector2(p.x, p.z)), []))
        for (const i of f) tambah(a, [t[i].x, h + asas, t[i].z], atap);
    }
  });
  scene.add(mesh(d.p, d.c, d.u, teksturTingkap()), mesh(a.p, a.c));
  return kotak;
}

function binaPokok(scene, elemen, kotak) {
  const tempat = [];
  for (const e of elemen) {
    if (!['primary', 'secondary', 'tertiary', 'residential'].includes(e.tags?.highway)) continue;
    const t = e.geometry.map(keMeter);
    for (let i = 1; i < t.length; i++) {
      const a = t[i - 1], b = t[i], p = Math.hypot(b.x - a.x, b.z - a.z);
      for (let s = 8; s < p; s += 18) {
        const x = a.x + (b.x - a.x) * s / p - (b.z - a.z) / p * 8;
        const z = a.z + (b.z - a.z) * s / p + (b.x - a.x) / p * 8;
        if (tempat.length < 900 && !kotak.some(k => x > k[0] - 2 && x < k[1] + 2 && z > k[2] - 2 && z < k[3] + 2)) tempat.push([x, z]);
      }
    }
  }
  const batang = new THREE.CylinderGeometry(0.18, 0.32, 7, 7).translate(0, 3.5, 0);
  const pelepah = [];
  for (let i = 0; i < 9; i++) { // daun kelapa melengkung
    const s = i * Math.PI * 2 / 9, c = Math.cos(s), n = Math.sin(s);
    const tengah = [c * 2, 8, n * 2], hujung = [c * 4, 5.8, n * 4];
    const kiri = [c * 2 - n * 0.7, 7.6, n * 2 + c * 0.7], kanan = [c * 2 + n * 0.7, 7.6, n * 2 - c * 0.7];
    pelepah.push(0, 7, 0, ...kiri, ...tengah, 0, 7, 0, ...tengah, ...kanan, ...tengah, ...kiri, ...hujung, ...tengah, ...hujung, ...kanan);
  }
  const daun = new THREE.BufferGeometry();
  daun.setAttribute('position', new THREE.Float32BufferAttribute(pelepah, 3));
  daun.computeVertexNormals();
  const o = new THREE.Object3D();
  for (const [geo, color] of [[batang, 0x8a7358], [daun, 0x3f7a35]]) {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }), tempat.length);
    tempat.forEach(([x, z], i) => {
      o.position.set(x, aras(x, z), z);
      o.rotation.y = rawak(i) * 6.3;
      o.scale.setScalar(0.8 + rawak(i + 5) * 0.4);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.castShadow = true;
    scene.add(m);
  }
}

export function binaBangunan(scene, elemen) {
  binaPokok(scene, elemen, binaRumah(scene, elemen));
}
