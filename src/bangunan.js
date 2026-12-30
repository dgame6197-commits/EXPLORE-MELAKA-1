import * as THREE from 'three';
import { keMeter } from './map.js';
import { aras } from './bukit.js';

// Gaya kedai lama Melaka: kaki lima berpintu gerbang, tingkap kayu berdaun dan bumbung genting
const DINDING = [0xf6efdc, 0xf2d7a0, 0xbfdcd0, 0xf0bfb0, 0xb9cfe0, 0xc9503c, 0xfaf8f2, 0xd9c2df];
const KAYU = [0x2f6b62, 0x7a3b28, 0x2d4f7c];
const BUMBUNG = [0xc25a34, 0xa9472c, 0xcf6a3c];
const rawak = n => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); };

function tekstur(lukis) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  lukis(g);
  for (let i = 0; i < 700; i++) { // kesan plaster lama
    g.fillStyle = Math.random() < 0.5 ? '#0000000f' : '#ffffff40';
    g.fillRect(Math.random() * 128, Math.random() * 128, 3, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const atas = g => { // tingkap tinggi berkekisi dengan kepala melengkung
  g.fillStyle = '#efe9da'; g.fillRect(30, 30, 68, 84); g.beginPath(); g.arc(64, 32, 34, Math.PI, 0); g.fill();
  g.fillStyle = '#41606b'; g.beginPath(); g.arc(64, 32, 24, Math.PI, 0); g.fill();
  g.fillStyle = '#6b4632'; g.fillRect(38, 36, 52, 72);
  g.fillStyle = '#3f281c'; for (let y = 42; y < 106; y += 7) g.fillRect(42, y, 44, 3);
  g.fillStyle = '#efe9da'; g.fillRect(62, 36, 4, 72); g.fillRect(24, 112, 80, 8);
};
const bawah = g => { // kaki lima: gerbang dan pintu kayu
  g.fillStyle = '#d8d0c0'; g.beginPath(); g.moveTo(14, 128); g.lineTo(14, 60); g.arc(64, 60, 50, Math.PI, 0); g.lineTo(114, 128); g.fill();
  g.fillStyle = '#3a2a22'; g.beginPath(); g.moveTo(22, 128); g.lineTo(22, 60); g.arc(64, 60, 42, Math.PI, 0); g.lineTo(106, 128); g.fill();
  g.fillStyle = '#8a5a38'; g.fillRect(40, 66, 48, 62);
  g.fillStyle = '#3a2a22'; g.fillRect(63, 66, 3, 62); for (let y = 74; y < 124; y += 12) g.fillRect(44, y, 40, 2);
  g.fillStyle = '#c8a04a'; g.fillRect(56, 98, 4, 4); g.fillRect(68, 98, 4, 4);
};
const genting = g => {
  g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#8c8c8c';
  for (let x = 0; x < 128; x += 16) g.fillRect(x, 0, 4, 128);
  for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 5);
};

function mesh(d, bahan) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(d.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(d.u, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, bahan);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function binaRumah(scene, elemen) {
  const baru = () => ({ p: [], c: [], u: [] });
  const petak = new Map(), kotak = [], o = new THREE.Object3D();
  let kaki, tingkat2, atap, hias;
  const titik = (d, x, y, z, w, u, v) => { d.p.push(x, y, z); d.c.push(w.r, w.g, w.b); d.u.push(u, v); };
  const tambahHias = (x, y, z, sudut, l, t, p, warna) => {
    o.position.set(x, y, z); o.rotation.set(0, sudut, 0); o.scale.set(l, t, p); o.updateMatrix();
    hias.push([o.matrix.clone(), warna]);
  };
  elemen.forEach((e, n) => {
    const tag = e.tags || {};
    if (!tag.building || !e.geometry || e.nodes[0] !== e.nodes[e.nodes.length - 1]) return;
    const t = e.geometry.map(keMeter).slice(0, -1);
    if (t.length < 3) return;
    const xs = t.map(p => p.x), zs = t.map(p => p.z);
    kotak.push([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]);
    if (e.diganti) return; // tempat terkenal dibina berasingan
    const kunci = `${Math.floor(xs[0] / 400)},${Math.floor(zs[0] / 400)}`;
    if (!petak.has(kunci)) petak.set(kunci, { kaki: baru(), tingkat2: baru(), atap: baru(), hias: [] });
    ({ kaki, tingkat2, atap, hias } = petak.get(kunci));
    const tingkat = Math.min(3, parseInt(tag['building:levels']) || 2), h = tingkat * 3.3, asas = aras(xs[0], zs[0]);
    const warna = new THREE.Color(DINDING[n % DINDING.length]), kayu = KAYU[n % KAYU.length];
    const merah = new THREE.Color(BUMBUNG[n % BUMBUNG.length]);
    const luas = t.reduce((a, p, i) => { const q = t[(i + 1) % t.length]; return a + p.x * q.z - q.x * p.z; }, 0);
    const arah = luas > 0 ? 1 : -1;
    t.forEach((p, i) => {
      const q = t[(i + 1) % t.length], lebar = Math.hypot(q.x - p.x, q.z - p.z);
      const bil = Math.max(1, Math.round(lebar / 2.8)), sudut = -Math.atan2(q.z - p.z, q.x - p.x);
      for (const [d, y0, y1, v1] of [[kaki, 0, 3.3, 1], [tingkat2, 3.3, h, tingkat - 1]]) {
        if (y1 <= y0) continue;
        for (const [s, y, u, v] of [[p, y0, 0, 0], [q, y0, bil, 0], [q, y1, bil, v1], [p, y0, 0, 0], [q, y1, bil, v1], [p, y1, 0, v1]])
          titik(d, s.x, y + asas, s.z, warna, u, v);
      }
      const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
      tambahHias(mx, asas + 3.35, mz, sudut, lebar, 0.22, 0.5, 0xf7f1e2); // jalur kaki lima
      tambahHias(mx, asas + h, mz, sudut, lebar + 0.2, 0.3, 0.6, 0xf7f1e2); // kornis
      tambahHias(p.x, asas + h / 2, p.z, sudut, 0.4, h, 0.4, 0xf7f1e2); // tiang penjuru
      if (lebar > 4) tambahHias(mx, asas + 3.05, mz, sudut, lebar * 0.55, 0.5, 0.25, kayu); // papan kedai
    });
    // bumbung genting curam
    const normal = t.map((p, i) => {
      const q = t[(i + 1) % t.length], l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      return { x: arah * (q.z - p.z) / l, z: -arah * (q.x - p.x) / l };
    });
    const anjak = d => t.map((p, i) => {
      const a = normal[(i + t.length - 1) % t.length], b = normal[i], k = d / Math.max(0.35, 1 + a.x * b.x + a.z * b.z);
      return { x: p.x + (a.x + b.x) * k, z: p.z + (a.z + b.z) * k };
    });
    let d = 3.2, dalam = anjak(-d);
    while (d > 0.6 && !dalam.every((p, i) => {
      const j = (i + 1) % t.length;
      return (dalam[j].x - p.x) * (t[j].x - t[i].x) + (dalam[j].z - p.z) * (t[j].z - t[i].z) > 0;
    })) { d -= 0.4; dalam = anjak(-d); }
    const luar = anjak(0.55), rendah = asas + h, puncak = rendah + d * 0.8;
    luar.forEach((a, i) => {
      const j = (i + 1) % t.length, b = luar[j], u = Math.hypot(b.x - a.x, b.z - a.z) / 1.8;
      for (const [s, y, uu, v] of [[a, rendah, 0, 0], [b, rendah, u, 0], [dalam[j], puncak, u, 1.5], [a, rendah, 0, 0], [dalam[j], puncak, u, 1.5], [dalam[i], puncak, 0, 1.5]])
        titik(atap, s.x, y, s.z, merah, uu, v);
    });
    for (const f of THREE.ShapeUtils.triangulateShape(dalam.map(p => new THREE.Vector2(p.x, p.z)), []))
      for (const i of f) titik(atap, dalam[i].x, puncak, dalam[i].z, merah, dalam[i].x / 1.8, dalam[i].z / 1.8);
  });
  const petaBawah = tekstur(bawah), petaAtas = tekstur(atas), petaGenting = tekstur(genting);
  const blok = new THREE.BoxGeometry(1, 1, 1), cat = new THREE.MeshStandardMaterial({ roughness: 0.85 }), warnaH = new THREE.Color();
  const bahan = map => new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.85, side: THREE.DoubleSide });
  const bahanBawah = bahan(petaBawah), bahanAtas = bahan(petaAtas), bahanAtap = bahan(petaGenting);
  for (const k of petak.values()) {
    scene.add(mesh(k.kaki, bahanBawah), mesh(k.tingkat2, bahanAtas), mesh(k.atap, bahanAtap));
    const butiran = new THREE.InstancedMesh(blok, cat, k.hias.length);
    k.hias.forEach(([m, w], i) => { butiran.setMatrixAt(i, m); butiran.setColorAt(i, warnaH.set(w)); });
    butiran.computeBoundingSphere();
    scene.add(butiran);
  }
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
