import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { muatPeta } from './map.js';
import { binaBandar } from './city.js';
import { binaBangunan } from './bangunan.js';
import { buatPemain } from './player.js';
import { buatMisi } from './missions.js';
import { buatMinimap } from './minimap.js';
import { binaDutchSquare } from './dutchsquare.js';
import { binaLaksamana } from './laksamana.js';
import { binaWarisan } from './warisan.js';
import { binaKesan } from './kesan.js';
import { buatMenu, tetapan, keadaan } from './menu.js';

const renderer = new THREE.WebGLRenderer({ antialias: tetapan.aa, powerPreference: 'high-performance' });
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// langit biru berawan
function langit() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d'), warna = g.createLinearGradient(0, 0, 0, 256);
  warna.addColorStop(0, '#2f86e0'); warna.addColorStop(1, '#cfe8fb');
  g.fillStyle = warna; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 26; i++) {
    const x = 40 + Math.random() * 944, y = 120 + Math.random() * 110;
    for (let k = 0; k < 14; k++) {
      const px = x + Math.random() * 70 - 35, py = y + Math.random() * 14 - 7, r = 8 + Math.random() * 14;
      const awan = g.createRadialGradient(px, py, 0, px, py, r);
      awan.addColorStop(0, '#ffffffcc'); awan.addColorStop(1, '#ffffff00');
      g.fillStyle = awan; g.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
scene.background = langit();
scene.fog = new THREE.Fog(0xcfe8fb, 600, 1800);
scene.add(new THREE.HemisphereLight(0xffffff, 0xc2a58c, 2.3));
const matahari = new THREE.DirectionalLight(0xfff4df, 2.2);
matahari.position.set(200, 300, 100);
matahari.castShadow = true;
matahari.shadow.mapSize.set(2048, 2048);
Object.assign(matahari.shadow.camera, { left: -250, right: 250, top: 250, bottom: -250, far: 1000 });
matahari.shadow.bias = -0.001;
matahari.shadow.normalBias = 0.5;
scene.add(matahari, matahari.target);

const tanah = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshStandardMaterial({ color: 0x7f9a5a, roughness: 1 }));
tanah.rotation.x = -Math.PI / 2;
tanah.position.y = -0.3;
tanah.receiveShadow = true;
scene.add(tanah);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 2, 3000);
camera.position.set(0, 180, 220);
const controls = new MapControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = 1.4;
controls.minDistance = 30;
controls.maxDistance = 900;
controls.listenToKeyEvents(window); // anak panah pada keyboard
controls.keyPanSpeed = 30;

const paparan = document.getElementById('jalan');
let segmen = [];
let pemain, misi, mini, lukis, warisan;
const jam = new THREE.Clock();

function jarak(p, [a, b]) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = THREE.MathUtils.clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

setInterval(() => {
  if (!segmen.length) return;
  let nama = 'Bandaraya Melaka', min = 30;
  for (const s of segmen) {
    const d = jarak(controls.target, s);
    if (d < min) { min = d; nama = s[2]; }
  }
  paparan.textContent = nama;
}, 300);

window.muat?.(30, 'Memuat turun peta…');
muatPeta()
  .then(async elemen => { window.muat?.(70, 'Membina bandar 3D…'); await new Promise(r => setTimeout(r, 50)); segmen = binaBandar(scene, elemen); warisan = binaWarisan(scene, elemen); binaDutchSquare(scene, elemen); binaLaksamana(scene, elemen); binaBangunan(scene, elemen); pemain = buatPemain(scene, elemen, camera, renderer.domElement, controls); misi = buatMisi(scene, elemen); mini = buatMinimap(scene, elemen); binaKesan(scene, elemen, tetapan.preset); lukis = buatMenu({ renderer, scene, camera, matahari, pemain }); paparan.textContent = 'Bandaraya Melaka'; window.muat?.(100, 'Siap'); })
  .catch(e => { window.gagal?.(e.message); paparan.textContent = `${e.message}. Tunggu seminit, kemudian muat semula halaman.`; });

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

renderer.setAnimationLoop(() => {
  const dt = Math.min(jam.getDelta(), 0.05);
  if (keadaan.pause) return lukis();
  warisan?.(dt);
  const berjalan = pemain?.(dt);
  if (!berjalan) controls.update();
  const sasaran = misi?.(dt, controls.target, camera, berjalan);
  mini?.(dt, controls.target, camera, sasaran, berjalan);
  // bayang mengikut kawasan yang sedang dilihat
  matahari.target.position.copy(controls.target);
  matahari.position.copy(controls.target).add(new THREE.Vector3(200, 300, 100));
  if (lukis) lukis(); else renderer.render(scene, camera);
});
