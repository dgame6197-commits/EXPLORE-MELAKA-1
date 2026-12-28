// Deretan kedai lama merah di sepanjang Jalan Laksamana
import * as THREE from 'three';
import { keMeter } from './map.js';
import { bahan, letak, kotak, papan, bumbung, MERAH } from './dutchsquare.js';

export function binaLaksamana(scene, elemen) {
  const jalan = elemen.filter(e => e.tags?.highway && /^jalan laksamana$/i.test(e.tags.name || '') && e.geometry)
    .flatMap(e => {
      const t = e.geometry.map(keMeter);
      return t.slice(1).map((b, i) => [t[i], b]);
    });
  const dekat = p => jalan.some(([a, b]) => {
    const dx = b.x - a.x, dz = b.z - a.z;
    const f = THREE.MathUtils.clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(p.x - a.x - dx * f, p.z - a.z - dz * f) < 22;
  });
  const tiang = [], cermin = [], pintu = [], lis = [];
  const o = new THREE.Object3D();
  const item = (senarai, x, y, z, sudut, l, t, p) => {
    o.position.set(x, y, z); o.rotation.y = sudut; o.scale.set(l, t, p); o.updateMatrix();
    senarai.push(o.matrix.clone());
  };
  let papanTanda = null;
  const bucu = [];

  for (const e of elemen) {
    if (e.diganti || !e.tags?.building || !e.geometry) continue;
    const t = e.geometry.map(keMeter).slice(0, -1);
    if (t.length < 3 || !t.some(dekat)) continue;
    e.diganti = true;
    bucu.push(...t);
    const didalam = (x, z) => t.reduce((d, p, i) => {
      const q = t[(i + 1) % t.length];
      return (p.z > z) !== (q.z > z) && x < (q.x - p.x) * (z - p.z) / (q.z - p.z) + p.x ? !d : d;
    }, false);
    const bentuk = new THREE.Shape(t.map(p => new THREE.Vector2(p.x, -p.z)));
    letak(scene, new THREE.ExtrudeGeometry(bentuk, { depth: 7.4, bevelEnabled: false }).rotateX(-Math.PI / 2), MERAH, 0, 0, 0);
    bumbung(scene, t, 7.4, didalam);
    t.forEach((a, i) => {
      const b = t[(i + 1) % t.length], l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 2.5) return;
      let nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      const tx = (a.x + b.x) / 2, tz = (a.z + b.z) / 2;
      if (didalam(tx + nx * 0.3, tz + nz * 0.3)) { nx = -nx; nz = -nz; }
      const sudut = Math.atan2(nx, nz), petak = Math.max(1, Math.round(l / 3.2)), lebar = l / petak;
      item(lis, tx + nx * 0.25, 3.7, tz + nz * 0.25, sudut, l, 0.4, 0.5);
      for (let k = 0; k <= petak; k++)
        item(tiang, a.x + (b.x - a.x) * k / petak + nx * 0.3, 3.7, a.z + (b.z - a.z) * k / petak + nz * 0.3, sudut, 0.4, 7.4, 0.4);
      for (let k = 0; k < petak; k++) {
        const x = a.x + (b.x - a.x) * (k + 0.5) / petak + nx * 0.06, z = a.z + (b.z - a.z) * (k + 0.5) / petak + nz * 0.06;
        item(cermin, x, 5.5, z, sudut, lebar - 0.7, 2.3, 0.1); // tingkap putih atas
        item(pintu, x, 1.5, z, sudut, lebar - 1, 3, 0.1);
      }
      const jarakMula = Math.hypot(tx, tz);
      if (l > 5 && dekat({ x: tx, z: tz }) && (!papanTanda || jarakMula < papanTanda.d)) papanTanda = { d: jarakMula, x: tx + nx * 0.6, z: tz + nz * 0.6, sudut };
    });
  }

  for (const [senarai, warna] of [[tiang, 0xc43a2c], [cermin, 0xf7f7f3], [pintu, 0x0e1014], [lis, 0xe05a48]]) {
    const m = new THREE.InstancedMesh(kotak(1, 1, 1), bahan(warna), senarai.length);
    senarai.forEach((x, i) => m.setMatrixAt(i, x));
    m.castShadow = true;
    scene.add(m);
  }
  // alih menara kelabu ke hujung deretan
  const menara = scene.userData.menara;
  if (menara && bucu.length) {
    scene.updateMatrixWorld(true);
    scene.attach(menara);
    const asal = menara.position;
    const q = bucu.reduce((a, b) => Math.hypot(b.x - asal.x, b.z - asal.z) < Math.hypot(a.x - asal.x, a.z - asal.z) ? b : a);
    const d = Math.hypot(asal.x - q.x, asal.z - q.z) || 1;
    menara.position.set(q.x + (asal.x - q.x) / d * 6.5, 9.5, q.z + (asal.z - q.z) / d * 6.5);
  }
  if (papanTanda) {
    const g = new THREE.Group();
    g.position.set(papanTanda.x, 0, papanTanda.z);
    g.rotation.y = papanTanda.sudut;
    scene.add(g);
    papan(g, 'MELAKA\nCHOCOLATE HOUSE', 4.2, 1.1, 0, 3.6, 0.1, '#fff', '#2a1712');
  }
}
