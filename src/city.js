import * as THREE from 'three';
import { keMeter } from './map.js';
import { aras } from './bukit.js';

export const LEBAR = { trunk: 14, primary: 12, secondary: 10, tertiary: 8, residential: 6, service: 4, footway: 2, path: 2, pedestrian: 5, steps: 2 };

// Segi tiga rata yang sentiasa menghadap ke atas
function tri(senarai, a, b, c, y) {
  if ((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) < 0) [b, c] = [c, b];
  for (const p of [a, b, c]) senarai.push(p.x, y, p.z);
}

function jalur(senarai, titik, lebar, y) {
  const r = lebar / 2;
  for (let i = 0; i < titik.length; i++) {
    const a = titik[i], b = titik[i + 1];
    for (let k = 0; k < 8; k++) { // sambungan bulat
      const s = k * Math.PI / 4, t = s + Math.PI / 4;
      tri(senarai, a, { x: a.x + r * Math.cos(s), z: a.z + r * Math.sin(s) }, { x: a.x + r * Math.cos(t), z: a.z + r * Math.sin(t) }, y);
    }
    if (!b) continue;
    const p = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = -(b.z - a.z) / p * r, nz = (b.x - a.x) / p * r;
    const a1 = { x: a.x + nx, z: a.z + nz }, a2 = { x: a.x - nx, z: a.z - nz };
    const b1 = { x: b.x + nx, z: b.z + nz }, b2 = { x: b.x - nx, z: b.z - nz };
    tri(senarai, a1, a2, b1, y);
    tri(senarai, a2, b2, b1, y);
  }
}

function kawasan(senarai, titik, y) {
  const t = titik.slice(0, -1);
  const v = t.map(p => new THREE.Vector2(p.x, p.z));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) tri(senarai, t[a], t[b], t[c], y);
}

function label(teks) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 32;
  const g = c.getContext('2d');
  g.scale(0.5, 0.5); // jimat memori telefon
  g.font = '600 30px system-ui';
  g.textAlign = 'center';
  g.lineWidth = 6;
  g.strokeStyle = '#fff';
  g.fillStyle = '#222';
  g.strokeText(teks, 256, 42, 500);
  g.fillText(teks, 256, 42, 500);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
  s.scale.set(64, 8, 1);
  return s;
}

// pecahkan segi tiga panjang di atas bukit, kemudian naikkan ikut ketinggian
function ikutBukit(data) {
  const hasil = [];
  const belah = (a, b, c) => {
    const sisi = [[a, b, c], [b, c, a], [c, a, b]].map(s => [...s, Math.hypot(s[0][0] - s[1][0], s[0][2] - s[1][2])]).sort((p, q) => q[3] - p[3])[0];
    const [p, q, r, l] = sisi;
    if (l > 5 && [a, b, c, [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2]].some(v => aras(v[0], v[2]) > 0)) {
      const t = [(p[0] + q[0]) / 2, p[1], (p[2] + q[2]) / 2];
      belah(p, t, r); belah(t, q, r);
    } else for (const v of [a, b, c]) hasil.push(v[0], v[1] + aras(v[0], v[2]), v[2]);
  };
  for (let i = 0; i < data.length; i += 9) belah(data.slice(i, i + 3), data.slice(i + 3, i + 6), data.slice(i + 6, i + 9));
  return hasil;
}

export function binaBandar(scene, elemen) {
  const lapisan = { air: [], bangunan: [], laluan: [], jalan: [], garisan: [] };
  const segmen = [], dilabel = new Set();
  for (const e of elemen) {
    if (!e.geometry) continue;
    const tag = e.tags || {};
    const titik = e.geometry.map(keMeter);
    const tertutup = e.nodes?.[0] === e.nodes?.[e.nodes.length - 1];
    if (tag.building && tertutup) kawasan(lapisan.bangunan, titik, -0.1);
    else if (tag.natural === 'water' && tertutup) kawasan(lapisan.air, titik, -0.15);
    else if (tag.waterway) jalur(lapisan.air, titik, tag.waterway === 'river' ? 30 : 4, -0.15);
    else if (tag.highway) {
      const lebar = LEBAR[tag.highway] || 6;
      const kecil = lebar <= 2 || tag.highway === 'pedestrian';
      jalur(kecil ? lapisan.laluan : lapisan.jalan, titik, lebar, kecil ? -0.02 : 0.02);
      if (lebar >= 8) jalur(lapisan.garisan, titik, 0.25, 0.1);
      if (tag.name) {
        for (let i = 1; i < titik.length; i++) segmen.push([titik[i - 1], titik[i], tag.name]);
        if (!dilabel.has(tag.name)) {
          dilabel.add(tag.name);
          const m = titik[Math.floor(titik.length / 2)];
          const s = label(tag.name);
          s.position.set(m.x, 8 + aras(m.x, m.z), m.z);
          scene.add(s);
        }
      }
    }
  }
  const warna = { air: 0x3d7f91, bangunan: 0xb9684a, laluan: 0xc9bda4, jalan: 0x3b3d40, garisan: 0xf1eee4 };
  for (const [nama, data] of Object.entries(lapisan)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(ikutBukit(data), 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: warna[nama], roughness: nama === 'air' ? 0.15 : 0.9 }));
    mesh.receiveShadow = true;
    mesh.name = nama;
    scene.add(mesh);
  }
  return segmen;
}
