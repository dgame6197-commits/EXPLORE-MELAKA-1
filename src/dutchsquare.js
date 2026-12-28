import * as THREE from 'three';
import { keMeter } from './map.js';
import { LEBAR } from './city.js';
import { binaBukit } from './bukit.js';

export const MERAH = 0xd5372a, GEREJA = 0xdc4a3c, PUTIH = 0xfbf8f0, ATAP = 0xc75a32;
const simpan = {};
export const bahan = w => simpan[w] ||= new THREE.MeshStandardMaterial({ color: w, roughness: 0.85,
  emissive: new THREE.Color(w).multiplyScalar(w === MERAH || w === GEREJA ? 0.16 : 0) });
export function letak(induk, geo, w, x, y, z) {
  const m = new THREE.Mesh(geo, typeof w === 'number' ? bahan(w) : w);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  induk.add(m);
  return m;
}
export const kotak = (l, t, p) => new THREE.BoxGeometry(l, t, p);
const silinder = (a, b, t, n = 16) => new THREE.CylinderGeometry(a, b, t, n);
function tekstur(l, t, lukis) {
  const c = document.createElement('canvas');
  c.width = l; c.height = t;
  lukis(c.getContext('2d'));
  const x = new THREE.CanvasTexture(c);
  x.colorSpace = THREE.SRGBColorSpace;
  return x;
}
export function papan(induk, teks, l, t, x, y, z, warna = '#fff', latar) {
  const map = tekstur(512, Math.round(512 * t / l), g => {
    const h = g.canvas.height, baris = teks.split('\n');
    if (latar) { g.fillStyle = latar; g.fillRect(0, 0, 512, h); }
    g.fillStyle = warna; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${h / baris.length * 0.7}px Georgia`;
    baris.forEach((b, i) => g.fillText(b, 256, h * (i + 0.5) / baris.length, 500));
  });
  return letak(induk, new THREE.PlaneGeometry(l, t), new THREE.MeshStandardMaterial({ map, transparent: true }), x, y, z);
}
// pintu atau tingkap melengkung
function lengkung(induk, l, t, warna, x, y, z) {
  letak(induk, new THREE.PlaneGeometry(l, t), warna, x, y + t / 2, z);
  letak(induk, new THREE.CircleGeometry(l / 2, 16, 0, Math.PI), warna, x, y + t, z);
}

function gereja(g, lebar) {
  const s = lebar / 14;
  letak(g, kotak(14, 10, 0.8), GEREJA, 0, 5, 0);
  letak(g, new THREE.CylinderGeometry(5, 5, 0.8, 32, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), GEREJA, 0, 10, 0);
  letak(g, kotak(2, 2.4, 0.9), GEREJA, 0, 15.6, 0);
  lengkung(g, 0.8, 0.8, 0x3a1c18, 0, 15.2, 0.47);
  letak(g, new THREE.ConeGeometry(1.5, 1, 4).rotateY(Math.PI / 4), GEREJA, 0, 17.3, 0);
  letak(g, kotak(0.35, 2.6, 0.2), PUTIH, 0, 12.6, 0.5);
  letak(g, kotak(1.7, 0.35, 0.2), PUTIH, 0, 13.1, 0.5);
  papan(g, 'CHRIST   CHURCH   MELAKA\n1753', 12, 2, 0, 8.6, 0.42);
  letak(g, kotak(13, 0.6, 3), GEREJA, 0, 6.2, 1.8);
  for (const x of [-6, -2, 2, 6]) letak(g, kotak(1.1, 6, 1.1), GEREJA, x, 3, 2.8);
  for (const x of [-4, 0, 4]) lengkung(g, 2.6, 3.2, 0x4a1f1b, x, 0, 0.42);
  for (let x = -6; x <= 6; x += 2) letak(g, silinder(0.18, 0.25, 0.9), PUTIH, x, 0.45, 5);
  g.scale.setScalar(s);
}

function menara(g, l) {
  letak(g, kotak(l, 14, l), MERAH, 0, 7, 0);
  letak(g, kotak(l + 1.6, 0.4, l + 1.6), 0x4a2a20, 0, 14.2, 0);
  letak(g, new THREE.ConeGeometry((l + 1.6) * 0.72, 2.4, 4).rotateY(Math.PI / 4), ATAP, 0, 15.6, 0);
  const jam = tekstur(128, 128, c => {
    c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
    c.strokeStyle = '#222'; c.lineWidth = 7; c.stroke();
    c.beginPath(); c.moveTo(64, 20); c.lineTo(64, 64); c.lineTo(94, 76); c.stroke();
  });
  const muka = new THREE.MeshBasicMaterial({ map: jam, transparent: true });
  for (let i = 0; i < 4; i++) {
    const sisi = new THREE.Group();
    sisi.rotation.y = i * Math.PI / 2;
    g.add(sisi);
    const z = l / 2 + 0.03;
    letak(sisi, new THREE.CircleGeometry(0.8, 24), muka, 0, 12.3, z);
    for (const x of [-l / 4, l / 4]) {
      lengkung(sisi, 1, 1.8, PUTIH, x, 6.6, z);
      lengkung(sisi, 0.7, 1.6, 0x30454f, x, 6.75, z + 0.02);
    }
    lengkung(sisi, 1.6, 2, PUTIH, 0, 0, z);
  }
}

function tingkap(g, lebar) {
  const n = Math.floor(lebar / 3);
  for (let i = 0; i < n; i++) for (const y of [2.2, 5.6]) {
    const x = (i - (n - 1) / 2) * 3;
    letak(g, kotak(1.5, 2.1, 0.15), PUTIH, x, y, 0.08);
    for (let k = -3; k <= 3; k++) letak(g, kotak(1.3, 0.05, 0.05), 0x9c968c, x, y + k * 0.27, 0.18);
  }
}

function stadthuys(g, lebar) {
  // anjung masuk
  letak(g, new THREE.ConeGeometry(3.6, 1.4, 4).rotateY(Math.PI / 4), ATAP, 0, 4.6, 2);
  for (const x of [-2.2, 2.2]) letak(g, silinder(0.25, 0.25, 3.9), MERAH, x, 1.95, 3.8);
  papan(g, 'STADTHUYS', 4.4, 0.8, 0, 3.5, 4);
  // anjung atas berwarna putih
  letak(g, kotak(8, 2.6, 2.6), PUTIH, lebar / 2 - 4.5, 6.6, 1.3);
  for (let k = -3; k <= 3; k++) letak(g, kotak(0.7, 1.4, 0.1), 0x39505a, lebar / 2 - 4.5 + k, 6.7, 2.65);
  // gerai berkanopi merah gelap
  for (let x = -lebar / 2 + 2; x < -4; x += 3.4) {
    letak(g, kotak(3, 0.15, 2), 0x6e1423, x, 2.7, 1.4).rotation.x = 0.25;
    letak(g, kotak(2.6, 0.9, 0.8), 0x6b4a35, x, 0.45, 1.6);
    for (let k = -2; k <= 2; k++) letak(g, new THREE.SphereGeometry(0.2, 8, 6), [0xe0b020, 0x2a7ab8, 0xc8386a][(k + 2) % 3], x + k * 0.5, 1.1, 1.6);
  }
}

function beca(induk, x, z, warna) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  induk.add(g);
  for (const [a, b] of [[-0.6, 0], [0.6, 0], [0, 1.3]]) letak(g, new THREE.TorusGeometry(0.42, 0.06, 8, 20).rotateY(Math.PI / 2), warna, a, 0.48, b);
  letak(g, kotak(1.1, 0.5, 0.8), warna, 0, 0.75, 0);
  letak(g, new THREE.SphereGeometry(0.8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xd8386f, 0, 1.45, -0.1).scale.y = 0.5;
  for (let i = 0; i < 10; i++) letak(g, new THREE.SphereGeometry(0.11, 8, 6), i % 2 ? 0xffd21f : 0xff5a8a, Math.cos(i * 0.63) * 0.65, 1.05, Math.sin(i * 0.63) * 0.5);
}

function pokok(induk, x, z) {
  letak(induk, silinder(0.5, 0.8, 6, 10), 0x5c4632, x, 3, z);
  for (const [a, y, b, r] of [[0, 8.5, 0, 3.4], [2.6, 7.4, 1, 2.4], [-2.4, 7.6, -1, 2.6], [0.5, 7, -2.5, 2.2], [-1, 9.8, 1.5, 2.2]])
    letak(induk, new THREE.IcosahedronGeometry(r, 2), y > 8 ? 0x3f7a35 : 0x2f6329, x + a, y, z + b);
}

function taman(scene, p, r) {
  letak(scene, silinder(r, r, 0.5, 48), 0x5f8a3c, p.x, 0.55, p.z);
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18, b = letak(scene, kotak(r * 0.172, 0.4, 0.45), i % 2 ? 0x1c1c1c : PUTIH, p.x + r * Math.cos(a), 0.75, p.z + r * Math.sin(a));
    b.rotation.y = Math.PI / 2 - a;
    for (const [f, w, s] of [[0.84, 0xc92a22, 0.42], [0.64, 0x9bb233, 0.36]])
      letak(scene, new THREE.IcosahedronGeometry(s, 1), w, p.x + r * f * Math.cos(a), 1, p.z + r * f * Math.sin(a));
  }
  for (const x of [-r * 0.3, r * 0.3]) letak(scene, new THREE.DodecahedronGeometry(0.8), 0x4d423a, p.x + x, 1.3, p.z);
  for (const [x, z] of [[0, 0.3], [-0.15, -0.3], [0.2, -0.2]]) { // patung kancil putih
    letak(scene, new THREE.CapsuleGeometry(0.22, 0.45, 4, 8).rotateZ(Math.PI / 2), PUTIH, p.x + x * r, 1.35, p.z + z * r);
    letak(scene, new THREE.SphereGeometry(0.17, 8, 8), PUTIH, p.x + x * r + 0.45, 1.65, p.z + z * r);
  }
}

// turapan blok merah mengikut bentuk jalan sebenar
function turapan(scene, elemen, pusat) {
  const map = tekstur(128, 128, g => {
    g.fillStyle = '#c9beb4'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) {
      if (x < 4 && (y === 0 || y === 7)) continue;
      g.fillStyle = (x + y) % 3 ? '#d0604c' : '#c25343';
      g.fillRect(x * 32 + (y % 2) * 16, y * 16, 30, 14);
    }
    g.fillStyle = '#c9beb4'; g.fillRect(0, 0, 8, 128);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const pos = [], uv = [], diturap = [];
  for (const e of elemen) {
    if (!e.tags?.highway || !e.geometry) continue;
    const t = e.geometry.map(keMeter), r = (LEBAR[e.tags.highway] || 6) / 2 + 0.2;
    for (let i = 1; i < t.length; i++) {
      const a = t[i - 1], b = t[i];
      if (Math.hypot((a.x + b.x) / 2 - pusat.x, (a.z + b.z) / 2 - pusat.z) > 55) continue;
      const d = Math.hypot(b.x - a.x, b.z - a.z) || 1, x = -(b.z - a.z) / d * r, z = (b.x - a.x) / d * r;
      diturap.push([a, b, r]);
      for (const q of [a, b]) for (let k = 0; k < 8; k++)
        for (const p of [q, { x: q.x + r * Math.cos((k + 1) * 0.785), z: q.z + r * Math.sin((k + 1) * 0.785) }, { x: q.x + r * Math.cos(k * 0.785), z: q.z + r * Math.sin(k * 0.785) }]) {
          pos.push(p.x, 0.055, p.z);
          uv.push(p.x / 3, p.z / 3);
        }
      for (const [p, s] of [[a, 1], [b, 1], [a, -1], [a, -1], [b, 1], [b, -1]]) {
        pos.push(p.x + x * s, 0.06, p.z + z * s);
        uv.push((p.x + x * s) / 3, (p.z + z * s) / 3);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const batu = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide });
  letak(scene, geo, batu, 0, 0, 0).castShadow = false;
  // padam tar dan garisan lama yang berada di bawah batu merah
  const tertutup = (x, z) => diturap.some(([a, b, r]) => {
    const dx = b.x - a.x, dz = b.z - a.z;
    const f = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(x - a.x - dx * f, z - a.z - dz * f) <= r;
  });
  for (const mesh of scene.children.filter(o => ['jalan', 'garisan', 'laluan'].includes(o.name))) {
    const asal = mesh.geometry.attributes.position.array, baki = [];
    for (let i = 0; i < asal.length; i += 9)
      if (!tertutup((asal[i] + asal[i + 3] + asal[i + 6]) / 3, (asal[i + 2] + asal[i + 5] + asal[i + 8]) / 3))
        for (let k = 0; k < 9; k++) baki.push(asal[i + k]);
    mesh.geometry.dispose();
    mesh.geometry = new THREE.BufferGeometry();
    mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(baki, 3));
    mesh.geometry.computeVertexNormals();
  }
  return batu;
}

// bangunan di kiri gereja: muka Belanda melengkung dan deretan gerbang
function muzium(g) {
  for (let k = -2; k <= 2; k++) {
    const x = k * 2.7;
    lengkung(g, 2.3, 2.5, PUTIH, x, 0, 0.06);
    lengkung(g, 1.1, 2.1, 0x2a1a18, x, 0, 0.09);
    letak(g, kotak(0.9, 1.9, 0.1), PUTIH, x, 5.9, 0.08);
    letak(g, kotak(1.6, 0.15, 0.7), MERAH, x, 4.8, 0.35);
    letak(g, kotak(1.6, 0.6, 0.08), PUTIH, x, 5.2, 0.68);
    letak(g, kotak(0.2, 0.4, 0.7), 0x6b2a1e, x + 1.35, 7.8, 0.35);
  }
  papan(g, 'MUZIUM BELIA MALAYSIA\nMALAYSIA YOUTH MUSEUM', 6, 1.1, 0, 7.2, 0.12);
  for (let i = 0; i < 3; i++) letak(g, kotak(13.5, 0.18, 1.6 - i * 0.45), 0x9a9a9a, 0, 0.09 + i * 0.18, 0.9 - i * 0.22);
}

const scene_menara = (m, g) => { g.parent.userData.menara = m; };

function galeri(g) {
  const sisi = new THREE.Group();
  sisi.position.set(-9.05, 0, -7.3);
  sisi.rotation.y = -Math.PI / 2;
  g.add(sisi);
  muzium(sisi);
  const belakang = new THREE.Group();
  belakang.position.z = -14.35;
  belakang.rotation.y = Math.PI;
  g.add(belakang);
  for (let x = -7; x <= 7; x += 2.8) for (const y of [2.2, 5.6]) letak(belakang, kotak(1.1, 1.9, 0.1), PUTIH, x, y, 0);
  scene_menara(letak(g, kotak(7, 19, 7), 0x8d9096, -6, 9.5, -19), g);
  letak(g, kotak(18, 8, 14), MERAH, 0, 4, -7.3);
  letak(g, silinder(8, 8, 18.8, 3).rotateZ(Math.PI / 2), ATAP, 0, 9.2, -7.3).scale.set(1, 0.3, 1.1);
  letak(g, kotak(6.4, 11, 0.8), MERAH, 5.8, 5.5, 0);
  letak(g, new THREE.CylinderGeometry(2.4, 2.4, 0.8, 24, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), MERAH, 5.8, 11, 0);
  letak(g, kotak(1.6, 1.6, 0.8), MERAH, 5.8, 13.6, 0);
  lengkung(g, 3, 1.4, PUTIH, 5.8, 0.8, 0.43);
  lengkung(g, 2.4, 1.3, 0x39505a, 5.8, 0.9, 0.45);
  papan(g, 'BALAI SENI LUKIS\nMELAKA', 5, 1.4, 5.8, 8.8, 0.43);
  for (let x = -7.4; x <= 1; x += 2.8) {
    lengkung(g, 2.3, 2.4, PUTIH, x, 0, -0.27);
    lengkung(g, 1.9, 2.4, 0x2a1a18, x, 0, -0.25);
  }
  for (const x of [-7.4, -4.6, -1.8, 1, 5.8]) {
    letak(g, kotak(1, 2, 0.1), PUTIH, x, 5.8, x > 3 ? 0.43 : -0.27);
    letak(g, kotak(1.6, 0.6, 0.5), GEREJA, x, 4.6, x > 3 ? 0.6 : -0.1);
  }
}

// taman mini di depan gereja
function tamanMini(scene, p, batu) {
  const g = new THREE.Group();
  g.position.set(p.x, 0, p.z);
  scene.add(g);
  const lantai = new THREE.CircleGeometry(12, 48).rotateX(-Math.PI / 2);
  const posisi = lantai.attributes.position, uv = lantai.attributes.uv;
  for (let i = 0; i < posisi.count; i++) uv.setXY(i, (posisi.getX(i) + p.x) / 3, (posisi.getZ(i) + p.z) / 3);
  letak(g, lantai, batu, 0, 0.04, 0).castShadow = false;
  // kolam
  letak(g, new THREE.CylinderGeometry(4.2, 4.4, 0.8, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfc3ad, side: THREE.DoubleSide }), 0, 0.4, 0);
  letak(g, new THREE.TorusGeometry(4.2, 0.25, 8, 48).rotateX(Math.PI / 2), 0xe3d9c4, 0, 0.8, 0);
  letak(g, new THREE.CircleGeometry(4.1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3fa9d6, roughness: 0.15, metalness: 0.2 }), 0, 0.6, 0);
  // tiang air pancut berukir
  for (const [a, b, t, y] of [[0.9, 1.1, 1, 1.2], [0.45, 0.6, 2.6, 3], [0.9, 0.5, 0.35, 4.45], [0.2, 0.35, 2, 5.6]])
    letak(g, silinder(a, b, t, 12), 0x8d8172, 0, y, 0);
  letak(g, new THREE.SphereGeometry(0.35, 10, 8), 0x8d8172, 0, 6.8, 0);
  for (let i = 0; i < 4; i++) {
    const sisi = new THREE.Group();
    sisi.rotation.y = i * Math.PI / 2;
    g.add(sisi);
    for (const x of [-5.2, 5.2]) letak(sisi, kotak(3.6, 0.8, 0.5), 0xd9ccb4, x * 0.75, 0.4, 7); // tembok, ada laluan di tengah
    for (let x = -5; x <= 5; x += 1) if (Math.abs(x) > 1.5) letak(sisi, new THREE.IcosahedronGeometry(0.45, 1), 0xc92a22, x, 0.5, 6.2);
    letak(sisi, new THREE.ConeGeometry(0.8, 3.2, 12), 0x2f6329, 5.8, 1.9, 5.8); // pokok kon
    letak(sisi, silinder(0.07, 0.1, 4, 8), 0x161616, 7.4, 2, 2.5); // lampu jalan
    letak(sisi, new THREE.SphereGeometry(0.28, 10, 8), 0xfff3c4, 7.4, 4.1, 2.5);
  }
  // pokok dipangkas bertingkat
  for (const x of [-9, 9]) {
    letak(g, silinder(0.2, 0.35, 4, 8), 0x5c4632, x, 2, 4);
    for (const [dx, y, r] of [[-1, 2.6, 1.1], [1, 3.4, 1.2], [0, 4.5, 1.3]])
      letak(g, new THREE.IcosahedronGeometry(r, 2), 0x3f7a35, x + dx, y, 4).scale.y = 0.45;
  }
}

export function bumbung(scene, t, tinggi, didalam) {
  const luas = t.reduce((a, p, i) => { const q = t[(i + 1) % t.length]; return a + p.x * q.z - q.x * p.z; }, 0);
  const arah = luas > 0 ? 1 : -1;
  const normal = t.map((p, i) => {
    const q = t[(i + 1) % t.length], l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    return { x: arah * (q.z - p.z) / l, z: -arah * (q.x - p.x) / l };
  });
  const anjak = d => t.map((p, i) => {
    const a = normal[(i + t.length - 1) % t.length], b = normal[i], k = d / Math.max(0.35, 1 + a.x * b.x + a.z * b.z);
    return { x: p.x + (a.x + b.x) * k, z: p.z + (a.z + b.z) * k };
  });
  let d = 4, dalamnya;
  for (; d > 0.8; d -= 0.4) {
    dalamnya = anjak(-d);
    if (dalamnya.every((p, i) => {
      const j = (i + 1) % t.length, q = dalamnya[j];
      return didalam(p.x, p.z) && (q.x - p.x) * (t[j].x - t[i].x) + (q.z - p.z) * (t[j].z - t[i].z) > 0;
    })) break;
  }
  dalamnya = anjak(-d);
  const luar = anjak(0.7), atas = tinggi + d * 0.85;
  const genting = tekstur(64, 64, g => {
    g.fillStyle = '#c75a32'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#9d3f22';
    for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 4, 64);
    g.fillRect(0, 60, 64, 4);
  });
  genting.wrapS = genting.wrapT = THREE.RepeatWrapping;
  const pos = [], uv = [];
  const titik = (p, y, u, v) => { pos.push(p.x, y, p.z); uv.push(u, v); };
  luar.forEach((a, i) => {
    const j = (i + 1) % t.length, b = luar[j], l = Math.hypot(b.x - a.x, b.z - a.z) / 1.6;
    titik(a, tinggi - 0.2, 0, 0); titik(b, tinggi - 0.2, l, 0); titik(dalamnya[j], atas, l, 4);
    titik(a, tinggi - 0.2, 0, 0); titik(dalamnya[j], atas, l, 4); titik(dalamnya[i], atas, 0, 4);
  });
  for (const f of THREE.ShapeUtils.triangulateShape(dalamnya.map(p => new THREE.Vector2(p.x, p.z)), []))
    for (const i of f) titik(dalamnya[i], atas, dalamnya[i].x / 1.6, dalamnya[i].z / 1.6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  letak(scene, geo, new THREE.MeshStandardMaterial({ map: genting, side: THREE.DoubleSide, roughness: 0.8 }), 0, 0, 0);
}

// tembok merah dan bukit yang melengkung ke belakang di hujung kanan
function bukit(g) {
  const R = 14, lengkok = r => Array.from({ length: 9 }, (_, i) => {
    const a = i * Math.PI / 16;
    return [11 + r * Math.sin(a), -R + r * Math.cos(a)];
  });
  const tembok = [[-11, 0], ...lengkok(R), [11 + R, -R - 22]];
  tembok.slice(1).forEach(([x, z], i) => {
    const [px, pz] = tembok[i], sudut = -Math.atan2(z - pz, x - px);
    const panjang = Math.hypot(x - px, z - pz) + 0.3;
    letak(g, kotak(panjang, 3, 0.8), MERAH, (x + px) / 2, 1.5, (z + pz) / 2).rotation.y = sudut;
    letak(g, kotak(panjang, 0.25, 1), PUTIH, (x + px) / 2, 3.1, (z + pz) / 2).rotation.y = sudut;
  });
  const tanah = (titik, tinggi, warna) => {
    const bentuk = new THREE.Shape(titik.map(([x, z]) => new THREE.Vector2(x, -z)));
    letak(g, new THREE.ExtrudeGeometry(bentuk, { depth: tinggi, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.5, bevelSegments: 3 }).rotateX(-Math.PI / 2), warna, 0, 0, 0);
  };
  tanah([[-10.5, -1], ...lengkok(R - 1), [10 + R, -R - 21], [0, -R - 21], [-10.5, -13]], 2.6, 0x6fae3c);
  tanah([[-8, -6], ...lengkok(R - 6), [5 + R, -R - 19], [2, -R - 19], [-8, -13]], 5, 0x5c9c34);
  for (const [x, z] of [[-7, -10], [2, -9], [11, -10], [16, -16], [16, -26], [15, -34], [5, -22]]) {
    const pk = new THREE.Group();
    pk.position.y = 4.5;
    g.add(pk);
    pokok(pk, x, z);
  }
}

export function binaDutchSquare(scene, elemen) {
  const bangunan = elemen.map((e, i) => [e, i]).filter(([e]) => e.tags?.building && e.geometry).map(([e, i]) => {
    const t = e.geometry.map(keMeter).slice(0, -1), xs = t.map(p => p.x), zs = t.map(p => p.z);
    return { e, kuning: i % 6 === 1, t, nama: e.tags.name || '', x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2,
      saiz: Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) };
  });
  const jarak = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const cari = corak => bangunan.find(b => corak.test(b.nama));

  const jalan = [];
  for (const e of elemen) {
    if (!e.tags?.highway || !e.geometry || /foot|path|steps|pedestrian|service/.test(e.tags.highway)) continue;
    const t = e.geometry.map(keMeter);
    for (let i = 1; i < t.length; i++) {
      const n = Math.ceil(jarak(t[i - 1], t[i]));
      for (let k = 0; k < n; k++) {
        const q = { x: t[i - 1].x + (t[i].x - t[i - 1].x) * k / n, z: t[i - 1].z + (t[i].z - t[i - 1].z) * k / n };
        if (Math.hypot(q.x, q.z) < 130) jalan.push(q);
      }
    }
  }
  let gelung = null;
  for (let x = -80; x <= 80; x += 1.5) for (let z = -80; z <= 80; z += 1.5) {
    let min = 99;
    for (const q of jalan) { min = Math.min(min, Math.hypot(q.x - x, q.z - z)); if (min < 5) break; }
    if (min < 5 || min > 18) continue;
    const sektor = new Set();
    let bil = 0;
    for (const q of jalan) if (Math.hypot(q.x - x, q.z - z) < min + 1.5) {
      bil++;
      sektor.add(Math.floor((Math.atan2(q.z - z, q.x - x) + Math.PI) / 0.7854) % 8);
    }
    const skor = bil / min - Math.hypot(x, z) / 100; // penuh dan dekat Stadthuys
    if (sektor.size === 8 && (!gelung || skor > gelung.skor)) gelung = { x, z, r: min, skor };
  }
  const pusat = gelung || { x: 0, z: 0, r: 9 };

  // pasang model di dinding bangunan yang menghadap bulatan
  function diDinding(b, lukis) {
    let terbaik = null;
    b.t.forEach((p, i) => {
      const q = b.t[(i + 1) % b.t.length], l = jarak(p, q);
      if (l < 6) return;
      const m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
      let nx = -(q.z - p.z) / l, nz = (q.x - p.x) / l;
      if ((m.x - b.x) * nx + (m.z - b.z) * nz < 0) { nx = -nx; nz = -nz; }
      const skor = (nx * (pusat.x - m.x) + nz * (pusat.z - m.z)) / (jarak(m, pusat) || 1) + l / 100;
      if (!terbaik || skor > terbaik.skor) terbaik = { skor, m, nx, nz, l };
    });
    if (!terbaik) return;
    const g = new THREE.Group(), { m, nx, nz, l } = terbaik;
    g.position.set(m.x + nx * 0.5, 0, m.z + nz * 0.5);
    g.rotation.y = Math.atan2(nx, nz);
    scene.add(g);
    lukis(g, l);
    return g;
  }

  const batu = turapan(scene, elemen, pusat);
  if (gelung) taman(scene, pusat, Math.max(3, pusat.r - 3.5));

  const s = cari(/stadthuys/i);
  if (s) {
    s.e.diganti = true;
    const bentuk = new THREE.Shape(s.t.map(p => new THREE.Vector2(p.x, -p.z)));
    const badan = new THREE.ExtrudeGeometry(bentuk, { depth: 8.5, bevelEnabled: false }).rotateX(-Math.PI / 2);
    letak(scene, badan, [bahan(ATAP), bahan(MERAH)], 0, 0, 0);
    const didalam = (x, z) => s.t.reduce((d, p, i) => {
      const q = s.t[(i + 1) % s.t.length];
      return (p.z > z) !== (q.z > z) && x < (q.x - p.x) * (z - p.z) / (q.z - p.z) + p.x ? !d : d;
    }, false);
    bumbung(scene, s.t, 8.5, didalam);
    s.t.forEach((p, i) => {
      const q = s.t[(i + 1) % s.t.length], l = jarak(p, q);
      if (l < 3.5) return;
      const x = (p.x + q.x) / 2, z = (p.z + q.z) / 2;
      let nx = -(q.z - p.z) / l, nz = (q.x - p.x) / l;
      if (didalam(x + nx * 0.3, z + nz * 0.3)) { nx = -nx; nz = -nz; }
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(nx, nz);
      scene.add(g);
      tingkap(g, l);
    });
  }
  const depan = s && diDinding(s, (g, l) => {
    stadthuys(g, Math.max(l, 14));
    const x = Math.max(l, 14) / 2;
    for (const hujung of [-x + 2.5, x - 4.5]) {
      letak(g, kotak(5, 3.6, 0.7), MERAH, hujung, 10.2, -0.2);
      letak(g, new THREE.CylinderGeometry(1.9, 1.9, 0.7, 24, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), MERAH, hujung, 12, -0.2);
      letak(g, kotak(5.4, 0.3, 0.9), PUTIH, hujung, 11.9, -0.2);
      letak(g, silinder(0.06, 0.12, 1.4, 6), 0x444444, hujung, 14.4, -0.2);
    }
    const ax = x - 4.5;
    letak(g, silinder(1.9, 1.9, 8.8, 3).rotateZ(Math.PI / 2), ATAP, ax, 8.4, 1.4).scale.set(1, 0.55, 1);
    for (let k = -4; k <= 4; k += 2) letak(g, silinder(0.18, 0.18, 5.3, 8), MERAH, ax + k * 0.95, 2.65, 2.4);
    letak(g, kotak(8.4, 0.15, 0.1), 0x6b3a22, ax, 6, 2.75);
    [0xc8386a, 0x2a7ab8, 0xe0b020].forEach((w, i) => beca(g, 5 + i * 2, 5, w));
  });

  const m = cari(/clock|menara jam|tang beng/i) ||
    bangunan.filter(b => b !== s && b.saiz < 9 && jarak(b, pusat) < 50).sort((a, b) => jarak(a, pusat) - jarak(b, pusat))[0];
  const menaraDi = m || { x: pusat.x, z: pusat.z - pusat.r - 10, saiz: 6 };
  const tm = new THREE.Group();
  tm.position.set(menaraDi.x, 0, menaraDi.z);
  scene.add(tm);
  menara(tm, Math.min(8, menaraDi.saiz + 0.6));

  // Christ Church: guna nama jika ada, jika tiada letak di belakang menara jam
  const jd = jarak(menaraDi, pusat) || 1;
  const sasaran = { x: menaraDi.x + (menaraDi.x - pusat.x) / jd * 22, z: menaraDi.z + (menaraDi.z - pusat.z) / jd * 22 };
  const lama = sasaran;
  const ux = (lama.x - pusat.x) / (jarak(lama, pusat) || 1), uz = (lama.z - pusat.z) / (jarak(lama, pusat) || 1);
  // bangunan di belakang tapak lama; utamakan yang berdinding kuning
  const belakang = bangunan.filter(b => b !== s && b !== m && b.saiz > 6 &&
    (b.x - lama.x) * ux + (b.z - lama.z) * uz > 3 && jarak(b, lama) < 45)
    .sort((a, b) => jarak(a, lama) - (a.kuning ? 15 : 0) - (jarak(b, lama) - (b.kuning ? 15 : 0)));
  const c = cari(/christ church/i) || belakang[0];
  const gr = new THREE.Group();
  const bina = (lebar, dalam) => {
    const l = THREE.MathUtils.clamp(lebar, 9, 18);
    const muka = new THREE.Group();
    gr.add(muka);
    gereja(muka, l);
    const k = l / 14;
    letak(gr, kotak(l - 0.3, 9 * k, dalam), GEREJA, 0, 4.5 * k, -dalam / 2 - 0.3);
    letak(gr, silinder(4.9, 4.9, dalam, 3).rotateX(-Math.PI / 2), ATAP, 0, 9 * k + 1, -dalam / 2 - 0.3).scale.set(1.6 * k, 0.6, 1);
  };
  if (c && diDinding(c, () => {})) {
    c.e.diganti = true;
    // ukur tapak mengikut arah muka gereja
    const a = scene.children[scene.children.length - 1], sudut = a.rotation.y;
    scene.remove(a);
    const nx = Math.sin(sudut), nz = Math.cos(sudut);
    const u = c.t.map(p => (p.x - c.x) * nz - (p.z - c.z) * nx), v = c.t.map(p => (p.x - c.x) * nx + (p.z - c.z) * nz);
    const tengah = (Math.max(...u) + Math.min(...u)) / 2, hadapan = Math.max(...v);
    gr.position.set(c.x + nz * tengah + nx * (hadapan + 0.4), 0, c.z - nx * tengah + nz * (hadapan + 0.4));
    gr.rotation.y = sudut;
    bina(Math.max(...u) - Math.min(...u), hadapan - Math.min(...v));
    const separuh = THREE.MathUtils.clamp(Math.max(...u) - Math.min(...u), 9, 18) / 2;
    for (const b of bangunan) {
      if (b === s || b === m) continue;
      const titik = b.t.flatMap((p, i) => {
        const q = b.t[(i + 1) % b.t.length];
        return [p, { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }];
      });
      titik.push(b);
      if (titik.some(p => {
        const dx = p.x - gr.position.x, dz = p.z - gr.position.z;
        const a = dx * nz - dz * nx, d = dx * nx + dz * nz;
        return Math.abs(a) < separuh - 0.5 && d < -0.5 && d > Math.min(...v) - hadapan + 0.5;
      })) b.e.diganti = true;
    }
  } else {
    gr.position.set(lama.x + ux * 14, 0, lama.z + uz * 14);
    gr.rotation.y = Math.atan2(-ux, -uz);
    bina(14, 10);
  }
  scene.add(gr);

  const lebarGereja = c ? THREE.MathUtils.clamp(c.saiz, 9, 18) : 14;
  const gl = new THREE.Group();
  gl.position.set(-lebarGereja / 2 - 10, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), gr.rotation.y).add(gr.position);
  gl.rotation.y = gr.rotation.y;
  scene.add(gl);
  galeri(gl);
  {
    let n = null, min = 60;
    const tengahGl = new THREE.Vector3(-9, 0, -7).applyAxisAngle(new THREE.Vector3(0, 1, 0), gl.rotation.y).add(gl.position);
    for (const e of elemen) if (/laksamana/i.test(e.tags?.name || '') && e.tags.highway) {
      const t = e.geometry.map(keMeter);
      for (let k = 1; k < t.length; k++) {
        const a = t[k - 1], b = t[k], dx = b.x - a.x, dz = b.z - a.z;
        const f = THREE.MathUtils.clamp(((tengahGl.x - a.x) * dx + (tengahGl.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const qx = a.x + dx * f - tengahGl.x, qz = a.z + dz * f - tengahGl.z, d = Math.hypot(qx, qz);
        if (d < min) { min = d; n = { x: qx / d, z: qz / d }; }
      }
    }
    if (n) {
      let beza = Math.atan2(n.z, -n.x) - gl.rotation.y;
      beza = THREE.MathUtils.clamp(Math.atan2(Math.sin(beza), Math.cos(beza)), -0.6, 0.6);
      const paksi = new THREE.Vector3(9, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), gl.rotation.y).add(gl.position);
      gl.position.sub(paksi).applyAxisAngle(new THREE.Vector3(0, 1, 0), beza).add(paksi);
      gl.rotation.y += beza;
    }
  }
  // buang bangunan biasa yang bertindih dengan galeri
  const sn = Math.sin(gr.rotation.y), kos = Math.cos(gr.rotation.y);
  for (const b of bangunan) {
    if (b === s || b === m) continue;
    if ([b, ...b.t].some(p => {
      const dx = p.x - gl.position.x, dz = p.z - gl.position.z;
      const u = dx * kos - dz * sn, v = dx * sn + dz * kos;
      return Math.abs(u) < 8.5 && v < 0 && v > -14;
    })) b.e.diganti = true;
  }
  tamanMini(scene, lama, batu);
  [0xc8386a, 0x2a7ab8, 0xe0b020].forEach((w, i) => beca(gr, -5 + i * 2.6, 6, w));
  letak(gr, silinder(0.4, 0.4, 1.2), 0x1d5fb0, -8, 0.6, 5);

  // tembok dan pokok: di sebelah Stadthuys, tepi bulatan
  const hadap = depan ? depan.position : sasaran;
  const sudut = Math.atan2(hadap.z - pusat.z, hadap.x - pusat.x) + 1.1;
  let w = { x: pusat.x + (pusat.r + 9) * Math.cos(sudut), z: pusat.z + (pusat.r + 9) * Math.sin(sudut) };
  cari2: for (let d = pusat.r + 8; d < pusat.r + 24; d += 2) for (const beza of [0, 0.3, -0.3, 0.6, -0.6]) {
    const q = { x: pusat.x + d * Math.cos(sudut + beza), z: pusat.z + d * Math.sin(sudut + beza) };
    if (jalan.every(p => jarak(p, q) > 5)) { w = q; break cari2; }
  }
  if (s) { // kekal di tapak asal; anjak sahaja hujung kiri sehingga mencecah Stadthuys
    const sudut = Math.atan2(pusat.x - w.x, pusat.z - w.z);
    const hujung = { x: w.x - Math.cos(sudut) * 11, z: w.z + Math.sin(sudut) * 11 };
    let dekat = null;
    s.t.forEach((a, k) => {
      const b = s.t[(k + 1) % s.t.length], dx = b.x - a.x, dz = b.z - a.z;
      const f = THREE.MathUtils.clamp(((hujung.x - a.x) * dx + (hujung.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const q = { x: a.x + dx * f, z: a.z + dz * f };
      if (!dekat || jarak(q, hujung) < jarak(dekat, hujung)) dekat = q;
    });
    w = { x: w.x + dekat.x - hujung.x, z: w.z + dekat.z - hujung.z, sudut };
  }
  if (s && depan) w = binaBukit(scene, elemen, s, depan, { bahan, letak, kotak, papan, pokok, MERAH, PUTIH });
  const g = new THREE.Group();
  g.position.set(w.x, 0, w.z);
  g.rotation.y = w.sudut ?? Math.atan2(pusat.x - w.x, pusat.z - w.z);
  scene.add(g);
  papan(g, 'SELAMAT DATANG\nBANDARAYA BERSEJARAH', 12, 2.6, 4.5, 4, 0.45, '#c41f1f', '#fffdf5');
  papan(g, 'MELAKA\n2027', 4, 2.6, -4, 4.3, 0.5, '#d2491a', '#ffe9a8');
  const bendera = tekstur(128, 80, x => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 80);
    x.fillStyle = '#c8102e'; x.fillRect(0, 0, 128, 40);
    x.fillStyle = '#10246b'; x.fillRect(0, 0, 64, 40);
    x.fillStyle = '#ffd100'; x.font = '34px serif'; x.fillText('☪', 16, 32);
  });
  letak(g, new THREE.PlaneGeometry(4, 2.5), new THREE.MeshStandardMaterial({ map: bendera }), -8.8, 4.4, 0.5);
  const sudutMedan = [];
  const titikKawasan = [lama, menaraDi, w, depan?.position, gr.position, gl.position,
    ...[[10, 0], [-10, 0], [0, 10], [0, -10]].map(([x, z]) => ({ x: pusat.x + x, z: pusat.z + z }))].filter(Boolean);
  for (const p of titikKawasan)
    for (const [x, z] of [[16, 0], [-16, 0], [0, 16], [0, -16]]) sudutMedan.push({ x: p.x + x, z: p.z + z });
  sudutMedan.sort((a, b) => a.x - b.x || a.z - b.z);
  const silang = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const separa = senarai => senarai.reduce((h, p) => {
    while (h.length > 1 && silang(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
    h.push(p);
    return h;
  }, []).slice(0, -1);
  const hul = [...separa(sudutMedan), ...separa([...sudutMedan].reverse())];
  const sungai = elemen.filter(e => e.tags?.waterway === 'river' && e.geometry).map(e => e.geometry.map(keMeter));
  const diAir = p => sungai.some(t => t.slice(1).some((b, k) => {
    const a = t[k], dx = b.x - a.x, dz = b.z - a.z;
    const f = THREE.MathUtils.clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(p.x - a.x - dx * f, p.z - a.z - dz * f) < 17;
  }));
  const pos = [], uv = [], N = 2;
  const xs = hul.map(p => p.x), zs = hul.map(p => p.z);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += N) for (let z = Math.min(...zs); z < Math.max(...zs); z += N) {
    const c = { x: x + N / 2, z: z + N / 2 };
    if (!hul.every((a, k) => silang(a, hul[(k + 1) % hul.length], c) >= 0) || diAir(c)) continue;
    for (const [u, v] of [[0, 0], [0, N], [N, 0], [N, 0], [0, N], [N, N]]) {
      pos.push(x + u, 0.035, z + v);
      uv.push((x + u) / 3, (z + v) / 3);
    }
  }
  const lantai = new THREE.BufferGeometry();
  lantai.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  lantai.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  lantai.computeVertexNormals();
  letak(scene, lantai, batu, 0, 0, 0).castShadow = false;
}
