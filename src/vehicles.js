import * as THREE from 'three';
import { aras } from './bukit.js';
import { pandu } from './pandu.js';

const bahan = (color, metalness = 0.2, roughness = 0.4) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
function letak(induk, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  induk.add(m);
  return m;
}
const kotak = (l, t, p) => new THREE.BoxGeometry(l, t, p);
function roda(induk, roda_, r, tebal, x, z) {
  const g = new THREE.Group();
  g.position.set(x, r, z);
  induk.add(g);
  letak(g, new THREE.CylinderGeometry(r, r, tebal, 24).rotateZ(Math.PI / 2), bahan(0x151515, 0, 0.9), 0, 0, 0);
  letak(g, new THREE.CylinderGeometry(r * 0.6, r * 0.6, tebal + 0.02, 8).rotateZ(Math.PI / 2), bahan(0xbfc3c8, 0.8), 0, 0, 0);
  roda_.push(g);
}
// Bentuk sisi (panjang, tinggi) yang ditebalkan mengikut lebar
function sisi(titik, lebar) {
  const s = new THREE.Shape(titik.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: lebar, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(lebar / 2, 0, 0);
}

function wira() {
  const g = new THREE.Group(), r = [];
  const cat = bahan(0x9b1420, 0.6, 0.3), kaca = bahan(0x22333f, 0.7, 0.1);
  letak(g, sisi([[-2.15, 0.35], [2.1, 0.35], [2.18, 0.72], [1.95, 0.88], [0.85, 1], [-1.2, 1.05], [-2.1, 0.98]], 1.68), cat, 0, 0, 0);
  letak(g, sisi([[-1.35, 1], [0.95, 0.98], [0.3, 1.42], [-0.75, 1.42]], 1.52), kaca, 0, 0, 0);
  letak(g, kotak(1.54, 0.07, 1.1), cat, 0, 1.43, -0.22);
  letak(g, kotak(1.56, 0.42, 0.09), cat, 0, 1.2, -0.25);
  for (const x of [-0.55, 0.55]) {
    letak(g, kotak(0.42, 0.13, 0.05), bahan(0xfff6cc, 0.3, 0.2), x, 0.7, 2.18);
    letak(g, kotak(0.45, 0.16, 0.05), bahan(0xd21f1f), x, 0.82, -2.14);
  }
  for (const x of [-0.8, 0.8]) for (const z of [-1.35, 1.35]) roda(g, r, 0.33, 0.24, x, z);
  return { g, roda: r, nama: 'Proton Wira', had: 28, pecut: 7, pusing: 1.6, separuh: [0.9, 2.2] };
}

function rxz() {
  const g = new THREE.Group(), r = [];
  const hitam = bahan(0x17181a), merah = bahan(0xc01822, 0.5, 0.3), krom = bahan(0xc9ced4, 0.9, 0.25);
  roda(g, r, 0.31, 0.09, 0, 0.68);
  roda(g, r, 0.31, 0.12, 0, -0.62);
  letak(g, kotak(0.24, 0.28, 0.45), krom, 0, 0.42, 0.05);
  letak(g, new THREE.CapsuleGeometry(0.17, 0.3, 6, 12).rotateX(Math.PI / 2), merah, 0, 0.78, 0.2);
  letak(g, kotak(0.22, 0.11, 0.62), hitam, 0, 0.75, -0.3);
  letak(g, kotak(0.2, 0.16, 0.34), merah, 0, 0.68, -0.68);
  letak(g, kotak(0.3, 0.24, 0.16), merah, 0, 0.88, 0.6);
  letak(g, new THREE.SphereGeometry(0.09, 16, 8), bahan(0xfff6cc), 0, 0.88, 0.69);
  letak(g, kotak(0.66, 0.04, 0.04), hitam, 0, 1.03, 0.48);
  for (const x of [-0.09, 0.09]) letak(g, kotak(0.04, 0.72, 0.05), krom, x, 0.63, 0.62).rotation.x = -0.3;
  letak(g, new THREE.CylinderGeometry(0.07, 0.05, 0.9, 12).rotateX(Math.PI / 2), krom, 0.18, 0.36, -0.45);
  return { g, roda: r, nama: 'Yamaha RXZ', had: 30, pecut: 10, pusing: 2.2, separuh: [0.3, 0.95], motor: true };
}

export function buatKenderaan({ scene, halang, camera, controls, mula, w, anggota, butang }) {
  const senarai = [wira(), rxz()];
  const terhalang = (v, x, z, h) => {
    const [l, p] = v.separuh;
    return [[0, 0], [l, p], [-l, p], [l, -p], [-l, -p]].some(([a, b]) =>
      halang(x + a * Math.cos(h) + b * Math.sin(h), z - a * Math.sin(h) + b * Math.cos(h)));
  };
  // cari tempat letak kosong berhampiran pemain
  const diambil = [];
  for (const v of senarai) {
    cari: for (let r = 4; r < 60; r += 2) for (let s = 0; s < 6.28; s += 0.4) {
      const x = mula.x + r * Math.cos(s), z = mula.z + r * Math.sin(s);
      if (!terhalang(v, x, z, 0) && !diambil.some(q => Math.hypot(q[0] - x, q[1] - z) < 5)) {
        v.g.position.set(x, 0, z);
        diambil.push([x, z]);
        break cari;
      }
    }
    scene.add(v.g);
  }

  let brek = false, naik = null, laju = 0, dekat = null, tampak = false;
  const b = butang('Naik', 'right:24px;bottom:112px;display:none');
  const meter = butang('', 'left:50%;bottom:28px;transform:translateX(-50%);display:none');

  function tukar() {
    if (!tampak) return;
    if (naik) {
      if (Math.abs(laju) > 3) return; // perlahankan dahulu
      const h = naik.g.rotation.y;
      for (const d of [1.8, -1.8]) {
        const x = naik.g.position.x + Math.cos(h) * d, z = naik.g.position.z - Math.sin(h) * d;
        if (halang(x, z)) continue;
        w.position.set(x, 0, z);
        anggota.forEach(a => a.rotation.x = 0);
        naik = null; laju = 0;
        return;
      }
    } else if (dekat) { naik = dekat; laju = 0; }
  }
  b.onclick = () => { tukar(); b.blur(); };
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat) tukar();
    if (e.code === 'Space') brek = true; });

  addEventListener('keyup', e => { if (e.code === 'Space') brek = false; });
  addEventListener('blur', () => brek = false);

  return {
    papar(aktif) { tampak = pandu.tampak = aktif; if (!aktif) { b.style.display = meter.style.display = 'none'; laju = 0; } },
    kemaskini(dt, mx, my) {
      dekat = senarai.find(v => v.g.position.distanceTo(w.position) < 3.5) || null;
      b.style.display = naik || dekat ? 'block' : 'none';
      b.textContent = naik ? 'Turun' : `Naik ${dekat?.nama}`;
      meter.style.display = 'none';
      pandu.naik = naik;
      pandu.laju = laju;
      if (tampak && pandu.butang && naik) b.style.bottom = '140px'; else b.style.bottom = '112px';
      w.visible = !naik || !!naik.motor;
      if (!naik) return false;

      const v = naik, p = v.g.position;
      if (my > 0.1) laju += my * v.pecut * (laju < 0 ? 2.5 : 1) * dt;
      else if (my < -0.1) laju += my * v.pecut * (laju > 0 ? 2.5 : 0.5) * dt;
      else laju -= Math.sign(laju) * Math.min(Math.abs(laju), 3 * dt);
      if (brek) laju -= Math.sign(laju) * Math.min(Math.abs(laju), 20 * dt);
      laju = THREE.MathUtils.clamp(laju, -6, v.had);

      const h = v.g.rotation.y - THREE.MathUtils.clamp(mx, -1, 1) * v.pusing * THREE.MathUtils.clamp(laju / 7, -1, 1) * dt;
      const x = p.x + Math.sin(h) * laju * dt, z = p.z + Math.cos(h) * laju * dt;
      if (terhalang(v, x, z, h) || aras(x, z) - p.y > 0.6) laju *= -0.25;
      else { p.set(x, aras(x, z), z); v.g.rotation.y = h; }
      v.roda.forEach(r => r.rotation.x += laju * dt / r.position.y);

      w.position.set(p.x, p.y + (v.motor ? -0.02 : 0), p.z);
      w.rotation.y = v.g.rotation.y;
      anggota.forEach((a, i) => a.rotation.x = i < 2 ? -1.25 : -1);
      meter.textContent = `${Math.round(Math.abs(laju) * 3.6)} km/j`;

      // kamera mengekori dari belakang
      const dx = -Math.sin(v.g.rotation.y), dz = -Math.cos(v.g.rotation.y);
      let jauh = 2;
      while (jauh < 8 && !halang(p.x + dx * (jauh + 0.5), p.z + dz * (jauh + 0.5))) jauh += 0.5;
      camera.position.lerp(new THREE.Vector3(p.x + dx * jauh, p.y + 3.2, p.z + dz * jauh), Math.min(1, dt * 6));
      camera.lookAt(p.x, p.y + 1.2, p.z);
      if (pandu.kokpit) {
        const depanX = -dx, depanZ = -dz, t = p.y + (v.motor ? 1.55 : 1.3), undur = v.motor ? 0.1 : 0.25;
        camera.position.set(p.x - depanX * undur, t, p.z - depanZ * undur);
        camera.lookAt(p.x + depanX * 10, t - 0.6, p.z + depanZ * 10);
        w.visible = false;
      }
      v.g.children.forEach(c => c.visible = !(pandu.kokpit && !v.motor && c.position.y > 1.1));
      controls.target.copy(p);
      return true;
    }
  };
}
