// Instancing, tekstur PBR, pantulan sungai, bloom, sinar matahari dan penggredan warna
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { keMeter } from './map.js';
import { aras, BUKIT_PAUL } from './bukit.js';

function kanvas(lukis, srgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  lukis(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const bintik = (asas, julat) => g => {
  for (let x = 0; x < 128; x += 2) for (let y = 0; y < 128; y += 2) {
    const k = asas + (Math.random() - 0.5) * julat | 0;
    g.fillStyle = `rgb(${k},${k},${k})`; g.fillRect(x, y, 2, 2);
  }
};

function pbr(scene) {
  const albedo = kanvas(bintik(225, 55), true), kasar = kanvas(bintik(220, 70));
  const normal = kanvas(g => {
    for (let x = 0; x < 128; x += 2) for (let y = 0; y < 128; y += 2) {
      g.fillStyle = `rgb(${128 + Math.random() * 50 - 25 | 0},${128 + Math.random() * 50 - 25 | 0},250)`;
      g.fillRect(x, y, 2, 2);
    }
  });
  scene.traverse(o => {
    const m = o.material;
    if (!m?.isMeshStandardMaterial) return;
    if (['jalan', 'laluan'].includes(o.name)) {
      const p = o.geometry.attributes.position, uv = [];
      for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 4, p.getZ(i) / 4);
      o.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      Object.assign(m, { map: albedo, normalMap: normal, roughnessMap: kasar });
    } else if (m.map && !m.transparent) {
      m.bumpMap = m.map; m.bumpScale = 0.5;
    }
    m.needsUpdate = true;
  });
}

function instans(scene, geo, mat, senarai) {
  const m = new THREE.InstancedMesh(geo, mat, senarai.length), o = new THREE.Object3D();
  senarai.forEach(([x, y, z, s = 1], i) => {
    o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = i * 2.4; o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  scene.add(m);
}

function hiasan(scene, elemen) {
  const lampu = [];
  for (const e of elemen) {
    if (!['primary', 'secondary', 'tertiary'].includes(e.tags?.highway)) continue;
    const t = e.geometry.map(keMeter);
    for (let i = 1; i < t.length; i++) {
      const a = t[i - 1], b = t[i], d = Math.hypot(b.x - a.x, b.z - a.z);
      for (let s = 12; s < d && lampu.length < 250; s += 35) {
        const x = a.x + (b.x - a.x) * s / d + (b.z - a.z) / d * 8, z = a.z + (b.z - a.z) * s / d - (b.x - a.x) / d * 8;
        lampu.push([x, aras(x, z), z]);
      }
    }
  }
  const naik = y => lampu.map(([x, a, z]) => [x, a + y, z]);
  instans(scene, new THREE.CylinderGeometry(0.08, 0.12, 5, 6), new THREE.MeshStandardMaterial({ color: 0x22262a, metalness: 0.7, roughness: 0.4 }), naik(2.5));
  instans(scene, new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffc860, emissiveIntensity: 3 }), naik(5.1));
  instans(scene, new THREE.ConeGeometry(1.8, 4.8, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffdf9a, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending }), naik(2.6));
  const rumput = Array.from({ length: 2500 }, () => {
    const a = Math.random() * 6.283, d = 24 + Math.random() * 72;
    const x = BUKIT_PAUL.x + Math.cos(a) * d, z = BUKIT_PAUL.z + Math.sin(a) * d;
    return [x, aras(x, z) + 0.2, z, 0.6 + Math.random()];
  });
  instans(scene, new THREE.ConeGeometry(0.18, 0.6, 4), new THREE.MeshStandardMaterial({ color: 0x5a9a3a }), rumput);
}

function pantulan(scene) {
  const air = scene.children.find(o => o.name === 'air');
  if (!air) return;
  const p = air.geometry.attributes.position, rata = [];
  for (let i = 0; i < p.count; i++) rata.push(p.getX(i), -p.getZ(i), 0);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(rata, 3));
  const cermin = new Reflector(geo, { color: 0x4f7f8c, textureWidth: 512, textureHeight: 512 });
  cermin.rotation.x = -Math.PI / 2;
  cermin.position.y = -2.14;
  scene.add(cermin);
  air.visible = false;
}

export function binaKesan(scene, elemen, preset) {
  if (preset !== 'LOW') { pbr(scene); hiasan(scene, elemen); } // telefon: ringan
  if (preset === 'HIGH' || preset === 'ULTRA') pantulan(scene);
}

export function tambahKesan(composer, camera, matahari) {
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.4, 0.92));
  const warna = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, surya: { value: new THREE.Vector2() }, kuat: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 surya; uniform float kuat; varying vec2 v;
      void main(){
        vec3 c = texture2D(tDiffuse, v).rgb, sinar = vec3(0.0);
        vec2 p = v, langkah = (surya - v) / 24.0;
        for (int i = 0; i < 24; i++) { p += langkah; sinar += max(texture2D(tDiffuse, p).rgb - 0.6, 0.0); }
        c += sinar / 24.0 * kuat * vec3(1.0, 0.85, 0.6);
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, 1.08);
        c = (c - 0.18) * 1.06 + 0.18;
        c *= vec3(1.03, 1.0, 0.96);
        c *= 1.0 - 0.25 * dot(v - 0.5, v - 0.5);
        gl_FragColor = vec4(max(c, 0.0), 1.0);
      }`
  });
  composer.addPass(warna);
  const s = new THREE.Vector3(), arah = new THREE.Vector3();
  return () => { // kedudukan matahari pada skrin
    s.copy(matahari.position).sub(matahari.target.position).normalize();
    const hadap = camera.getWorldDirection(arah).dot(s);
    s.multiplyScalar(1000).add(camera.position).project(camera);
    warna.uniforms.surya.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5);
    warna.uniforms.kuat.value = Math.max(0, hadap) * 0.8;
  };
}
