// Papan tanda mercu tanda dan kedai Jonker. Hanya dipasang jika objeknya wujud dalam OpenStreetMap.
import * as THREE from 'three';
import { keMeter } from './map.js';
import { aras } from './bukit.js';

// mercu tanda yang belum mempunyai model sendiri: [nama papan, corak nama OSM]
const MERCU = [
  ['MUZIUM SAMUDERA', /samudera|maritime/i], ['MUZIUM TLDM', /tentera laut|navy museum/i],
  ['MEMORIAL PENGISYTIHARAN KEMERDEKAAN', /kemerdekaan|independence/i], ['MUZIUM PENJARA', /penjara|prison/i],
  ['MUZIUM SENI BINA', /seni bina|architecture/i], ['MUZIUM ISLAM MELAKA', /muzium islam|islamic museum/i],
  ['MUZIUM RAKYAT', /muzium rakyat|people'?s museum/i], ['MUZIUM SETEM', /setem|stamp museum/i],
  ['MUZIUM SASTERA', /sastera|literature/i], ['MUZIUM PENDIDIKAN', /pendidikan|education museum/i],
  ['MUZIUM DEMOKRASI', /demokrasi|democracy/i], ["MUZIUM TYT", /yang di-?pertua|governor/i],
  ['ST. FRANCIS INSTITUTION', /francis inst/i], ['SMK CANOSSA CONVENT', /canossa|infant jesus/i],
  ['BASTION HOUSE', /bastion|warisan kota/i]
];
// kedai Jalan / Lorong Hang Jebat daripada direktori: [nama, nombor rumah]
const KEDAI = `Atlas Travel|5;Anywhere Door|84;Nanyang Craft|35;Ancient Curio Store|70;Aik Cheong Coffee|;Backlane Coffee|129;Beyond Treasures|57;Ban Heang|17;Choice Shop|100;CY Tea House|27;Crab Burger|99;Eureka Popcorn|63;French Brown Café|98;Forever Café|29;Fuan Hin|116;Geographér Café|83;Gold Moon|79;Hee San Kopi|;Hock Kee Bakes|40;Hernan Food|78;Jonker 88|88;Jonker Avenue Satay|101;Jonker Food Avenue|124;Jonker Gallery|21A;Jonker Craft|41;Kowloon Antique|38;Kuih Nyonya|27B;Kopi Harian|61;Kee Nguyễn Heritage|85;Mee Tarik Sedap Lan Zhou|50;Mamee Jonker House|46;Meizy|31;My Chicken Rice|;San Shu Gong|33;Tan Kim Hock|26;The Daily Fix|55;Jonker Chicken Rice Ball|15;Tian Hup Seng|93;Rasa Sayang Galeri|53;Malacca Art Store|110`
  .split(';').map(s => s.split('|'));
const bersih = s => (s || '').normalize('NFD').replace(/[^a-z0-9]/gi, '').toLowerCase();

export async function binaPapan(scene, elemen) {
  let data;
  try { data = await (await fetch('/data/nama.json')).json(); } catch { return; }
  const tapak = elemen.filter(e => e.tags?.building && e.geometry).map(e => (e.asal || e.geometry.map(keMeter)).slice(0, -1));
  const jalan = elemen.filter(e => e.tags?.highway && e.tags.name && e.geometry).map(e => ({ nama: e.tags.name, t: e.geometry.map(keMeter) }));
  const pusat = e => {
    if (e.lat !== undefined) return keMeter(e);
    const g = e.bounds;
    return g ? keMeter({ lat: (g.minlat + g.maxlat) / 2, lon: (g.minlon + g.maxlon) / 2 }) : null;
  };
  const diguna = new Set();

  // pasang papan pada dinding tapak yang paling hampir dengan jalan
  function pasang(teks, p, jebat, warna) {
    let t = null, min = 14;
    for (const k of tapak) for (const q of k) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < min) { min = d; t = k; } }
    if (!t) return;
    const titik = jalan.filter(j => !jebat || /hang jebat/i.test(j.nama)).flatMap(j => j.t.slice(1).map((b, i) => ({ x: (b.x + j.t[i].x) / 2, z: (b.z + j.t[i].z) / 2 })));
    let terbaik = null;
    t.forEach((a, i) => {
      const b = t[(i + 1) % t.length], l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 2.5) return;
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      const skor = Math.min(...titik.map(q => Math.hypot(q.x - x, q.z - z))) + Math.hypot(p.x - x, p.z - z) * 0.3;
      if (!terbaik || skor < terbaik.skor) terbaik = { skor, x, z, a, b, l, i };
    });
    if (!terbaik) return;
    const kunci = `${Math.round(terbaik.x)},${Math.round(terbaik.z)}`;
    const tingkat = [...diguna].filter(k => k.startsWith(kunci + ':')).length;
    if (tingkat > 1) return;
    diguna.add(`${kunci}:${tingkat}`);
    const { a, b, l, x, z } = terbaik;
    let nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
    const luas = t.reduce((s, u, i) => { const v = t[(i + 1) % t.length]; return s + u.x * v.z - v.x * u.z; }, 0);
    if (luas > 0) { nx = -nx; nz = -nz; }
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = warna; g.fillRect(0, 0, 512, 96);
    g.strokeStyle = '#e8c46a'; g.lineWidth = 6; g.strokeRect(5, 5, 502, 86);
    g.fillStyle = '#fff'; g.font = 'bold 46px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(teks, 256, 50, 480);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const lebar = Math.min(l * 0.92, jebat ? 5 : 16);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(lebar, lebar * 96 / 512), new THREE.MeshBasicMaterial({ map }));
    m.position.set(x + nx * 0.55, aras(x, z) + 3.9 + tingkat * 1.1, z + nz * 0.55);
    m.rotation.y = Math.atan2(nx, nz);
    scene.add(m);
  }

  const calon = data.filter(e => e.tags && !e.tags.highway);
  for (const [teks, corak] of MERCU) {
    const e = calon.find(x => corak.test(x.tags.name || '')), p = e && pusat(e);
    if (p) pasang(teks, p, false, '#1d3557');
  }
  for (const [nama, no] of KEDAI) {
    const n = bersih(nama);
    const e = calon.find(x => bersih(x.tags.name).includes(n)) ||
      (no && calon.find(x => /hang jebat/i.test(x.tags['addr:street'] || '') && (x.tags['addr:housenumber'] || '').toUpperCase() === no));
    const p = e && pusat(e);
    if (p) pasang(nama, p, true, '#7a1f1f');
  }
}
