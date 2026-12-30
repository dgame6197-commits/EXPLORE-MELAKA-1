import * as THREE from 'three';
import { keMeter, BANDARAYA, SEPARUH } from './map.js';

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
  let besar = false, pilihan = null, kunci = '', seterusnya = null, masa = 0, pemain = { x: 0, z: 0 };
  const lihat = { x: 0, z: 0, r: 350 };
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:7;gap:6px;display:none;white-space:nowrap';
  document.body.appendChild(bar);
  const butang = (teks, buat) => {
    const b = document.createElement('button');
    b.textContent = teks;
    b.style.cssText = 'padding:11px 14px;border:0;border-radius:8px;background:#7a2e22;color:#fff;font:700 15px system-ui';
    b.onclick = () => { buat(); masa = 0; b.blur(); };
    bar.appendChild(b);
  };
  const gaya = () => {
    c.style.cssText = 'position:fixed;border:2px solid #fff8;background:#27402f;touch-action:none;' + (besar
      ? 'left:50%;top:47%;transform:translate(-50%,-50%);width:min(94vw,80vh);border-radius:12px;z-index:6'
      : 'left:12px;top:58px;width:min(150px,28vh);border-radius:50%;z-index:4');
    bar.style.display = besar ? 'flex' : 'none';
  };
  gaya();
  const zum = f => lihat.r = THREE.MathUtils.clamp(lihat.r * f, 60, SEPARUH);
  butang('+', () => zum(0.7));
  butang('−', () => zum(1.4));
  butang('◎ Saya', () => Object.assign(lihat, { x: pemain.x, z: pemain.z }));
  butang('Buang pin', () => pilihan = null);
  butang('✕', () => { besar = false; gaya(); });
  const pandangan = () => besar ? lihat : { x: pemain.x, z: pemain.z, r: 160 };
  const jari = new Map();
  let gerak = 0;
  c.addEventListener('pointerdown', e => {
    c.setPointerCapture(e.pointerId);
    if (!jari.size) gerak = 0;
    jari.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  c.addEventListener('pointermove', e => {
    const lama = jari.get(e.pointerId);
    if (!lama || !besar) return;
    const skala = 2 * lihat.r / c.getBoundingClientRect().width;
    const lain = [...jari].find(([id]) => id !== e.pointerId)?.[1];
    if (lain) { // cubit untuk zum
      zum(Math.hypot(lama.x - lain.x, lama.y - lain.y) / (Math.hypot(e.clientX - lain.x, e.clientY - lain.y) || 1));
      gerak = 99;
    } else {
      lihat.x -= (e.clientX - lama.x) * skala;
      lihat.z -= (e.clientY - lama.y) * skala;
      gerak += Math.abs(e.clientX - lama.x) + Math.abs(e.clientY - lama.y);
    }
    jari.set(e.pointerId, { x: e.clientX, y: e.clientY });
    masa = 0;
  });
  c.addEventListener('pointerup', e => {
    if (!jari.delete(e.pointerId) || jari.size) return;
    if (!besar) { besar = true; Object.assign(lihat, { x: pemain.x, z: pemain.z, r: 350 }); gaya(); }
    else if (gerak < 10) { // ketik: letak pin
      const k = c.getBoundingClientRect();
      pilihan = { x: lihat.x + ((e.clientX - k.left) / k.width * 2 - 1) * lihat.r, z: lihat.z + ((e.clientY - k.top) / k.height * 2 - 1) * lihat.r };
    }
    masa = 0;
  });
  c.addEventListener('pointercancel', e => jari.delete(e.pointerId));
  c.addEventListener('wheel', e => { e.preventDefault(); zum(e.deltaY > 0 ? 1.15 : 0.87); masa = 0; }, { passive: false });

  return function kemaskini(dt, p, camera, misi, tunjuk) {
    pemain = p;
    c.style.display = tunjuk ? 'block' : 'none';
    if (!tunjuk) { besar = false; gaya(); c.style.display = 'none'; return; }
    masa -= dt;
    if (masa > 0) return;
    masa = besar ? 0.05 : 0.2;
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
    if (pilihan) {
      const q = tepi(pilihan);
      g.font = `${besar ? 46 : 70}px sans-serif`; g.textAlign = 'center';
      g.fillText('📍', q.x, q.y);
    }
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
