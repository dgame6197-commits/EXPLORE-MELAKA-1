// Butang memandu untuk telefon, meter kelajuan dan kamera kokpit
export const pandu = { naik: null, laju: 0, kokpit: false, butang: false };
const sentuh = matchMedia('(pointer: coarse)').matches;

function buat(tag, teks, gaya) {
  const e = document.createElement(tag);
  e.textContent = teks;
  e.style.cssText = 'position:fixed;z-index:3;display:none;border:0;border-radius:14px;background:#7a2e22dd;color:#fff;font:800 18px system-ui;touch-action:none;user-select:none;' + gaya;
  document.body.appendChild(e);
  return e;
}
function tekan(e, kod) {
  const hantar = jenis => dispatchEvent(new KeyboardEvent(jenis, { code: kod }));
  e.onpointerdown = ev => { e.setPointerCapture(ev.pointerId); hantar('keydown'); };
  e.onpointerup = e.onpointercancel = () => hantar('keyup');
  e.oncontextmenu = ev => ev.preventDefault();
  return e;
}
const L = 'width:70px;height:70px;bottom:28px;';
const butang = [
  tekan(buat('button', '◀', L + 'left:16px'), 'KeyA'), tekan(buat('button', '▶', L + 'left:96px'), 'KeyD'),
  tekan(buat('button', 'BREK', L + 'right:96px'), 'KeyS'), tekan(buat('button', 'GAS', L + 'right:16px;height:96px'), 'KeyW')
];
const kamera = buat('button', '🎥 Kokpit', 'right:16px;bottom:196px;padding:10px 12px;font-size:13px');
const meter = buat('canvas', '', 'left:50%;bottom:10px;transform:translateX(-50%);width:110px;height:110px;background:none');
meter.width = meter.height = 220;
const stereng = buat('div', '', 'left:50%;bottom:-90px;transform:translateX(-50%);width:200px;height:200px;border:18px solid #151515;border-radius:50%;background:none;pointer-events:none;z-index:2');
const tukar = () => { if (pandu.naik) pandu.kokpit = !pandu.kokpit; };
kamera.onclick = () => { tukar(); kamera.blur(); };
addEventListener('keydown', e => { if (e.code === 'KeyC' && !e.repeat) tukar(); });

setInterval(() => {
  const naik = !!pandu.naik && pandu.tampak;
  pandu.butang = sentuh;
  butang.forEach(b => b.style.display = naik && sentuh ? 'block' : 'none');
  kamera.style.display = meter.style.display = naik ? 'block' : 'none';
  stereng.style.display = naik && pandu.kokpit ? 'block' : 'none';
  kamera.textContent = pandu.kokpit ? '🎥 Luar' : '🎥 Kokpit';
  if (!naik) return;
  meter.style.left = pandu.kokpit ? '32%' : '50%';
  const g = meter.getContext('2d'), v = Math.round(Math.abs(pandu.laju) * 3.6), a = Math.PI * (0.75 + 1.5 * Math.min(v, 120) / 120);
  g.clearRect(0, 0, 220, 220);
  g.fillStyle = '#111d'; g.beginPath(); g.arc(110, 110, 105, 0, 7); g.fill();
  g.lineWidth = 10; g.strokeStyle = '#ffd36a'; g.beginPath(); g.arc(110, 110, 88, Math.PI * 0.75, a); g.stroke();
  g.strokeStyle = '#ff3b30'; g.lineWidth = 6; g.beginPath(); g.moveTo(110, 110); g.lineTo(110 + 75 * Math.cos(a), 110 + 75 * Math.sin(a)); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 44px system-ui'; g.fillText(v, 110, 168);
  g.font = '20px system-ui'; g.fillText('km/j', 110, 192);
}, 100);
