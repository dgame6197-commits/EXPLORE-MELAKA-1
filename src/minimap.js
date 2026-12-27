import * as THREE from 'three';
import { keMeter } from './map.js';

export function buatMinimap(scene, elemen) {
  // rangkaian jalan untuk mencari laluan
  const nod = new Map(), garisan = [];
  for (const e of elemen) {
    if (!e.tags?.highway || !e.geometry) continue;
    const t = e.geometry.map(keMeter);
    garisan.push(t);
    t.forEach((p, i) => {
      if (!nod.has(e.nodes[i])) nod.set(e.nodes[i], { ...p, jiran: [] });
      if (!i) return;
      const a = nod.get(e.nodes[i - 1]), b = nod.get(e.nodes[i]);
      a.jiran.push(b); b.jiran.push(a);
    });
  }
  // simpan rangkaian terbesar sahaja supaya laluan sentiasa bersambung
  const dilawat = new Set();
  let utama = [];
  for (const mula of nod.values()) {
    if (dilawat.has(mula)) continue;
    const kumpulan = [mula];
    dilawat.add(mula);
    for (const n of kumpulan) for (const j of n.jiran) if (!dilawat.has(j)) { dilawat.add(j); kumpulan.push(j); }
    if (kumpulan.length > utama.length) utama = kumpulan;
  }
  const dekat = p => utama.reduce((a, b) => Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a);
  const arahKe = tujuan => {
    const akhir = dekat(tujuan), jarak = new Map([[akhir, 0]]), seterusnya = new Map(), giliran = [akhir];
    for (let i = 0; i < giliran.length; i++) {
      const n = giliran[i];
      for (const j of n.jiran) {
        const d = jarak.get(n) + Math.hypot(j.x - n.x, j.z - n.z);
        if (d < (jarak.get(j) ?? Infinity)) { jarak.set(j, d); seterusnya.set(j, n); giliran.push(j); }
      }
    }
    return seterusnya;
  };

  const c = document.createElement('canvas');
  c.width = c.height = 600;
  document.body.appendChild(c);
  const padam = document.createElement('button');
  padam.textContent = 'Padam tujuan';
  padam.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);padding:10px 14px;border:0;border-radius:8px;background:#7a2e22;color:#fff;font:600 14px system-ui;z-index:7;display:none';
  document.body.appendChild(padam);
  let besar = false, pilihan = null, kunci = '', seterusnya = null, masa = 0, pemain = { x: 0, z: 0 };
  const gaya = () => {
    c.style.cssText = 'position:fixed;left:50%;border:3px solid #7a2e22;background:#dfe8d0;touch-action:none;' + (besar
      ? 'top:50%;transform:translate(-50%,-50%);width:min(90vw,80vh);border-radius:12px;z-index:6'
      : 'top:8px;transform:translateX(-50%);width:min(150px,28vh);border-radius:50%;z-index:4');
    padam.style.display = besar ? 'block' : 'none';
  };
  gaya();
  const pandangan = () => besar ? { x: 0, z: 0, r: 620 } : { x: pemain.x, z: pemain.z, r: 180 };
  c.addEventListener('pointerdown', e => {
    if (!besar) besar = true;
    else {
      const k = c.getBoundingClientRect(), v = pandangan();
      pilihan = { x: v.x + ((e.clientX - k.left) / k.width * 2 - 1) * v.r, z: v.z + ((e.clientY - k.top) / k.height * 2 - 1) * v.r };
      besar = false;
    }
    gaya(); masa = 0;
  });
  padam.onclick = () => { pilihan = null; besar = false; gaya(); masa = 0; };

  const laluan = new THREE.Group();
  scene.add(laluan);
  const biru = new THREE.MeshBasicMaterial({ color: 0x1677ff });
  const kotak = new THREE.BoxGeometry(1, 0.1, 1);

  return function kemaskini(dt, p, camera, misi, tunjuk) {
    pemain = p;
    c.style.display = tunjuk ? 'block' : 'none';
    laluan.visible = tunjuk;
    if (!tunjuk) { besar = false; gaya(); c.style.display = 'none'; return; }
    masa -= dt;
    if (masa > 0) return;
    masa = 0.2;
    if (pilihan && Math.hypot(pilihan.x - p.x, pilihan.z - p.z) < 12) pilihan = null;
    const tujuan = pilihan || misi;
    const baru = tujuan ? `${Math.round(tujuan.x / 5)},${Math.round(tujuan.z / 5)}` : '';
    if (baru !== kunci) { kunci = baru; seterusnya = tujuan && arahKe(tujuan); }
    const titik = [];
    if (tujuan) {
      titik.push(p);
      for (let n = dekat(p); n; n = seterusnya.get(n)) titik.push(n);
      titik.push(tujuan);
    }
    laluan.clear();
    for (let i = 1; i < titik.length; i++) {
      const a = titik[i - 1], b = titik[i], d = Math.hypot(b.x - a.x, b.z - a.z);
      const m = new THREE.Mesh(kotak, biru);
      m.position.set((a.x + b.x) / 2, 0.6, (a.z + b.z) / 2);
      m.scale.set(0.8, 1, d);
      m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      laluan.add(m);
    }

    const g = c.getContext('2d'), v = pandangan(), s = 300 / v.r;
    const X = q => 300 + (q.x - v.x) * s, Y = q => 300 + (q.z - v.z) * s;
    const lukis = (t, warna, tebal) => {
      g.strokeStyle = warna; g.lineWidth = tebal; g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      t.forEach((q, i) => i ? g.lineTo(X(q), Y(q)) : g.moveTo(X(q), Y(q)));
      g.stroke();
    };
    g.clearRect(0, 0, 600, 600);
    garisan.forEach(t => lukis(t, '#666', besar ? 4 : 14));
    if (titik.length) lukis(titik, '#1677ff', besar ? 9 : 18);
    const bulat = (q, warna, r) => { g.fillStyle = warna; g.beginPath(); g.arc(X(q), Y(q), r, 0, 7); g.fill(); };
    if (tujuan) bulat(tujuan, '#ffb400', besar ? 14 : 24);
    const a = camera.getWorldDirection(new THREE.Vector3());
    lukis([p, { x: p.x + a.x * 28 / s, z: p.z + a.z * 28 / s }], '#c01822', 8);
    bulat(p, '#c01822', besar ? 12 : 20);
  };
}
