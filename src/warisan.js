// Gereja St. Paul bersama bukitnya, dan Menara Taming Sari (model daripada game lama)
import * as THREE from 'three';
import { keMeter } from './map.js';
import { aras, BUKIT_PAUL } from './bukit.js';

export const halangan = []; // tapak yang tidak boleh ditembusi

function hingar(warna, ulang) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = warna; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = Math.random() < 0.5 ? '#0000002e' : '#ffffff26';
    g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(ulang, ulang);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const bahan = (color, lain) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...lain });
function letak(g, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
function kotak(g, l, t, p, mat, x = 0, y = 0, z = 0) {
  return letak(g, new THREE.BoxGeometry(l, t, p), mat, x, y + t / 2, z);
}
function dinding(o, x, z, l, p) {
  halangan.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: o.x + x + a * l / 2, z: o.z + z + b * p / 2 })));
}

export function binaWarisan(scene, elemen) {
  const paul = keMeter({ lat: 2.192646, lon: 102.249614 });
  const menara = keMeter({ lat: 2.190984, lon: 102.247258 });
  // buang bangunan biasa yang bertindih
  for (const e of elemen) {
    if (!e.tags?.building || !e.geometry) continue;
    if (e.geometry.map(keMeter).some(p => Math.hypot(p.x - paul.x, p.z - paul.z) < 22 || Math.hypot(p.x - menara.x, p.z - menara.z) < 12))
      e.diganti = e.dibuang = true;
  }

  // muka bumi bukit
  const r = BUKIT_PAUL.r;
  const tanah = new THREE.PlaneGeometry(r * 2, r * 2, 80, 80).rotateX(-Math.PI / 2);
  const p = tanah.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const h = aras(p.getX(i) + paul.x, p.getZ(i) + paul.z);
    p.setY(i, h > 0.02 ? h - 0.03 : -0.6);
  }
  tanah.computeVertexNormals();
  letak(scene, tanah, bahan(0xffffff, { map: hingar('#5d8d43', 24), roughness: 1 }), paul.x, 0, paul.z).castShadow = false;

  // Gereja St. Paul di puncak
  const g = new THREE.Group();
  g.position.set(paul.x, aras(paul.x, paul.z), paul.z);
  scene.add(g);
  const batu = bahan(0xffffff, { map: hingar('#a89a86', 3) });
  for (const [l, t, x, z] of [[30, 1.4, 0, -7], [30, 1.4, 0, 7], [1.4, 14, 15, 0], [1.4, 4.5, -15, -5], [1.4, 4.5, -15, 5]]) {
    kotak(g, l, 7, t, batu, x, 0, z);
    dinding(paul, x, z, l, t);
  }
  kotak(g, 3.5, 14, 3.5, bahan(0xf4f1ea), -24, 0, 0); // rumah api
  dinding(paul, -24, 0, 3.5, 3.5);

  // pokok di lereng
  const batang = new THREE.CylinderGeometry(0.3, 0.45, 4, 8), daun = new THREE.IcosahedronGeometry(2.6, 1);
  for (let i = 0; i < 45; i++) {
    const a = i * 2.4, d = 34 + (i * 17) % 55, x = paul.x + Math.cos(a) * d, z = paul.z + Math.sin(a) * d;
    if (i % 5 === 0) continue; // ruang untuk memandu naik
    const y = aras(x, z);
    letak(scene, batang, bahan(0x5c4632), x, y + 2, z);
    letak(scene, daun, bahan(0x3f7a35), x, y + 5.2, z);
  }

  // Menara Taming Sari
  const m = new THREE.Group();
  m.position.set(menara.x, aras(menara.x, menara.z), menara.z);
  scene.add(m);
  kotak(m, 16, 4, 16, bahan(0xd8d2c4));
  letak(m, new THREE.CylinderGeometry(1.6, 3, 106, 16), bahan(0xd9dde2, { metalness: 0.5, roughness: 0.4 }), 0, 57, 0);
  dinding(menara, 0, 0, 16, 16);
  const dek = new THREE.Group();
  m.add(dek);
  letak(dek, new THREE.CylinderGeometry(7, 5.5, 5, 24), bahan(0x2b5f86, { metalness: 0.6, roughness: 0.25 }), 0, 0, 0);
  letak(dek, new THREE.ConeGeometry(7.5, 3, 24), bahan(0xc0392b), 0, 4, 0);

  let masa = 0;
  return dt => { // kapsul naik turun sambil berpusing
    masa += dt;
    dek.position.y = 12 + (Math.sin(masa * 0.12) * 0.5 + 0.5) * 68;
    dek.rotation.y = masa * 0.25;
  };
}
