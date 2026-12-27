import * as THREE from 'three';
import { keMeter } from './map.js';

const KERJA = [
  { nama: 'Kak Ros', baju: 0xd9534f, tugas: 'Hantar nasi lemak ke', upah: 8 },
  { nama: 'Uncle Lim', baju: 0xe8b23a, tugas: 'Hantar bungkusan ke', upah: 12 },
  { nama: 'Encik Kumar', baju: 0x7b4fa3, tugas: 'Bawa saya ke', upah: 15, teksi: true },
  { nama: 'Cik Aina', baju: 0x2f9e6e, tugas: 'Lawat tempat pelancong di', upah: 10, lawat: true }
];

function orang(baju) {
  const g = new THREE.Group();
  const tambah = (geo, warna, x, y) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: warna }));
    m.position.set(x, y, 0);
    m.castShadow = true;
    g.add(m);
  };
  tambah(new THREE.CapsuleGeometry(0.27, 0.45, 4, 10), baju, 0, 1.2);
  tambah(new THREE.SphereGeometry(0.19, 12, 10), 0xc68e65, 0, 1.78);
  for (const x of [-0.14, 0.14]) tambah(new THREE.CapsuleGeometry(0.11, 0.6, 4, 8), 0x2b2f3a, x, 0.45);
  return g;
}

function elemenUI(tag, gaya) {
  const e = document.createElement(tag);
  e.style.cssText = 'position:fixed;border:0;border-radius:8px;background:#7a2e22;color:#fff;font:600 14px system-ui;padding:10px 14px;display:none;' + gaya;
  document.body.appendChild(e);
  return e;
}

export function buatMisi(scene, elemen) {
  const jalan = elemen.filter(e => e.tags?.highway && e.tags.name && e.geometry)
    .map(e => ({ nama: e.tags.name, t: e.geometry.map(keMeter) }));
  const titik = jalan.flatMap(j => j.t.map(p => ({ ...p, nama: j.nama })));
  const jauhDari = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const pilih = s => s[Math.floor(Math.random() * s.length)];

  // pemberi misi berdekatan titik mula
  const pemberi = [];
  const calon = [...titik].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  for (const k of KERJA) {
    const p = calon.find(c => pemberi.every(q => jauhDari(c, q.p) > 18));
    if (!p) break;
    const g = orang(k.baju);
    g.position.set(p.x, 0, p.z);
    const tanda = new THREE.Mesh(new THREE.OctahedronGeometry(0.25), new THREE.MeshBasicMaterial({ color: 0xffd21f }));
    tanda.position.y = 2.5;
    g.add(tanda);
    scene.add(g);
    pemberi.push({ ...k, p, g, tanda });
  }

  // pejalan kaki yang berjalan ulang-alik
  const pejalan = [];
  const panjang = jalan.filter(j => j.t.length > 1 && jauhDari(j.t[0], j.t[1]) > 10);
  for (let i = 0; i < Math.min(30, panjang.length); i++) {
    const [a, b] = pilih(panjang).t;
    const g = orang(pilih([0x4466aa, 0xaa5544, 0x558855, 0xdddddd]));
    scene.add(g);
    pejalan.push({ g, a, b, s: Math.random() * 2, d: jauhDari(a, b) });
  }

  const suar = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 30, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd21f, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
  suar.visible = false;
  scene.add(suar);

  let wang = 0, misi = null, dekat = null, aktif = false, mesej = '', masaMesej = 0;
  try { wang = Number(localStorage.getItem('melaka-wang')) || 0; } catch {}
  const panel = elemenUI('div', 'top:60px;left:12px;max-width:260px');
  const cakap = elemenUI('button', 'right:24px;bottom:176px');

  function ambil() {
    if (!aktif || !dekat || misi) return;
    let pilihan = titik.filter(t => jauhDari(t, dekat.p) > 80 && jauhDari(t, dekat.p) < 350);
    if (dekat.lawat) {
      const khas = pilihan.filter(t => /Hang Jebat|Gereja|Kota|Merdeka/i.test(t.nama));
      if (khas.length) pilihan = khas;
    }
    if (!pilihan.length) return;
    misi = { ...dekat, ke: pilih(pilihan) };
    dekat.g.visible = !dekat.teksi;
    suar.position.set(misi.ke.x, 15, misi.ke.z);
    suar.visible = true;
  }
  cakap.onclick = () => { ambil(); cakap.blur(); };
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat) ambil(); });

  return function kemaskini(dt, pemain, camera, hidup) {
    aktif = hidup;
    for (const n of pejalan) {
      n.s = (n.s + dt * 1.3 / n.d) % 2;
      const u = n.s < 1 ? n.s : 2 - n.s, arah = n.s < 1 ? 1 : -1;
      n.g.position.set(n.a.x + (n.b.x - n.a.x) * u, 0, n.a.z + (n.b.z - n.a.z) * u);
      n.g.rotation.y = Math.atan2((n.b.x - n.a.x) * arah, (n.b.z - n.a.z) * arah);
    }
    pemberi.forEach(q => { q.tanda.rotation.y += dt * 2; });
    panel.style.display = aktif ? 'block' : 'none';
    dekat = !misi && pemberi.find(q => jauhDari(q.p, pemain) < 4);
    cakap.style.display = aktif && dekat ? 'block' : 'none';
    if (dekat) cakap.textContent = `Cakap dengan ${dekat.nama}`;
    masaMesej -= dt;

    if (misi) {
      const d = jauhDari(misi.ke, pemain);
      const arah = camera.getWorldDirection(new THREE.Vector3());
      const sudut = Math.atan2(misi.ke.x - pemain.x, -(misi.ke.z - pemain.z)) - Math.atan2(arah.x, -arah.z);
      panel.innerHTML = '';
      const anak = document.createElement('span');
      anak.textContent = '⬆';
      anak.style.cssText = `display:inline-block;font-size:22px;margin-right:8px;transform:rotate(${sudut}rad)`;
      panel.append(anak, `${misi.tugas} ${misi.ke.nama} (${Math.round(d)} m)`);
      if (aktif && d < 5) {
        wang += misi.upah;
        try { localStorage.setItem('melaka-wang', wang); } catch {}
        mesej = `Siap! Awak dapat RM${misi.upah}`;
        masaMesej = 4;
        pemberi.forEach(q => q.g.visible = true);
        misi = null;
        suar.visible = false;
      }
    } else {
      panel.textContent = masaMesej > 0 ? mesej : `RM${wang} | Cari orang bertanda kuning`;
    }
  };
}
