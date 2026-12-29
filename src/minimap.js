import * as THREE from 'three';
import { keMeter, BANDARAYA } from './map.js';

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

  const sungai = elemen.filter(e => e.tags?.waterway === 'river' && e.geometry).map(e => e.geometry.map(keMeter));
  const mercu = [[2.193974, 102.249156], [2.194338, 102.249455], [2.192646, 102.249614], [2.191880, 102.250238], [2.190984, 102.247258]]
    .filter(() => BANDARAYA).map(([lat, lon]) => keMeter({ lat, lon }));
  const c = document.createElement('canvas');
  c.width = c.height = 600;
  document.body.appendChild(c);
  const padam = document.createElement('button');
  padam.textContent = 'Padam tujuan';
  padam.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);padding:10px 14px;border:0;border-radius:8px;background:#7a2e22;color:#fff;font:600 14px system-ui;z-index:7;display:none';
  document.body.appendChild(padam);
  let besar = false, pilihan = null, kunci = '', seterusnya = null, masa = 0, pemain = { x: 0, z: 0 };
  const gaya = () => {
    c.style.cssText = 'position:fixed;border:2px solid #fff8;background:#27402f;touch-action:none;' + (besar
      ? 'left:50%;top:50%;transform:translate(-50%,-50%);width:min(90vw,80vh);border-radius:12px;z-index:6'
      : 'left:12px;top:58px;width:min(150px,28vh);border-radius:50%;z-index:4');
    padam.style.display = besar ? 'block' : 'none';
  };
  gaya();
  const pandangan = () => besar ? { x: 0, z: 0, r: 620 } : { x: pemain.x, z: pemain.z, r: 160 };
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

  return function kemaskini(dt, p, camera, misi, tunjuk) {
    pemain = p;
    c.style.display = tunjuk ? 'block' : 'none';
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
    const g = c.getContext('2d'), v = pandangan(), s = 300 / v.r;
    const X = q => 300 + (q.x - v.x) * s, Y = q => 300 + (q.z - v.z) * s;
    const lukis = (t, warna, tebal) => {
      g.strokeStyle = warna; g.lineWidth = tebal; g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      t.forEach((q, i) => i ? g.lineTo(X(q), Y(q)) : g.moveTo(X(q), Y(q)));
      g.stroke();
    };
    g.clearRect(0, 0, 600, 600);
    sungai.forEach(t => lukis(t, '#5aa6c9', 30 * s));
    garisan.forEach(t => lukis(t, '#d9d4c7', (besar ? 6 : 8) * s));
    if (titik.length) lukis(titik, '#00d5ff', besar ? 9 : 18);
    const bulat = (q, warna, r) => { g.fillStyle = warna; g.beginPath(); g.arc(q.x, q.y, r, 0, 7); g.fill(); };
    // di luar pandangan, ikon diletakkan di tepi bulatan
    const tepi = q => {
      let x = X(q) - 300, y = Y(q) - 300;
      const d = Math.hypot(x, y), maks = 275;
      if (!besar && d > maks) { x *= maks / d; y *= maks / d; }
      return { x: 300 + x, y: 300 + y };
    };
    mercu.forEach(q => bulat(tepi(q), '#ffd36a', besar ? 9 : 16));
    if (tujuan) bulat(tepi(tujuan), '#00d5ff', besar ? 16 : 28);
    const a = camera.getWorldDirection(new THREE.Vector3());
    g.save();
    g.translate(X(p), Y(p));
    g.rotate(Math.atan2(a.x, -a.z));
    g.fillStyle = '#ff3b30';
    const k = besar ? 1 : 2;
    g.beginPath(); g.moveTo(0, -15 * k); g.lineTo(10 * k, 12 * k); g.lineTo(-10 * k, 12 * k); g.fill();
    g.restore();
    g.fillStyle = '#fff'; g.font = 'bold 52px sans-serif'; g.textAlign = 'center';
    g.fillText('U', 300, 55);
  };
}
