import * as THREE from 'three';
import { keMeter, BANDARAYA } from './map.js';

const KERJA = [
  { nama: 'Kak Ros', label: 'Hantar makanan', baju: 0xd9534f, tugas: 'Hantar nasi lemak ke', upah: 8 },
  { nama: 'Uncle Lim', label: 'Hantar bungkusan', baju: 0xe8b23a, tugas: 'Hantar bungkusan ke', upah: 12 },
  { nama: 'Encik Kumar', label: 'Hantar penumpang', baju: 0x7b4fa3, tugas: 'Bawa saya ke', upah: 15, teksi: true },
  { nama: 'Cik Aina', label: 'Pelancongan', baju: 0x2f9e6e, tugas: 'Lawat tempat pelancong di', upah: 10, lawat: true },
  { nama: 'Pak Hassan', label: 'Kumpul cop', baju: 0x1b2a55, tugas: 'Ambil cop di', upah: 30, cop: true }
];

// Bangunan terkenal; kedudukan diambil terus daripada OpenStreetMap
const TEMPAT = [
  ['Stadthuys', /stadthuys/i],
  ['Christ Church', /christ church/i],
  ['A Famosa', /famosa|santiago/i],
  ['Menara Taming Sari', /taming sari/i],
  ['Gereja St. Paul', /st\.? ?paul/i],
  ['Muzium Samudera', /samudera|maritime/i]
];

async function cariTempat() {
  if (!BANDARAYA) return []; // cop hanya di Bandaraya buat masa ini
  try {
    const q = '[out:json][timeout:25];nwr(2.1900,102.2440,2.1990,102.2540)[name~"stadthuys|christ church|famosa|santiago|taming sari|paul|samudera|maritime",i];out geom;';
    const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }) });
    const { elements } = await res.json();
    return TEMPAT.flatMap(([nama, corak]) => {
      const sesuai = elements.filter(x => corak.test(x.tags?.name || '') && !x.tags.highway);
      const e = sesuai.find(x => x.tags.tourism || x.tags.historic || x.tags.building) || sesuai[0];
      if (!e) return [];
      const b = e.bounds || { minlat: e.lat, maxlat: e.lat, minlon: e.lon, maxlon: e.lon };
      if (b.minlat === undefined) return [];
      const a = keMeter({ lat: b.maxlat, lon: b.minlon }), c = keMeter({ lat: b.minlat, lon: b.maxlon });
      return [{ nama, x: (a.x + c.x) / 2, z: (a.z + c.z) / 2, lebar: (c.x - a.x) / 2, dalam: (c.z - a.z) / 2 }];
    });
  } catch { return []; }
}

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
  const panel = elemenUI('div', 'top:58px;left:calc(min(150px,28vh) + 28px);max-width:220px');
  const cakap = elemenUI('button', 'right:24px;bottom:176px');

  let posisi = { x: 0, z: 0 }, tempat = [], cop = [];
  try { cop = JSON.parse(localStorage.getItem('melaka-cop')) || []; } catch {}
  cariTempat().then(t => { tempat = t; });
  const belum = () => tempat.filter(t => !cop.includes(t.nama)).sort((a, b) => jauhDari(a, posisi) - jauhDari(b, posisi));
  const letakSuar = p => { suar.position.set(p.x, 15, p.z); suar.visible = true; };
  const antara = (p, a, b) => titik.filter(t => jauhDari(t, p) > a && jauhDari(t, p) < b);

  function tamat() {
    misi = null;
    suar.visible = false;
    pemberi.forEach(q => q.g.visible = true);
  }

  // dari = orang yang memberi kerja; kosong jika dipilih melalui telefon
  function mulaKerja(k, dari) {
    tamat();
    if (k.cop) {
      if (!tempat.length) { mesej = 'Peta tempat belum siap. Cuba lagi sebentar.'; masaMesej = 4; return; }
      if (!belum().length) cop = []; // semua sudah dikumpul, mula semula
      misi = { ...k, ke: belum()[0] };
      letakSuar(misi.ke);
      return;
    }
    const asal = dari ? dari.p : posisi;
    const [min, maks] = pilih([[40, 150], [150, 350], [350, 900]]);
    let pilihan = antara(asal, min, maks);
    if (!pilihan.length) pilihan = antara(asal, 40, 900);
    if (k.lawat) {
      const khas = pilihan.filter(t => /Hang Jebat|Gereja|Kota|Merdeka/i.test(t.nama));
      if (khas.length) pilihan = khas;
    }
    if (!pilihan.length) return;
    misi = { ...k, ke: pilih(pilihan) };
    if (!dari && !k.lawat) {
      const ambilDi = antara(asal, 30, 400);
      if (ambilDi.length) {
        misi.hantar = misi.ke;
        misi.ke = pilih(ambilDi);
        misi.tugas = k.teksi ? 'Ambil penumpang di' : 'Ambil barang di';
      }
    } else if (dari && k.teksi) dari.g.visible = false;
    letakSuar(misi.ke);
  }

  // telefon
  const bTel = elemenUI('button', 'top:68px;right:12px');
  bTel.textContent = '📱 Telefon';
  const tel = elemenUI('div', 'top:50%;left:50%;transform:translate(-50%,-50%);width:250px;max-height:80vh;overflow:auto;background:#111;border:6px solid #444;border-radius:28px;padding:16px;z-index:5');
  const butangTel = (teks, buat) => {
    const e = document.createElement('button');
    e.textContent = teks;
    e.style.cssText = 'display:block;width:100%;margin:8px 0;padding:12px;border:0;border-radius:10px;background:#7a2e22;color:#fff;font:600 14px system-ui';
    e.onclick = () => { buat(); tel.style.display = 'none'; };
    tel.appendChild(e);
  };
  const senaraiCop = document.createElement('div');
  senaraiCop.style.cssText = 'margin:8px 0;font-weight:400';
  tel.append('Pilih kerja', senaraiCop);
  KERJA.forEach(k => butangTel(`${k.label} (RM${k.upah})`, () => mulaKerja(k)));
  butangTel('Batalkan kerja', tamat);
  butangTel('Tutup telefon', () => {});
  const bukaTel = () => { if (aktif) tel.style.display = tel.style.display === 'none' ? 'block' : 'none';
    senaraiCop.textContent = `Cop: ${tempat.filter(t => cop.includes(t.nama)).map(t => '✅ ' + t.nama).join(', ') || 'belum ada'}`; };
  bTel.onclick = () => { bukaTel(); bTel.blur(); };

  function ambil() { if (aktif && dekat && !misi) mulaKerja(dekat, dekat); }
  cakap.onclick = () => { ambil(); cakap.blur(); };
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.code === 'KeyF' || e.code === 'KeyE') ambil();
    if (e.code === 'KeyT') bukaTel();
  });

  return function kemaskini(dt, pemain, camera, hidup) {
    aktif = hidup;
    posisi = pemain;
    bTel.style.display = aktif ? 'block' : 'none';
    if (!aktif) tel.style.display = 'none';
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
      panel.append(anak, `${misi.tugas} ${misi.ke.nama} (${Math.round(d)} m)${misi.cop ? ` | cop ${tempat.length - belum().length}/${tempat.length}` : ''}`);
      // untuk bangunan, cukup sampai di tepi dinding
      const sampai = misi.cop
        ? Math.abs(pemain.x - misi.ke.x) < misi.ke.lebar + 8 && Math.abs(pemain.z - misi.ke.z) < misi.ke.dalam + 8
        : d < 5;
      if (aktif && sampai) {
        if (misi.cop) {
          cop.push(misi.ke.nama);
          try { localStorage.setItem('melaka-cop', JSON.stringify(cop)); } catch {}
          if (belum().length) {
            misi.ke = belum()[0];
            letakSuar(misi.ke);
          } else {
            wang += misi.upah;
            try { localStorage.setItem('melaka-wang', wang); } catch {}
            mesej = `Semua cop dikumpul! RM${misi.upah}`;
            masaMesej = 5;
            tamat();
          }
        } else if (misi.hantar) {
          misi.ke = misi.hantar;
          misi.hantar = null;
          misi.tugas = misi.teksi ? 'Bawa penumpang ke' : 'Hantar ke';
          letakSuar(misi.ke);
        } else {
          wang += misi.upah;
          try { localStorage.setItem('melaka-wang', wang); } catch {}
          mesej = `Siap! Awak dapat RM${misi.upah}`;
          masaMesej = 4;
          tamat();
        }
      }
    } else {
      panel.textContent = masaMesej > 0 ? mesej : `RM${wang} | Cari orang bertanda kuning`;
    }
    return misi?.ke;
  };
}
