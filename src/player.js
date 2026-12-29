import * as THREE from 'three';
import { keMeter } from './map.js';
import { aras } from './bukit.js';
import { halangan } from './warisan.js';
import { diSungai } from './sungai.js';
import { pandu } from './pandu.js';
import { buatKenderaan } from './vehicles.js';

function dalam(x, z, t) {
  let d = false;
  for (let i = 0, j = t.length - 1; i < t.length; j = i++)
    if ((t[i].z > z) !== (t[j].z > z) && x < (t[j].x - t[i].x) * (z - t[i].z) / (t[j].z - t[i].z) + t[i].x) d = !d;
  return d;
}

function bahagian(geo, warna, x, y, induk) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: warna, roughness: 0.8 }));
  m.position.set(x, y, 0);
  m.castShadow = true;
  induk.add(m);
  return m;
}

function binaWatak() {
  const w = new THREE.Group();
  bahagian(new THREE.CapsuleGeometry(0.27, 0.45, 6, 12), 0x1f6f8b, 0, 1.2, w);
  bahagian(new THREE.SphereGeometry(0.19, 16, 12), 0xc68e65, 0, 1.78, w);
  bahagian(new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), 0x1d1712, 0, 1.82, w);
  const anggota = [[0x2b2f3a, -0.14, 0.88, 0.12], [0x2b2f3a, 0.14, 0.88, 0.12], [0xc68e65, -0.38, 1.45, 0.08], [0xc68e65, 0.38, 1.45, 0.08]]
    .map(([warna, x, y, r]) => {
      const sendi = new THREE.Group();
      sendi.position.set(x, y, 0);
      w.add(sendi);
      bahagian(new THREE.CapsuleGeometry(r, 0.6, 4, 8), warna, 0, -0.42, sendi);
      return sendi;
    });
  return { w, anggota };
}

function butang(teks, gaya) {
  const b = document.createElement('button');
  b.textContent = teks;
  b.style.cssText = 'position:fixed;padding:14px 18px;border:0;border-radius:8px;background:#7a2e22;color:#fff;font:600 15px system-ui;touch-action:none;' + gaya;
  document.body.appendChild(b);
  return b;
}

export function buatPemain(scene, elemen, camera, kanvas, controls) {
  const tapak = elemen.filter(e => e.tags?.building && e.geometry && !e.dibuang).map(e => e.geometry.map(keMeter)).concat(halangan);
  const halang = (x, z) => diSungai(x, z) || tapak.some(t => dalam(x, z, t));
  const { w, anggota } = binaWatak();
  // mula di jalan yang paling dekat dengan Stadthuys
  let mula = { x: 0, z: 0 }, min = Infinity;
  for (const e of elemen) if (e.tags?.highway && e.geometry) for (const p of e.geometry.map(keMeter)) {
    const d = Math.hypot(p.x, p.z);
    if (d < min && !halang(p.x, p.z)) { min = d; mula = p; }
  }
  w.position.set(mula.x, 0, mula.z);
  w.visible = false;
  scene.add(w);

  let vy = 0, tinggi = 0, aktif = false, lari = false, yaw = 0, pitch = 0.3, masa = 0, seret = null;
  const kekunci = new Set(), joy = { x: 0, y: 0, id: null };
  const mod = butang('Jalan kaki', 'top:12px;right:70px');
  const bLari = butang('Lari', 'right:24px;bottom:48px;display:none');
  const pad = document.createElement('div');
  pad.style.cssText = 'position:fixed;left:24px;bottom:32px;width:120px;height:120px;border-radius:50%;background:#0004;border:2px solid #fff9;display:none;touch-action:none';
  const bulat = document.createElement('div');
  bulat.style.cssText = 'position:absolute;left:38px;top:38px;width:44px;height:44px;border-radius:50%;background:#fff;pointer-events:none';
  pad.appendChild(bulat);
  document.body.appendChild(pad);

  const kenderaan = buatKenderaan({ scene, halang, camera, controls, mula, w, anggota, butang });

  mod.onclick = () => {
    aktif = !aktif;
    controls.enabled = !aktif;
    w.visible = aktif;
    mod.textContent = aktif ? 'Lihat peta' : 'Jalan kaki';
    pad.style.display = bLari.style.display = aktif ? 'block' : 'none';
    camera.near = aktif ? 0.3 : 2;
    camera.updateProjectionMatrix();
    if (!aktif) camera.position.copy(w.position).add(new THREE.Vector3(0, 120, 150));
    kenderaan.papar(aktif);
    mod.blur();
  };
  bLari.onclick = () => { lari = !lari; bLari.textContent = lari ? 'Berjalan' : 'Lari'; bLari.blur(); };

  const gerakPad = e => {
    const r = pad.getBoundingClientRect();
    let x = (e.clientX - r.left - 60) / 45, y = (e.clientY - r.top - 60) / 45;
    const p = Math.max(1, Math.hypot(x, y));
    joy.x = x / p; joy.y = -y / p;
    bulat.style.transform = `translate(${joy.x * 38}px,${-joy.y * 38}px)`;
  };
  const lepas = () => { joy.id = null; joy.x = joy.y = 0; bulat.style.transform = ''; };
  pad.onpointerdown = e => { joy.id = e.pointerId; pad.setPointerCapture(e.pointerId); gerakPad(e); };
  pad.onpointermove = e => { if (e.pointerId === joy.id) gerakPad(e); };
  pad.onpointerup = pad.onpointercancel = lepas;

  kanvas.addEventListener('pointerdown', e => { if (aktif) seret = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', e => {
    if (!aktif || e.pointerId !== seret?.id) return;
    yaw -= (e.clientX - seret.x) * 0.006;
    pitch = THREE.MathUtils.clamp(pitch + (e.clientY - seret.y) * 0.004, 0.05, 1.2);
    seret.x = e.clientX; seret.y = e.clientY;
  });
  addEventListener('pointerup', e => { if (e.pointerId === seret?.id) seret = null; });
  addEventListener('keydown', e => kekunci.add(e.code));
  addEventListener('keyup', e => kekunci.delete(e.code));
  addEventListener('blur', () => kekunci.clear());

  const tekan = (...k) => k.some(c => kekunci.has(c)) ? 1 : 0;

  function kemaskini(dt) {
    if (!aktif) return false;
    const mx = joy.x + tekan('KeyD', 'ArrowRight') - tekan('KeyA', 'ArrowLeft');
    const my = joy.y + tekan('KeyW', 'ArrowUp') - tekan('KeyS', 'ArrowDown');
    if (kenderaan.kemaskini(dt, mx, my)) {
      bLari.style.display = 'none';
      pad.style.display = pandu.butang ? 'none' : 'block';
      return true;
    }
    bLari.style.display = pad.style.display = 'block';
    if (kekunci.has('Space') && tinggi === 0) vy = 4.5;
    vy -= 12 * dt;
    tinggi = Math.max(0, tinggi + vy * dt);
    if (tinggi === 0) vy = 0;
    w.position.y = aras(w.position.x, w.position.z) + tinggi;
    const kuat = Math.min(1, Math.hypot(mx, my));
    if (kuat > 0.1) {
      const laju = (lari || tekan('ShiftLeft', 'ShiftRight') ? 8 : 3) * kuat;
      const a = Math.atan2(-mx, my) + yaw;
      const dx = -Math.sin(a) * laju * dt, dz = -Math.cos(a) * laju * dt;
      // gelongsor di tepi dinding
      const kini = aras(w.position.x, w.position.z);
      if (!halang(w.position.x + dx, w.position.z) && aras(w.position.x + dx, w.position.z) - kini < 0.6) w.position.x += dx;
      if (!halang(w.position.x, w.position.z + dz) && aras(w.position.x, w.position.z + dz) - kini < 0.6) w.position.z += dz;
      w.rotation.y = Math.atan2(dx, dz);
      masa += dt * laju * 2.2;
    }
    const ayun = kuat > 0.1 ? Math.sin(masa) * 0.7 : 0;
    anggota.forEach((s, i) => { s.rotation.x = (i === 0 || i === 3) ? ayun : -ayun; });

    // kamera orang ketiga, dirapatkan jika terhalang bangunan
    const kepala = w.position.clone().setY(w.position.y + 1.7);
    const arah = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    let jauh = 1;
    while (jauh < 7 && !halang(kepala.x + arah.x * (jauh + 0.5), kepala.z + arah.z * (jauh + 0.5))) jauh += 0.5;
    camera.position.copy(kepala).addScaledVector(arah, jauh);
    camera.lookAt(kepala);
    controls.target.copy(w.position).setY(0);
    return true;
  }
  try {
    const s = JSON.parse(localStorage.getItem('melaka-simpan' + location.search));
    if (s && !halang(s.x, s.z)) w.position.set(s.x, 0, s.z);
  } catch {}
  kemaskini.w = w;
  kemaskini.aktif = () => aktif;
  return kemaskini;
}
