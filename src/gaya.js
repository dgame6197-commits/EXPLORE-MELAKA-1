// Gaya grafik separa kartun: langit lembut, jalan tar bertekstur, garisan lorong dan kerb. Grafik sahaja.
import * as THREE from 'three';
import { keMeter, BANDARAYA } from './map.js';
import { LEBAR } from './city.js';
import { aras } from './bukit.js';
import { diSungai } from './sungai.js';

const telefon = matchMedia('(pointer: coarse)').matches;

function kanvas(l, t, lukis) {
  const c = document.createElement('canvas');
  c.width = l; c.height = t;
  lukis(c.getContext('2d'));
  const x = new THREE.CanvasTexture(c);
  x.colorSpace = THREE.SRGBColorSpace;
  x.wrapS = x.wrapT = THREE.RepeatWrapping;
  return x;
}

function suasana(scene) {
  const langit = kanvas(4, 256, g => {
    const w = g.createLinearGradient(0, 0, 0, 256);
    w.addColorStop(0, '#7f9fbd'); w.addColorStop(0.35, '#a9c0d4'); w.addColorStop(0.5, '#dbe3e8'); w.addColorStop(1, '#c9d0d3');
    g.fillStyle = w; g.fillRect(0, 0, 4, 256);
  });
  langit.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = langit;
  scene.fog.color.set(0xd3dce2);
  for (const o of scene.children) {
    if (o.isHemisphereLight) { o.color.set(0xe8f0f8); o.groundColor.set(0x8a8478); o.intensity = 2.1; }
    if (o.isDirectionalLight) { o.color.set(0xfff1dc); o.intensity = 1.9; }
  }
}

function tar(scene) {
  const map = kanvas(128, 128, g => {
    g.fillStyle = '#777a7e'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = ['#66696d', '#85888c', '#909296', '#6d7074'][i % 4];
      g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
  });
  for (const o of scene.children) {
    if (o.name === 'garisan') o.visible = false; // diganti dengan garisan putus-putus
    if (o.name !== 'jalan') continue;
    const p = o.geometry.attributes.position, uv = [];
    for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 5, p.getZ(i) / 5);
    o.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    Object.assign(o.material, { map, roughness: 0.95 });
    o.material.color.set(0x8d9095);
    o.material.needsUpdate = true;
  }
}

function tepiJalan(scene, elemen) {
  const ruas = [];
  for (const e of elemen) {
    if (!e.geometry || !LEBAR[e.tags?.highway] || LEBAR[e.tags.highway] < 6 || e.tags.highway === 'pedestrian') continue;
    const t = e.geometry.map(keMeter), r = LEBAR[e.tags.highway] / 2;
    for (let i = 1; i < t.length; i++) ruas.push({ a: t[i - 1], b: t[i], r });
  }
  const petak = new Map();
  ruas.forEach(s => {
    const n = Math.ceil(Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z) / 15) || 1;
    for (let k = 0; k <= n; k++) {
      const kunci = `${Math.floor((s.a.x + (s.b.x - s.a.x) * k / n) / 30)},${Math.floor((s.a.z + (s.b.z - s.a.z) * k / n) / 30)}`;
      if (!petak.has(kunci)) petak.set(kunci, new Set());
      petak.get(kunci).add(s);
    }
  });
  // benar jika titik berada di atas jalan lain (simpang)
  const diJalan = (x, z, kecuali) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of petak.get(`${Math.floor(x / 30) + i},${Math.floor(z / 30) + j}`) || []) {
      if (s === kecuali) continue;
      const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z;
      const f = THREE.MathUtils.clamp(((x - s.a.x) * dx + (z - s.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      if (Math.hypot(x - s.a.x - dx * f, z - s.a.z - dz * f) < s.r - 0.2) return true;
    }
    return false;
  };
  const medan = (x, z) => BANDARAYA && Math.hypot(x, z) < 65; // kekalkan turapan merah Dutch Square
  const kerb = [[], []], garis = [], o = new THREE.Object3D(), panjang = telefon ? 2 : 1.2;
  const simpan = (senarai, x, y, z, sudut) => {
    o.position.set(x, y, z); o.rotation.y = sudut; o.updateMatrix();
    senarai.push(o.matrix.clone());
  };
  let kira = 0;
  for (const s of ruas) {
    const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, l = Math.hypot(dx, dz);
    if (!l) continue;
    const sudut = Math.atan2(dx, dz), nx = -dz / l, nz = dx / l;
    for (let d = panjang / 2; d < l; d += panjang) {
      const cx = s.a.x + dx * d / l, cz = s.a.z + dz * d / l;
      kira++;
      for (const sisi of [1, -1]) {
        const x = cx + nx * (s.r + 0.15) * sisi, z = cz + nz * (s.r + 0.15) * sisi;
        if (!medan(x, z) && !diJalan(x, z, s) && !diSungai(x, z)) simpan(kerb[kira % 2], x, aras(x, z) + 0.1, z, sudut);
      }
    }
    for (let d = 2; d < l; d += 6) {
      const x = s.a.x + dx * d / l, z = s.a.z + dz * d / l;
      if (!medan(x, z) && !diJalan(x, z, s)) simpan(garis, x, aras(x, z) + 0.14, z, sudut);
    }
  }
  const pasang = (senarai, geo, warna) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: warna, roughness: 0.8 }), senarai.length);
    senarai.forEach((x, i) => m.setMatrixAt(i, x));
    m.receiveShadow = true;
    scene.add(m);
  };
  const blok = new THREE.BoxGeometry(0.3, 0.2, panjang);
  pasang(kerb[0], blok, 0x1f1f21);
  pasang(kerb[1], blok, 0xeeeae0);
  pasang(garis, new THREE.BoxGeometry(0.18, 0.02, 3), 0xf4f1e8);
}

export function gayaGrafik(scene, elemen) {
  suasana(scene);
  tar(scene);
  tepiJalan(scene, elemen);
}
