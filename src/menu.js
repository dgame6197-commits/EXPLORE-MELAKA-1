import * as THREE from 'three';
import { tambahKesan } from './kesan.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const PRESET = {
  LOW: { kesan: false, bayang: 0, tekstur: 1, jarak: 500, aa: false, ao: false, skala: 0.75 },
  MEDIUM: { kesan: true, bayang: 1024, tekstur: 2, jarak: 900, aa: false, ao: false, skala: 1 },
  HIGH: { kesan: true, bayang: 2048, tekstur: 4, jarak: 1500, aa: true, ao: false, skala: 1.25 },
  ULTRA: { kesan: true, bayang: 4096, tekstur: 16, jarak: 2500, aa: true, ao: true, skala: 1.5 }
};
const ASAL = { depan: 'KeyW', belakang: 'KeyS', kiri: 'KeyA', kanan: 'KeyD', lompat: 'Space', lari: 'ShiftLeft', interaksi: 'KeyE' };
const sentuh = matchMedia('(pointer: coarse)').matches;

export const tetapan = { preset: sentuh ? 'LOW' : 'HIGH', ...PRESET[sentuh ? 'LOW' : 'HIGH'], kunci: { ...ASAL }, butang: sentuh };
try { Object.assign(tetapan, JSON.parse(localStorage.getItem('melaka-tetapan'))); } catch {}
const simpan = () => { try { localStorage.setItem('melaka-tetapan', JSON.stringify(tetapan)); } catch {} };

export const keadaan = { pause: false };

export function buatMenu({ renderer, scene, camera, matahari, pemain }) {
  let composer = null, menunggu = null, kemas = null;
  function grafik() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * tetapan.skala);
    renderer.setSize(innerWidth, innerHeight);
    matahari.castShadow = tetapan.bayang > 0;
    if (tetapan.bayang) {
      const saiz = Math.min(tetapan.bayang, renderer.capabilities.maxTextureSize);
      matahari.shadow.mapSize.set(saiz, saiz);
      matahari.shadow.map?.dispose();
      matahari.shadow.map = null;
    }
    camera.far = tetapan.jarak * 1.2;
    camera.updateProjectionMatrix();
    scene.fog.near = tetapan.jarak * 0.4;
    scene.fog.far = tetapan.jarak;
    scene.traverse(o => {
      const map = o.material?.map;
      if (map) { map.anisotropy = tetapan.tekstur; map.needsUpdate = true; }
    });
    composer?.dispose();
    composer = null;
    kemas = null;
    if (tetapan.ao || tetapan.kesan) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      if (tetapan.ao) composer.addPass(new GTAOPass(scene, camera, innerWidth, innerHeight));
      if (tetapan.kesan) kemas = tambahKesan(composer, camera, matahari);
      composer.addPass(new OutputPass());
    }
  }

  // kawalan pilihan pemain diterjemah kepada kekunci asal game
  for (const jenis of ['keydown', 'keyup']) addEventListener(jenis, e => {
    if (!e.isTrusted) return;
    if (menunggu && jenis === 'keydown') {
      e.stopImmediatePropagation();
      if (e.code !== 'Escape') tetapan.kunci[menunggu] = e.code;
      menunggu = null; simpan(); halaman('controls');
      return;
    }
    if (e.code === 'Escape') { if (jenis === 'keydown') pause(!keadaan.pause); return; }
    if (keadaan.pause) { e.stopImmediatePropagation(); return; }
    const aksi = Object.keys(ASAL).find(a => tetapan.kunci[a] === e.code);
    if (aksi && ASAL[aksi] !== e.code) {
      e.stopImmediatePropagation();
      dispatchEvent(new KeyboardEvent(jenis, { code: ASAL[aksi], repeat: e.repeat }));
    }
  }, true);

  const css = document.createElement('style');
  css.textContent = `.pm{position:fixed;inset:0;z-index:10;display:none;align-items:center;justify-content:center;background:#000a}
.pm>div{width:min(320px,90vw);max-height:92vh;overflow:auto;padding:18px;border-radius:18px;background:#1b1412;color:#fff;font:14px system-ui;animation:masuk .2s}
.pm button{display:block;width:100%;margin:7px 0;padding:11px;border:0;border-radius:10px;background:#7a2e22;color:#fff;font:600 14px system-ui}
.pm button.pilih{background:#d9822b}@keyframes masuk{from{opacity:0;transform:scale(.92)}}`;
  document.head.appendChild(css);
  const lapisan = document.createElement('div'); lapisan.className = 'pm';
  const kad = document.createElement('div');
  lapisan.appendChild(kad);
  document.body.appendChild(lapisan);

  const tambah = (teks, buat, pilih) => {
    const b = document.createElement(buat ? 'button' : 'p');
    b.textContent = teks;
    if (buat) b.onclick = buat;
    if (pilih) b.className = 'pilih';
    kad.appendChild(b);
  };
  const ubah = (k, v) => { tetapan[k] = v; tetapan.preset = 'CUSTOM'; simpan(); grafik(); halaman('graphics'); };
  const pusing = (k, senarai) => senarai[(senarai.indexOf(tetapan[k]) + 1) % senarai.length];

  function simpanGame() {
    const p = pemain.w.position;
    try { localStorage.setItem('melaka-simpan' + location.search, JSON.stringify({ x: p.x, z: p.z })); return true; } catch { return false; }
  }

  function halaman(nama) {
    kad.innerHTML = '';
    if (nama === 'utama') {
      tambah('⏸ PAUSE');
      tambah('▶ RESUME GAME', () => pause(false));
      tambah('⚙ SETTINGS', () => halaman('settings'));
      tambah('🎮 CONTROLS', () => halaman('controls'));
      tambah('🖥 GRAPHICS', () => halaman('graphics'));
      tambah('💾 SAVE GAME', () => tambah(simpanGame() ? 'Kedudukan disimpan.' : 'Gagal simpan.'));
      tambah('🏠 MAIN MENU', () => { simpanGame(); location.reload(); });
      return;
    }
    if (nama === 'settings') {
      tambah('SETTINGS');
      tambah(`Butang sentuh: ${tetapan.butang ? 'ON' : 'OFF'}`, () => { tetapan.butang = !tetapan.butang; simpan(); halaman('settings'); });
      tambah('Set semula semua tetapan', () => { try { localStorage.removeItem('melaka-tetapan'); } catch {} location.reload(); });
    } else if (nama === 'controls') {
      tambah('CONTROLS: tekan untuk tukar kekunci. ESC = pause. SPACE = lompat / brek tangan.');
      for (const a of Object.keys(ASAL)) tambah(`${a}: ${menunggu === a ? 'tekan kekunci…' : tetapan.kunci[a]}`, () => { menunggu = a; halaman('controls'); });
    } else {
      tambah('GRAPHICS');
      for (const n of Object.keys(PRESET)) tambah(n, () => {
        const aa = tetapan.aa;
        Object.assign(tetapan, PRESET[n], { preset: n }); simpan();
        if (aa !== tetapan.aa) { simpanGame(); location.reload(); } else { grafik(); halaman('graphics'); }
      }, tetapan.preset === n);
      tambah(`Shadow Quality: ${tetapan.bayang || 'OFF'}`, () => ubah('bayang', pusing('bayang', [0, 1024, 2048, 4096])));
      tambah(`Texture Quality: ${tetapan.tekstur}x`, () => ubah('tekstur', pusing('tekstur', [1, 2, 4, 16])));
      tambah(`View Distance: ${tetapan.jarak} m`, () => ubah('jarak', pusing('jarak', [500, 900, 1500, 2500])));
      tambah(`Resolution Scale: ${tetapan.skala}`, () => ubah('skala', pusing('skala', [0.75, 1, 1.25, 1.5])));
      tambah(`Kesan Sinematik: ${tetapan.kesan ? 'ON' : 'OFF'}`, () => ubah('kesan', !tetapan.kesan));
      tambah(`Ambient Occlusion: ${tetapan.ao ? 'ON' : 'OFF'}`, () => ubah('ao', !tetapan.ao));
      tambah(`Anti-Aliasing: ${tetapan.aa ? 'ON' : 'OFF'} (muat semula)`, () => { tetapan.aa = !tetapan.aa; simpan(); simpanGame(); location.reload(); });
    }
    tambah('← Kembali', () => halaman('utama'));
  }

  function pause(ya) {
    keadaan.pause = ya;
    menunggu = null;
    dispatchEvent(new Event('blur')); // lepaskan semua kekunci
    lapisan.style.display = ya ? 'flex' : 'none';
    if (ya) halaman('utama');
  }

  const butang = (teks, gaya, kod) => {
    const b = document.createElement('button');
    b.textContent = teks;
    b.style.cssText = 'position:fixed;border:0;border-radius:10px;padding:12px 15px;background:#7a2e22;color:#fff;font:700 15px system-ui;touch-action:none;' + gaya;
    document.body.appendChild(b);
    if (kod) {
      const hantar = jenis => dispatchEvent(new KeyboardEvent(jenis, { code: kod }));
      b.onpointerdown = () => hantar('keydown');
      b.onpointerup = b.onpointercancel = b.onpointerleave = () => hantar('keyup');
    }
    return b;
  };
  butang('Ⅱ', 'top:12px;right:12px').onclick = () => pause(true);
  const lompat = butang('Lompat', 'right:108px;bottom:48px', 'Space');
  const minyak = butang('Minyak', 'right:108px;bottom:112px', 'KeyW');
  addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  setInterval(() => {
    const naik = [...document.querySelectorAll('button')].some(b => b.textContent === 'Turun' && b.style.display !== 'none');
    const jalan = pemain.aktif();
    lompat.textContent = naik ? 'Brek' : 'Lompat';
    lompat.style.display = tetapan.butang && jalan && !naik ? 'block' : 'none';
    minyak.style.display = false ? 'block' : 'none';
  }, 200);

  grafik();
  addEventListener('resize', grafik);
  return () => composer ? (kemas?.(), composer.render()) : renderer.render(scene, camera);
}
