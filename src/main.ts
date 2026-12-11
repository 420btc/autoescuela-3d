import * as THREE from 'three';
import './style.css';
import { T, SIGN_Q, type Q, type Sign, type SQ } from './questions';

type State = 'menu' | 'lesson' | 'approach' | 'choose' | 'go' | 'fb' | 'end' | 'brake' | 'drive' | 'route';
type Mode = 'tema' | 'exam' | 'signs';
const $ = (id: string) => document.getElementById(id) as HTMLElement;
const L = [-3.2, 0, 3.2], ABC = 'ABC', STOP = -16, WRAP = 220;
const EXAM_N = 30, EXAM_PASS = 27, EXAM_TIME = 30 * 60, SIGNS_N = 12, BRAKE_N = 3;
const BLOCKS = [
  { n: 'La vía y la señalización', t: [0, 1, 2, 3, 4] },
  { n: 'Circulación y prioridad', t: [5, 6, 7, 8, 9] },
  { n: 'Permisos, accidentes y vehículo', t: [10, 11, 12, 13] },
  { n: 'Velocidad, luces y factores de riesgo', t: [14, 15, 16, 17, 18] },
];
const blockOf = (ti: number) => BLOCKS.findIndex(b => b.t.includes(ti));
const temaName = (ti: number) => { const [a, b] = T[ti].n.split(': '); return { num: a, name: b[0].toUpperCase() + b.slice(1) }; };

// ---------- Progreso (mejor nota, solo en este navegador) ----------
let best: Record<string, number> = {};
try { best = JSON.parse(localStorage.getItem('ae3d-best') || '{}'); } catch { best = {}; }
const saveBest = (k: string, v: number) => { if ((best[k] ?? -1) < v) best[k] = v; try { localStorage.setItem('ae3d-best', JSON.stringify(best)); } catch { /* sin almacenamiento */ } };

// ---------- Escena ----------
const R = new THREE.WebGLRenderer({ antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2));
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 1.08;
document.body.prepend(R.domElement);
const S = new THREE.Scene();
const canvasTex = (w: number, h: number, draw: (k: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const sunsetSky = canvasTex(4, 512, k => {
  const g = k.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#1f2a4d');
  g.addColorStop(.2, '#3f3f6b');
  g.addColorStop(.33, '#8a5f78');
  g.addColorStop(.4, '#e07a5f');
  g.addColorStop(.5, '#ffb070');
  g.addColorStop(.62, '#ffd39a');
  g.addColorStop(1, '#ffe6b8');
  k.fillStyle = g; k.fillRect(0, 0, 4, 512);
});
const nightSky = canvasTex(4, 512, k => {
  const g = k.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#050a18');
  g.addColorStop(.45, '#0d1730');
  g.addColorStop(.75, '#1c2742');
  g.addColorStop(1, '#33405c');
  k.fillStyle = g; k.fillRect(0, 0, 4, 512);
});
S.background = sunsetSky;
const fog = new THREE.Fog(0xe6a173, 45, 175); S.fog = fog;
const C = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
C.position.set(0, 5, 9); C.lookAt(0, 1.2, -14);
const hemi = new THREE.HemisphereLight(0xffd2a0, 0x5a4a35, 1.2); S.add(hemi);
const sun = new THREE.DirectionalLight(0xffb066, 3.2);
sun.position.set(-26, 15, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 40, bottom: -50, far: 100 });
sun.shadow.camera.updateProjectionMatrix(); S.add(sun);
const horizonGlowTex = canvasTex(256, 64, k => {
  const g = k.createRadialGradient(128, 32, 4, 128, 32, 124);
  g.addColorStop(0, 'rgba(255,190,120,.6)');
  g.addColorStop(.45, 'rgba(255,145,90,.28)');
  g.addColorStop(1, 'rgba(255,130,80,0)');
  k.fillStyle = g; k.fillRect(0, 0, 256, 64);
});
const skyGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: horizonGlowTex, transparent: true, depthWrite: false, fog: false }));
skyGlow.position.set(-55, 10, -255); skyGlow.scale.set(420, 80, 1); S.add(skyGlow);
const BASE = {
  sun: new THREE.Color(0xffb066),
  hemiSky: new THREE.Color(0xffd2a0),
  hemiGround: new THREE.Color(0x5a4a35),
  fog: new THREE.Color(0xe6a173),
  sunIntensity: 3.2,
  hemiIntensity: 1.2,
  exposure: 1.08,
  fogNear: 45,
  fogFar: 175,
};

const M = (c: number, e = 0) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .85, emissive: e ? c : 0, emissiveIntensity: e });
const mesh = (g: THREE.BufferGeometry, c: number, x = 0, y = 0, z = 0, e = 0) => {
  const m = new THREE.Mesh(g, M(c, e)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m;
};
const box = (w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0, e = 0) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, e);
const flat = (w: number, d: number, c: number, x: number, y: number) => { const m = box(w, .02, d, c, x, y, 0); m.castShadow = false; S.add(m); };
const decor: THREE.Object3D[] = [];

flat(400, 500, 0x7d8c43, 0, -.02); flat(10, 500, 0x41464f, 0, 0); flat(1.6, 500, 0x4a4f58, 5.8, -.005); flat(1.6, 500, 0x4a4f58, -5.8, -.005);
flat(3, 500, 0xb9a98a, 8.1, -.01); flat(3, 500, 0xb9a98a, -8.1, -.01);
for (const x of [-4.85, 4.85]) flat(.16, 500, 0xffffff, x, .02);
for (const x of [-6.7, 6.7]) { const r = box(.08, .3, 500, 0xc9ced6, x, .65, 0); S.add(r); decor.push(r); }

// Todo lo que se desplaza con la carretera
const movers: THREE.Object3D[] = [];
const place = (o: THREE.Object3D, z: number) => { o.position.z = z; S.add(o); movers.push(o); };
for (let z = 0; z < WRAP; z += 5) for (const x of [-1.6, 1.6]) place(box(.15, .03, 2.4, 0xffffff, x, .02), -z);
for (let z = 0; z < WRAP; z += 4) for (const x of [-6.7, 6.7]) { const o = box(.12, .7, .12, 0x8d939c, x, .35); place(o, -z); decor.push(o); }
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const side = () => (Math.random() < .5 ? -1 : 1);
const starGeo = new THREE.BufferGeometry();
const starPos = new Float32Array(360 * 3);
for (let i = 0; i < 360; i++) {
  starPos[i * 3] = rand(-180, 180);
  starPos[i * 3 + 1] = rand(22, 110);
  starPos[i * 3 + 2] = rand(-260, -80);
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: .75, transparent: true, opacity: .85, sizeAttenuation: true, fog: false }));
stars.visible = false; S.add(stars);
for (let i = 0; i < 70; i++) {
  const g = new THREE.Group(), pine = i % 3 !== 0;
  g.add(box(.35, 1.2, .35, 0x6d4c41, 0, .6));
  if (pine) { g.add(mesh(new THREE.ConeGeometry(rand(1, 1.6), rand(2.6, 4), 7), [0x2e7d32, 0x388e3c][i % 2], 0, 2.6)); g.add(mesh(new THREE.ConeGeometry(.9, 2, 7), 0x43a047, 0, 3.9)); }
  else g.add(mesh(new THREE.IcosahedronGeometry(rand(1.2, 1.8), 0), [0x7cb342, 0x9ccc65][i % 2], 0, 2.4));
  g.position.x = side() * rand(10.5, 40); place(g, -rand(0, WRAP)); decor.push(g);
}
const wallCols = [0xf7f3ea, 0xfaf0dc, 0xeee6d6];
for (let i = 0; i < 14; i++) {
  const g = new THREE.Group(), w = rand(3, 5), d = rand(3, 5), h = rand(2.2, 3.4);
  g.add(box(w, h, d, wallCols[i % 3], 0, h / 2));
  const roof = mesh(new THREE.ConeGeometry(Math.max(w, d) * .78, 1.6, 4), 0xc0613d, 0, h + .8); roof.rotation.y = Math.PI / 4; g.add(roof);
  g.add(box(.9, 1.6, .05, 0x6b4a2f, 0, .8, d / 2 + .03), box(.7, .7, .05, 0x7fb3d5, w / 4, h * .65, d / 2 + .03));
  g.position.x = side() * rand(16, 45); g.rotation.y = rand(-.4, .4); place(g, -rand(0, WRAP)); decor.push(g);
}
const signTex = [
  canvasTex(128, 128, k => { k.fillStyle = '#fff'; k.beginPath(); k.arc(64, 64, 60, 0, 7); k.fill(); k.lineWidth = 16; k.strokeStyle = '#d62828'; k.stroke(); k.fillStyle = '#111'; k.font = 'bold 54px sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('90', 64, 68); }),
  canvasTex(128, 128, k => { k.fillStyle = '#fff'; k.strokeStyle = '#d62828'; k.lineWidth = 14; k.beginPath(); k.moveTo(64, 10); k.lineTo(120, 112); k.lineTo(8, 112); k.closePath(); k.fill(); k.stroke(); k.fillStyle = '#111'; k.font = 'bold 60px sans-serif'; k.textAlign = 'center'; k.fillText('!', 64, 100); }),
];
for (let z = 0; z < WRAP; z += 55) {
  const g = new THREE.Group();
  g.add(box(.1, 2.4, .1, 0x9aa0a8, 0, 1.2));
  const p = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: signTex[(z / 55) % 2], transparent: true }));
  p.position.y = 2.6; g.add(p); g.position.x = 7.6; place(g, -z - 20); decor.push(g);
}
for (let z = 0; z < WRAP; z += 32) {
  const g = new THREE.Group();
  g.add(box(.14, 5.5, .14, 0x7d838c, 0, 2.75), box(1.4, .1, .14, 0x7d838c, -.65, 5.5), box(.5, .12, .3, 0xfff1c1, -1.2, 5.42, 0, .6));
  g.position.x = -7.4; place(g, -z); decor.push(g);
}
const cloudPuffTex = canvasTex(256, 256, k => {
  k.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 9; i++) {
    const x = rand(70, 186), y = rand(88, 172), r = rand(34, 72);
    const g = k.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,.55)');
    g.addColorStop(.55, 'rgba(255,255,255,.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    k.fillStyle = g; k.beginPath(); k.arc(x, y, r, 0, 7); k.fill();
  }
});
const cloudMats = [
  new THREE.SpriteMaterial({ map: cloudPuffTex, color: 0xffe0b8, transparent: true, opacity: .5, depthWrite: false }),
  new THREE.SpriteMaterial({ map: cloudPuffTex, color: 0xffc08e, transparent: true, opacity: .42, depthWrite: false }),
  new THREE.SpriteMaterial({ map: cloudPuffTex, color: 0xe9a58e, transparent: true, opacity: .35, depthWrite: false }),
  new THREE.SpriteMaterial({ map: cloudPuffTex, color: 0xb98a93, transparent: true, opacity: .26, depthWrite: false }),
  new THREE.SpriteMaterial({ map: cloudPuffTex, color: 0xfff1d8, transparent: true, opacity: .55, depthWrite: false }),
];
const clouds: THREE.Group[] = [];
for (let i = 0; i < 8; i++) {
  const g = new THREE.Group();
  const n = 16 + Math.floor(Math.random() * 8);
  const w = rand(26, 46), h = rand(9, 16), d = rand(14, 26);
  for (let j = 0; j < n; j++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random());
    const x = Math.cos(a) * r * w * .5;
    const z = Math.sin(a) * r * d * .5;
    const y = rand(-1, 1) * h * .3 + (1 - r) * h * .5;
    const mat = cloudMats[Math.floor(Math.random() * cloudMats.length)];
    const s = new THREE.Sprite(mat);
    s.position.set(x, y, z);
    const size = rand(18, 34) * (1.05 - r * .3);
    s.scale.set(size, size * rand(.45, .62), 1);
    g.add(s);
  }
  g.position.set(rand(-105, 105), rand(24, 38), rand(-205, -55));
  S.add(g); clouds.push(g);
}

// Sol bajo de atardecer
const sunGlowTex = canvasTex(256, 256, k => {
  const g = k.createRadialGradient(128, 128, 2, 128, 128, 126);
  g.addColorStop(0, 'rgba(255,255,230,1)');
  g.addColorStop(.16, 'rgba(255,226,160,.95)');
  g.addColorStop(.42, 'rgba(255,160,92,.45)');
  g.addColorStop(1, 'rgba(255,120,60,0)');
  k.fillStyle = g; k.fillRect(0, 0, 256, 256);
});
const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunGlowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: .85 }));
sunHalo.position.set(-72, 16, -250); sunHalo.scale.set(150, 150, 1); S.add(sunHalo);
const sunCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunGlowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
sunCore.position.set(-72, 16, -249); sunCore.scale.set(42, 42, 1); S.add(sunCore);

for (let i = 0; i < 10; i++) S.add(mesh(new THREE.IcosahedronGeometry(rand(16, 28), 0), i % 2 ? 0x5f5b3a : 0x4e4a33, side() * rand(60, 110), -8, rand(-200, -150)));

// Coche low-poly detallado
function buildCar(color: number, school = false) {
  const g = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const front: THREE.Group[] = [];
  const head: THREE.MeshStandardMaterial[] = [];
  const brake: THREE.MeshStandardMaterial[] = [];
  const left: THREE.MeshStandardMaterial[] = [];
  const right: THREE.MeshStandardMaterial[] = [];
  const lamp = (c: number, i: number) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: .35 });

  g.add(box(1.9, .38, 4.2, color, 0, .58, 0));
  g.add(box(1.86, .22, 1.45, color, 0, .83, -1.3));
  g.add(box(1.86, .2, 1.15, color, 0, .82, 1.55));
  g.add(box(1.86, .18, .28, 0x2c2f36, 0, .45, -2.12));
  g.add(box(1.86, .18, .28, 0x2c2f36, 0, .45, 2.12));
  g.add(box(1.68, .55, 1.95, 0x263746, 0, 1.12, .1));
  g.add(box(1.6, .1, 1.75, color, 0, 1.44, .2));
  for (const x of [-.84, .84]) for (const z of [-.8, 1]) g.add(box(.07, .52, .07, color, x, 1.12, z));
  if (school) for (const x of [-.96, .96]) g.add(box(.02, .14, 3.4, 0x1f5fbf, x, .62, 0));
  g.add(box(.18, .1, .26, 0x2c2f36, -1.02, 1.05, -.55), box(.18, .1, .26, 0x2c2f36, 1.02, 1.05, -.55));
  g.add(box(.9, .16, .05, 0x111111, 0, .66, -2.18), box(1.2, .1, .05, 0x111111, 0, .66, 2.18));

  for (const x of [-.6, .6]) {
    const m = lamp(0xfff6d0, .85); head.push(m);
    const h = new THREE.Mesh(new THREE.BoxGeometry(.4, .15, .06), m);
    h.position.set(x, .74, -2.18); g.add(h);
  }
  for (const x of [-.66, .66]) {
    const m = lamp(0xff2a2a, .55); brake.push(m);
    const l = new THREE.Mesh(new THREE.BoxGeometry(.36, .13, .06), m);
    l.position.set(x, .74, 2.18); g.add(l);
  }
  for (const x of [-.88, .88]) for (const z of [-2.12, 2.12]) {
    const m = lamp(0xffa000, .02);
    (x < 0 ? left : right).push(m);
    const s = new THREE.Mesh(new THREE.BoxGeometry(.12, .1, .06), m);
    s.position.set(x, .56, z); g.add(s);
  }
  g.add(box(.54, .12, .02, 0xffffff, 0, .45, 2.24), box(.54, .12, .02, 0xffffff, 0, .45, -2.24));

  const wheelPos: [number, number, boolean][] = [[-.9, -1.3, true], [.9, -1.3, true], [-.9, 1.3, false], [.9, 1.3, false]];
  for (const [x, z, isFront] of wheelPos) {
    const pivot = new THREE.Group(); pivot.position.set(x, .38, z);
    const spin = new THREE.Group();
    const tyre = mesh(new THREE.CylinderGeometry(.38, .38, .28, 12), 0x141414); tyre.rotation.z = Math.PI / 2; spin.add(tyre);
    const rim = mesh(new THREE.CylinderGeometry(.22, .22, .3, 8), 0xbfc5cc); rim.rotation.z = Math.PI / 2; spin.add(rim);
    const hub = mesh(new THREE.CylinderGeometry(.08, .08, .32, 6), 0x8d939c); hub.rotation.z = Math.PI / 2; spin.add(hub);
    pivot.add(spin); g.add(pivot); wheels.push(spin);
    if (isFront) front.push(pivot);
  }

  g.add(box(1.55, .2, .45, 0x1b1b22, 0, .98, -.55));
  for (const x of [-.45, .45]) {
    g.add(box(.55, .32, .6, 0x26313f, x, .82, .55));
    g.add(box(.55, .55, .12, 0x26313f, x, 1.08, .82));
  }
  const steering = new THREE.Mesh(new THREE.TorusGeometry(.2, .035, 6, 16), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .7 }));
  steering.rotation.x = Math.PI / 2; steering.position.set(-.45, 1.1, -.38); g.add(steering);
  g.add(box(.1, .45, .1, 0x111111, 0, .95, -.25));

  if (school) {
    g.add(box(.8, .28, .12, 0x1f5fbf, 0, 1.66, .2));
    const lTex = canvasTex(128, 64, k => { k.fillStyle = '#fff'; k.fillRect(0, 0, 128, 64); k.fillStyle = '#1f5fbf'; k.font = 'bold 54px Arial'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('L', 64, 35); });
    const lMat = new THREE.MeshBasicMaterial({ map: lTex });
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(.7, .22), lMat); p1.position.set(0, 1.66, .27); g.add(p1);
    const p2 = p1.clone(); p2.rotation.y = Math.PI; p2.position.z = .13; g.add(p2);
  }

  const spotL = new THREE.SpotLight(0xfff1c1, 0, 40, .5, .45, 1); spotL.position.set(-.55, .8, -2); g.add(spotL);
  const spotR = spotL.clone(); spotR.position.x = .55; g.add(spotR);
  const tgtL = new THREE.Object3D(); tgtL.position.set(-.55, 0, -22); g.add(tgtL); spotL.target = tgtL;
  const tgtR = new THREE.Object3D(); tgtR.position.set(.55, 0, -22); g.add(tgtR); spotR.target = tgtR;
  spotL.visible = false; spotR.visible = false;

  return { group: g, wheels, front, head, brake, left, right, spotL, spotR };
}
const testBuild = buildCar(0xd62828, false);
const car = testBuild.group, wheels = testBuild.wheels;
S.add(car);

// ---------- Dibujo de señales ----------
function signCanvas(s: Sign): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const k = c.getContext('2d')!;
  k.translate(128, 128);
  const red = '#d62828', blue = '#1f5fbf';
  const text = (txt: string, color: string, size: number, y = 8) => {
    k.fillStyle = color; k.font = `bold ${size}px Arial, sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(txt, 0, y);
  };
  const drawIcon = (name: string | undefined, color: string): void => {
    k.save();
    k.strokeStyle = color; k.fillStyle = color; k.lineWidth = 10; k.lineCap = 'round'; k.lineJoin = 'round';
    const carShape = (x: number, y: number, w: number, h: number) => {
      k.beginPath(); k.rect(x, y, w, h); k.fill();
      k.beginPath(); k.arc(x + w * .26, y + h + 3, 7, 0, 7); k.arc(x + w * .74, y + h + 3, 7, 0, 7); k.fill();
    };
    switch (name) {
      case 'curvas':
        k.lineWidth = 14; k.beginPath(); k.moveTo(-58, 54); k.bezierCurveTo(-24, -64, 20, 64, 56, -52); k.stroke();
        k.beginPath(); k.moveTo(56, -52); k.lineTo(30, -46); k.moveTo(56, -52); k.lineTo(48, -26); k.stroke(); break;
      case 'adelantar':
        carShape(-64, 12, 46, 20); carShape(14, -34, 46, 20); break;
      case 'camion':
        k.beginPath(); k.rect(-62, -34, 58, 56); k.fill();
        k.beginPath(); k.rect(-4, -16, 46, 38); k.fill();
        k.beginPath(); k.arc(-42, 28, 9, 0, 7); k.arc(-16, 28, 9, 0, 7); k.arc(24, 28, 9, 0, 7); k.fill(); break;
      case 'bici':
        k.lineWidth = 9; k.beginPath(); k.arc(-42, 28, 24, 0, 7); k.arc(42, 28, 24, 0, 7); k.stroke();
        k.beginPath(); k.moveTo(-42, 28); k.lineTo(-12, -18); k.lineTo(22, 28); k.lineTo(-42, 28); k.lineTo(2, 28); k.lineTo(18, -16); k.stroke();
        k.beginPath(); k.moveTo(-24, -20); k.lineTo(0, -20); k.stroke(); break;
      case 'cadenas':
        k.lineWidth = 11;
        for (let i = 0; i < 3; i++) { k.beginPath(); k.ellipse(-36 + i * 36, 18 - i * 30, 18, 26, -.6, 0, 7); k.stroke(); }
        break;
      case 'nieve':
        k.lineWidth = 8; k.beginPath(); k.arc(0, 0, 48, 0, 7); k.arc(0, 0, 22, 0, 7); k.stroke();
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; k.beginPath(); k.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); k.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); k.stroke(); }
        break;
      case 'peaton':
        k.beginPath(); k.arc(0, -46, 15, 0, 7); k.fill();
        k.lineWidth = 12; k.beginPath(); k.moveTo(0, -28); k.lineTo(0, 22); k.moveTo(0, -8); k.lineTo(-22, 12); k.moveTo(0, -8); k.lineTo(22, 8); k.moveTo(0, 22); k.lineTo(-20, 58); k.moveTo(0, 22); k.lineTo(20, 58); k.stroke(); break;
      case 'ninos':
        k.save(); k.translate(-26, -6); k.scale(.8, .8); drawIcon('peaton', color); k.restore();
        k.save(); k.translate(30, 2); k.scale(.65, .65); drawIcon('peaton', color); k.restore(); break;
      case 'resbaladizo':
        carShape(-30, -8, 56, 24);
        k.lineWidth = 8; k.beginPath(); k.moveTo(-62, 44); k.bezierCurveTo(-40, 20, -20, 62, 0, 40); k.bezierCurveTo(20, 20, 40, 60, 62, 36); k.stroke(); break;
      case 'estrechamiento':
        k.lineWidth = 10; k.beginPath(); k.moveTo(-62, 56); k.lineTo(-20, -56); k.moveTo(62, 56); k.lineTo(20, -56); k.stroke(); break;
      case 'tunel':
        k.lineWidth = 14; k.beginPath(); k.arc(0, 18, 48, Math.PI, 0); k.stroke();
        k.beginPath(); k.moveTo(-48, 18); k.lineTo(-48, 56); k.moveTo(48, 18); k.lineTo(48, 56); k.stroke(); break;
      case 'viento':
        k.lineWidth = 8; k.beginPath(); k.moveTo(-46, -54); k.lineTo(-46, 46); k.stroke();
        k.beginPath(); k.moveTo(-46, -46); k.lineTo(26, -20); k.lineTo(-46, 6); k.closePath(); k.fill();
        k.beginPath(); k.moveTo(6, -46); k.lineTo(52, -46); k.moveTo(16, -28); k.lineTo(58, -28); k.moveTo(0, 26); k.lineTo(46, 26); k.stroke(); break;
      case 'direccion': case 'recto':
        k.lineWidth = 14; k.beginPath(); k.moveTo(0, 58); k.lineTo(0, -42); k.stroke();
        k.beginPath(); k.moveTo(0, -62); k.lineTo(-24, -26); k.lineTo(24, -26); k.closePath(); k.fill(); break;
      case 'derecha':
        k.lineWidth = 14; k.beginPath(); k.moveTo(-58, 0); k.lineTo(42, 0); k.stroke();
        k.beginPath(); k.moveTo(62, 0); k.lineTo(26, -24); k.lineTo(26, 24); k.closePath(); k.fill(); break;
      case 'izquierda':
        k.lineWidth = 14; k.beginPath(); k.moveTo(58, 0); k.lineTo(-42, 0); k.stroke();
        k.beginPath(); k.moveTo(-62, 0); k.lineTo(-26, -24); k.lineTo(-26, 24); k.closePath(); k.fill(); break;
      case 'retorno':
        k.lineWidth = 13; k.beginPath(); k.moveTo(18, 54); k.lineTo(18, -18); k.arc(0, -18, 18, 0, Math.PI, true); k.lineTo(-18, 8); k.stroke();
        k.beginPath(); k.moveTo(-18, 28); k.lineTo(-30, 2); k.lineTo(-6, 2); k.closePath(); k.fill(); break;
      case 'autopista':
        k.lineWidth = 10; k.beginPath(); k.moveTo(-38, 58); k.lineTo(-38, -58); k.moveTo(38, 58); k.lineTo(38, -58); k.stroke();
        k.lineWidth = 12; k.beginPath(); k.moveTo(-58, -20); k.lineTo(58, -20); k.stroke(); break;
      case 'glorieta':
        k.lineWidth = 12; k.beginPath(); k.arc(0, 0, 44, .5, 5.3); k.stroke();
        k.beginPath(); k.moveTo(38, -30); k.lineTo(56, -8); k.lineTo(30, -4); k.closePath(); k.fill();
        k.beginPath(); k.moveTo(-38, 30); k.lineTo(-56, 8); k.lineTo(-30, 4); k.closePath(); k.fill(); break;
      case 'parking': text('P', color, 118); break;
      case 'vao': text('VAO', color, 72); break;
    }
    k.restore();
  };
  if (s.shape === 'peligro') {
    k.beginPath(); k.moveTo(0, -106); k.lineTo(114, 86); k.lineTo(-114, 86); k.closePath();
    k.fillStyle = '#fff'; k.fill(); k.lineWidth = 22; k.strokeStyle = red; k.stroke();
    k.save(); k.beginPath(); k.moveTo(0, -106); k.lineTo(114, 86); k.lineTo(-114, 86); k.closePath(); k.clip();
    k.translate(0, 26); k.scale(.72, .72); drawIcon(s.icon, '#111'); k.restore();
  } else if (s.shape === 'prohibicion') {
    k.beginPath(); k.arc(0, 0, 108, 0, 7); k.fillStyle = '#fff'; k.fill(); k.lineWidth = 24; k.strokeStyle = red; k.stroke();
    if (s.text) text(s.text, '#111', 104);
    else { k.save(); k.scale(.8, .8); drawIcon(s.icon, '#111'); k.restore(); }
    if (s.slash) { k.strokeStyle = red; k.lineWidth = 20; k.beginPath(); k.moveTo(-78, -78); k.lineTo(78, 78); k.stroke(); }
  } else if (s.shape === 'obligacion') {
    k.beginPath(); k.arc(0, 0, 108, 0, 7); k.fillStyle = blue; k.fill();
    if (s.text) text(s.text, '#fff', 104);
    else { k.save(); k.scale(.8, .8); drawIcon(s.icon, '#fff'); k.restore(); }
  } else if (s.shape === 'informacion') {
    k.fillStyle = blue; k.fillRect(-104, -104, 208, 208);
    k.save(); k.scale(.8, .8); drawIcon(s.icon, '#fff'); k.restore();
  } else if (s.shape === 'stop') {
    k.beginPath();
    for (let i = 0; i < 8; i++) { const a = -Math.PI / 8 + i * Math.PI / 4, x = Math.cos(a) * 110, y = Math.sin(a) * 110; if (i) k.lineTo(x, y); else k.moveTo(x, y); }
    k.closePath(); k.fillStyle = red; k.fill(); k.lineWidth = 12; k.strokeStyle = '#fff'; k.stroke();
    text('STOP', '#fff', 62);
  } else if (s.shape === 'ceda') {
    k.beginPath(); k.moveTo(-112, -72); k.lineTo(112, -72); k.lineTo(0, 112); k.closePath();
    k.fillStyle = '#fff'; k.fill(); k.lineWidth = 24; k.strokeStyle = red; k.stroke();
  } else {
    k.beginPath(); k.arc(0, 0, 108, 0, 7); k.fillStyle = '#fff'; k.fill(); k.lineWidth = 12; k.strokeStyle = '#111'; k.stroke();
    text('FIN', '#111', 68);
  }
  return c;
}
const signTexture = (s: Sign) => { const t = new THREE.CanvasTexture(signCanvas(s)); t.colorSpace = THREE.SRGBColorSpace; return t; };
const signURL = (s: Sign) => signCanvas(s).toDataURL();

// Pórtico de respuestas
const gates = new THREE.Group(); gates.visible = false; S.add(gates);
gates.add(box(.35, 6.4, .35, 0x9aa0a8, -5.6, 3.2), box(.35, 6.4, .35, 0x9aa0a8, 5.6, 3.2), box(11.6, .3, .3, 0x9aa0a8, 0, 6.1));
gates.add(box(10, .03, .45, 0xffffff, 0, .03, 4));
const lanePanels: THREE.Mesh[] = [];
L.forEach((x, i) => {
  const t = canvasTex(256, 160, k => { k.fillStyle = '#1f5fbf'; k.fillRect(0, 0, 256, 160); k.strokeStyle = '#fff'; k.lineWidth = 8; k.strokeRect(10, 10, 236, 140); k.fillStyle = '#fff'; k.font = 'bold 104px sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(ABC[i], 128, 86); });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.55), new THREE.MeshBasicMaterial({ map: t }));
  p.position.set(x, 5.1, .2); lanePanels.push(p); gates.add(p);
});
gates.add(box(.18, 2, .18, 0x9aa0a8, -1.5, 6.9), box(.18, 2, .18, 0x9aa0a8, 1.5, 6.9), box(3.2, .18, .18, 0x9aa0a8, 0, 7.9));
const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ transparent: true }));
signBoard.position.set(0, 6.8, .25); signBoard.visible = false; gates.add(signBoard);

// Zona de práctica de frenada
const stopGroup = new THREE.Group(); stopGroup.visible = false; S.add(stopGroup);
const stopTex = signTexture({ shape: 'stop' });
const stopSign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: stopTex, transparent: true }));
stopSign.position.set(6.4, 2.8, 0); stopGroup.add(stopSign);
stopGroup.add(box(.12, 2.7, .12, 0x9aa0a8, 6.4, 1.35, 0));
const stopZone = new THREE.Mesh(new THREE.BoxGeometry(10.2, .03, 7), new THREE.MeshStandardMaterial({ color: 0x22c55e, transparent: true, opacity: .38, roughness: 1 }));
stopZone.position.set(0, .04, 4.5); stopZone.receiveShadow = true; stopGroup.add(stopZone);
const stopLine = box(10.4, .05, .7, 0xffffff, 0, .05, 0); stopLine.castShadow = false; stopGroup.add(stopLine);

// ---------- Escenarios 3D por tema ----------
type Scenario = { g: THREE.Group; anim?: (t: number) => void };
let activeScenario = -1;
const signTexCache = new Map<string, THREE.Texture>();

function sBox(g: THREE.Group, w: number, h: number, d: number, c: number, x: number, y: number, z: number, e = 0) {
  const m = box(w, h, d, c, x, y, z, e); g.add(m); return m;
}
function sCyl(g: THREE.Group, r: number, h: number, c: number, x: number, y: number, z: number, seg = 8, e = 0) {
  const m = mesh(new THREE.CylinderGeometry(r, r, h, seg), c, x, y, z, e); g.add(m); return m;
}
function sWheel(g: THREE.Group, x: number, y: number, z: number, r = .35) {
  const m = mesh(new THREE.CylinderGeometry(r, r, .22, 8), 0x1b1b1f, x, y, z); m.rotation.z = Math.PI / 2; g.add(m); return m;
}
function sCar(g: THREE.Group, color: number, x: number, z: number, ry = 0, kind: 'car' | 'truck' | 'bus' | 'moto' = 'car') {
  const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry;
  if (kind === 'car') {
    c.add(box(1.8, .5, 3.6, color, 0, .55, 0));
    c.add(box(1.4, .5, 1.7, 0x22313f, 0, 1.05, .15));
    c.add(box(1.82, .12, 3.2, color, 0, .85, 0));
    for (const [wx, wz] of [[-.8, -1.1], [.8, -1.1], [-.8, 1.1], [.8, 1.1]]) sWheel(c, wx, .38, wz);
    c.add(box(.34, .14, .05, 0xfff1b8, -.55, .62, -1.83, .7), box(.34, .14, .05, 0xfff1b8, .55, .62, -1.83, .7), box(.3, .12, .05, 0xff3b3b, -.55, .64, 1.83, .5), box(.3, .12, .05, 0xff3b3b, .55, .64, 1.83, .5));
  } else if (kind === 'truck') {
    c.add(box(2.3, 2.2, 5.2, color, 0, 1.5, .8));
    c.add(box(2.2, 1.6, 1.6, color, 0, 1.0, -2.5));
    c.add(box(1.9, .7, .1, 0x22313f, 0, 1.4, -3.32));
    for (const [wx, wz] of [[-1, -2.4], [1, -2.4], [-1, 1.6], [1, 1.6], [-1, 2.7], [1, 2.7]]) sWheel(c, wx, .5, wz, .5);
  } else if (kind === 'bus') {
    c.add(box(2.4, 2.4, 7, color, 0, 1.5, 0));
    c.add(box(2.1, .9, 6.4, 0x22313f, 0, 2.0, 0));
    for (const [wx, wz] of [[-1, -2.2], [1, -2.2], [-1, 2.2], [1, 2.2]]) sWheel(c, wx, .5, wz, .5);
  } else {
    c.add(box(.5, .5, 1.6, color, 0, .7, 0));
    c.add(box(.4, .5, .5, 0x22313f, 0, 1.05, .2));
    sWheel(c, 0, .4, -.75, .28); sWheel(c, 0, .4, .75, .28);
    c.add(box(.08, .9, .08, 0x333333, 0, 1.3, -.2));
  }
  g.add(c); return c;
}
function sPerson(g: THREE.Group, color: number, x: number, z: number, s = 1) {
  const p = new THREE.Group(); p.position.set(x, 0, z); p.scale.setScalar(s);
  p.add(box(.35, .75, .25, color, 0, .95, 0));
  p.add(mesh(new THREE.SphereGeometry(.2, 8, 6), 0xe0b48c, 0, 1.5, 0));
  p.add(box(.12, .6, .12, 0x26313f, -.12, .4, 0), box(.12, .6, .12, 0x26313f, .12, .4, 0));
  g.add(p); return p;
}
function sCone(g: THREE.Group, x: number, z: number) {
  const c = new THREE.Group(); c.position.set(x, 0, z);
  c.add(box(.36, .05, .36, 0xff6b1a, 0, .03, 0));
  c.add(mesh(new THREE.ConeGeometry(.17, .6, 8), 0xff6b1a, 0, .33, 0));
  c.add(mesh(new THREE.ConeGeometry(.12, .18, 8), 0xffffff, 0, .4, 0));
  g.add(c); return c;
}
function sTriangle(g: THREE.Group, x: number, z: number) {
  const tex = canvasTex(128, 128, k => {
    k.clearRect(0, 0, 128, 128);
    k.beginPath(); k.moveTo(64, 8); k.lineTo(120, 116); k.lineTo(8, 116); k.closePath();
    k.fillStyle = '#fff'; k.fill(); k.lineWidth = 12; k.strokeStyle = '#d62828'; k.stroke();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
  m.position.set(x, .8, z); g.add(m); return m;
}
function sSign(g: THREE.Group, spec: Sign, x: number, y: number, z: number, scale = 1.8, ry = 0) {
  const key = `${spec.shape}|${spec.icon ?? ''}|${spec.text ?? ''}|${spec.slash ? 1 : 0}`;
  let tex = signTexCache.get(key);
  if (!tex) { tex = signTexture(spec); signTexCache.set(key, tex); }
  const p = new THREE.Mesh(new THREE.PlaneGeometry(scale, scale), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
  p.position.set(x, y, z); p.rotation.y = ry; g.add(p); return p;
}
function sTextPanel(g: THREE.Group, text: string, x: number, y: number, z: number, w = 4, h = 1.6, bg = '#1f5fbf') {
  const fs = Math.min(72, Math.floor(460 / Math.max(1, text.length * .58)));
  const t = canvasTex(512, 192, k => {
    k.fillStyle = bg; k.fillRect(0, 0, 512, 192);
    k.strokeStyle = '#fff'; k.lineWidth = 10; k.strokeRect(10, 10, 492, 172);
    k.fillStyle = '#fff'; k.font = `bold ${fs}px Arial, sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(text, 256, 100);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }));
  m.position.set(x, y, z); g.add(m); return m;
}
function sLight(g: THREE.Group, x: number, z: number) {
  const c = new THREE.Group(); c.position.set(x, 0, z);
  c.add(box(.14, 3.2, .14, 0x3a3f46, 0, 1.6, 0));
  c.add(box(.75, 1.9, .5, 0x22262b, 0, 3.4, 0));
  const cols = [0xff3b30, 0xffc107, 0x2ecc71];
  const mats: THREE.MeshBasicMaterial[] = [];
  cols.forEach((col, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: col });
    mats.push(mat);
    const l = new THREE.Mesh(new THREE.CircleGeometry(.18, 12), mat);
    l.position.set(0, 4.05 - i * .65, .27); c.add(l);
  });
  c.userData.lights = mats; c.userData.cols = cols;
  g.add(c); return c;
}
function sStreetLamp(g: THREE.Group, x: number, z: number, lit = true) {
  const c = new THREE.Group(); c.position.set(x, 0, z);
  c.add(box(.12, 5.2, .12, 0x3a3f46, 0, 2.6, 0));
  c.add(box(1.2, .12, .12, 0x3a3f46, x > 0 ? -.5 : .5, 5.1, 0));
  c.add(box(.5, .18, .3, lit ? 0xffd28a : 0x6b6b6b, x > 0 ? -1 : 1, 4.95, 0, lit ? .6 : 0));
  if (lit) { const pl = new THREE.PointLight(0xffc07a, 45, 22); pl.position.set(x > 0 ? -1 : 1, 4.8, 0); c.add(pl); }
  g.add(c); return c;
}
function sGuardrail(g: THREE.Group, x: number, z: number, len = 14) {
  sBox(g, .1, .55, len, 0xbfc5cc, x, .55, z);
  for (let i = -len / 2; i <= len / 2; i += 2) sBox(g, .12, .8, .12, 0x8d939c, x, .4, z + i);
}
function sBuilding(g: THREE.Group, w: number, h: number, d: number, c: number, x: number, z: number) {
  sBox(g, w, h, d, c, x, h / 2, z);
  sBox(g, w + 1, .3, d + 1, 0x7a4c3a, x, h + .15, z);
  sBox(g, .8, 1.4, .06, 0x5a3a2a, x, .7, z + d / 2 + .04);
  for (let i = -1; i <= 1; i++) sBox(g, .7, .7, .05, 0x7fb3d5, x + i * w / 4, h * .6, z + d / 2 + .04);
}
function sBike(g: THREE.Group, x: number, z: number, color = 0xd62828) {
  const c = new THREE.Group(); c.position.set(x, 0, z);
  const w1 = mesh(new THREE.TorusGeometry(.42, .06, 6, 12), 0x222222, 0, .42, -.55); w1.rotation.y = Math.PI / 2; c.add(w1);
  const w2 = mesh(new THREE.TorusGeometry(.42, .06, 6, 12), 0x222222, 0, .42, .55); w2.rotation.y = Math.PI / 2; c.add(w2);
  c.add(box(.08, .08, 1.1, color, 0, .5, 0));
  c.add(box(.08, .55, .08, color, 0, .7, -.2), box(.08, .55, .08, color, 0, .7, .2));
  c.add(box(.4, .06, .06, 0x333333, 0, .85, -.2));
  g.add(c); return c;
}
function sRing(g: THREE.Group, x: number, z: number, r: number) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, .08, 6, 32), new THREE.MeshBasicMaterial({ color: 0x4be3a0, transparent: true, opacity: .5, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, .12, z); g.add(m); return m;
}
function variant(g: THREE.Group) {
  const v = new THREE.Group(); v.visible = false; g.add(v); return v;
}

function buildScenario(tema: number): Scenario {
  const g = new THREE.Group(); g.visible = false; S.add(g);
  const v0 = variant(g), v1 = variant(g), v2 = variant(g);
  let anim: ((t: number) => void) | undefined;

  switch (tema) {
    case 0: { // La vía
      sGuardrail(g, 7.2, -40, 24);
      sGuardrail(g, -7.2, -55, 18);
      sSign(g, { shape: 'informacion', icon: 'autopista' }, 7, 3.3, -52, 2.2);
      sTextPanel(g, 'TRAVESÍA', 7.4, 4.4, -26, 4.2, 1.4);
      sBox(g, .12, 4.4, .12, 0x8d939c, 7.4, 2.2, -26);
      sBox(g, 12, .02, 6, 0x41464f, -15, .005, -32);
      sBox(g, .8, .35, 6, 0xbfc5cc, -21, .18, -32);
      sBox(g, .8, .35, 6, 0xbfc5cc, -9, .18, -32);
      sTextPanel(v0, 'AUTOPISTA', -15, 3.2, -45, 6, 1.6);
      sBox(v0, .12, 3.2, .12, 0x8d939c, -15, 1.6, -45);
      sBuilding(v1, 6, 3.2, 5, 0xf7f3ea, 12, -30);
      sBuilding(v1, 5, 2.6, 4, 0xfaf0dc, 13, -20);
      sTextPanel(v2, 'A-92', -15, 3.2, -35, 4, 1.6);
      sBox(v2, .12, 3.2, .12, 0x8d939c, -15, 1.6, -35);
      break;
    }
    case 1: { // Señales y semáforos
      const lights = [sLight(g, -7, -24), sLight(g, 7, -24)];
      sSign(g, { shape: 'ceda' }, 7, 2.2, -15, 1.6);
      sSign(g, { shape: 'stop' }, -7, 2.2, -15, 1.6);
      for (let i = -4; i <= 4; i++) sBox(g, .55, .02, 2.4, 0xffffff, i * 1.1, .03, -18);
      sPerson(v0, 0x2e7d32, 6.2, -19, .9);
      sTextPanel(v0, 'PEATONES', 7.4, 3.2, -20, 4, 1.4);
      sPerson(v1, 0x1f5fbf, 6.5, -22, 1.1);
      sTextPanel(v1, 'AGENTE', 7.2, 3.4, -28, 3.6, 1.4);
      sTextPanel(v2, 'SEMÁFORO AUXILIAR', 7, 3.4, -32, 5.4, 1.5);
      anim = t => {
        const phase = Math.floor(t / 900) % 3;
        for (const l of lights) {
          const cols = l.userData.cols as number[];
          (l.userData.lights as THREE.MeshBasicMaterial[]).forEach((m, i) => m.color.setHex(i === phase ? cols[i] : 0x1b1b1b));
        }
      };
      break;
    }
    case 2: { // Marcas viales
      sBox(g, .16, .02, 26, 0xffffff, -1.6, .03, -35);
      for (let z = -20; z >= -50; z -= 4) sBox(g, .16, .02, 2.2, 0xffffff, 1.6, .03, z);
      for (let i = -4; i <= 4; i++) sBox(g, .6, .02, 2.6, 0xffffff, i * 1.1, .03, -18);
      const arrowShape = new THREE.Shape();
      arrowShape.moveTo(0, 1.8); arrowShape.lineTo(.8, .6); arrowShape.lineTo(.3, .6); arrowShape.lineTo(.3, -1.8); arrowShape.lineTo(-.3, -1.8); arrowShape.lineTo(-.3, .6); arrowShape.lineTo(-.8, .6); arrowShape.closePath();
      const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
      arrow.rotation.x = -Math.PI / 2; arrow.position.set(0, .04, -30); g.add(arrow);
      sSign(g, { shape: 'prohibicion', icon: 'adelantar', slash: true }, 7, 2.6, -25, 1.8);
      sSign(g, { shape: 'prohibicion', text: '40' }, -7, 2.6, -35, 1.8);
      sBox(g, .12, 2.6, .12, 0x8d939c, 7, 1.3, -25);
      sBox(g, .12, 2.6, .12, 0x8d939c, -7, 1.3, -35);
      sTextPanel(v0, 'LÍNEA CONTINUA', 7, 3.4, -38, 5.4, 1.4);
      sTextPanel(v1, 'FLECHA DE RETORNO', -7, 3.4, -30, 5.4, 1.4);
      sTextPanel(v2, 'CEBRA', 7, 3.4, -20, 3.4, 1.4);
      break;
    }
    case 3: { // Maniobras
      sBox(g, 18, .02, 7, 0x41464f, 16, .005, -30);
      for (let i = -3; i <= 3; i++) sBox(g, .5, .02, 2.4, 0xffffff, 7.5 + i * .8, .03, -27);
      sSign(g, { shape: 'obligacion', icon: 'derecha' }, 7, 2.6, -22, 1.8);
      sSign(g, { shape: 'prohibicion', icon: 'izquierda', slash: true }, -7, 2.6, -34, 1.8);
      sSign(g, { shape: 'prohibicion', icon: 'retorno', slash: true }, 7, 2.6, -46, 1.8);
      sBox(g, .12, 2.6, .12, 0x8d939c, 7, 1.3, -22);
      sBox(g, .12, 2.6, .12, 0x8d939c, -7, 1.3, -34);
      for (let i = 0; i < 3; i++) sBox(g, .12, .02, 5, 0xffffff, 6.4, .03, -17 - i * 5);
      sTextPanel(v0, 'CAMBIO DE SENTIDO', -7, 3.4, -50, 6, 1.4);
      sTextPanel(v1, 'GIRO A LA IZQUIERDA', 7, 3.4, -55, 6, 1.4);
      sTextPanel(v2, 'ESTACIONAMIENTO', 7, 3.4, -15, 5, 1.4);
      sCar(v2, 0x1f5fbf, 8, -24, 0);
      break;
    }
    case 4: { // Inmovilizaciones y túneles
      sBox(g, 1, 7, 30, 0x6d6a66, -6.8, 3.5, -80);
      sBox(g, 1, 7, 30, 0x6d6a66, 6.8, 3.5, -80);
      sBox(g, 14.6, .8, 30, 0x5a5754, 0, 7.1, -80);
      for (let z = -68; z >= -92; z -= 8) sBox(g, .6, .08, .6, 0xfff1c1, 0, 6.7, z, .8);
      sTextPanel(g, 'TÚNEL', 7, 4.4, -64, 3.4, 1.4);
      sBox(g, .12, 4.4, .12, 0x8d939c, 7, 2.2, -64);
      for (let z = -24; z >= -34; z -= 5) { sTriangle(g, 6.2, z); sCone(g, 6.8, z - 2); }
      sCar(v0, 0x9aa0a8, 8, -28, 0);
      sBox(v0, .28, .16, .05, 0xffb000, 7.3, .68, -26.2, 1);
      sBox(v0, .28, .16, .05, 0xffb000, 8.7, .68, -26.2, 1);
      sCar(v1, 0x5a3a2a, 8, -34, 0);
      sCone(v1, 7.4, -30); sCone(v1, 8.6, -31);
      sCar(v2, 0x1f5fbf, -9, -26, 0);
      sCar(v2, 0x2e7d32, -9, -38, 0);
      break;
    }
    case 5: { // Adelantamiento
      sBox(g, 4, .02, 50, 0x41464f, -13, .005, -40);
      sBox(g, .12, .02, 50, 0xffffff, -11, .03, -40);
      sBox(g, .12, .02, 50, 0xffffff, -15, .03, -40);
      sBike(g, 6.2, -22, 0xd62828);
      sTextPanel(g, '1,5 m', 7.6, 3.4, -20, 2.6, 1.4);
      sSign(g, { shape: 'prohibicion', icon: 'adelantar', slash: true }, 7, 2.6, -40, 1.8);
      sBox(g, .12, 2.6, .12, 0x8d939c, 7, 1.3, -40);
      sCar(v0, 0x2e7d32, -13, -35, 0, 'truck');
      sCar(v0, 0x1f5fbf, -13, -65, Math.PI);
      sCar(v1, 0x9aa0a8, 7.5, -35, 0, 'truck');
      sTextPanel(v1, 'ADELANTAMIENTO', 7, 3.4, -50, 5, 1.4);
      sCar(v2, 0xe0a11b, -13, -30, 0, 'bus');
      sBike(v2, 6.2, -45, 0x1f5fbf);
      break;
    }
    case 6: { // Señales de peligro y prohibición
      const signRow: [number, number, Sign][] = [
        [7, -18, { shape: 'peligro', icon: 'curvas' }],
        [-7, -24, { shape: 'peligro', icon: 'resbaladizo' }],
        [7, -32, { shape: 'prohibicion', icon: 'adelantar', slash: true }],
        [-7, -40, { shape: 'prohibicion', text: '40' }],
        [7, -48, { shape: 'prohibicion', icon: 'camion' }],
        [-7, -56, { shape: 'prohibicion', icon: 'bici' }],
      ];
      for (const [x, z, spec] of signRow) {
        sSign(g, spec, x, 2.6, z, 1.7);
        sBox(g, .08, 2.6, .08, 0x8d939c, x, 1.3, z);
      }
      sBox(g, .12, 3, .12, 0x8d939c, 8, 1.5, -60);
      sBox(g, 3, .18, .12, 0xd62828, 8, 2.6, -60);
      for (let i = 0; i < 4; i++) sBox(g, .5, .18, .14, 0xffffff, 6.8 + i * .7, 2.6, -60);
      sTextPanel(v0, 'PELIGRO', 7, 3.6, -25, 4, 1.4);
      sTextPanel(v1, 'PROHIBIDO', -7, 3.6, -32, 4, 1.4);
      sTextPanel(v2, 'PASO A NIVEL', 7, 3.6, -62, 5, 1.4);
      break;
    }
    case 7: { // Obligación e información
      sSign(g, { shape: 'obligacion', icon: 'derecha' }, 7, 2.6, -20, 1.7);
      sSign(g, { shape: 'obligacion', icon: 'bici' }, -7, 2.6, -28, 1.7);
      sSign(g, { shape: 'informacion', icon: 'parking' }, 7, 2.6, -38, 1.7);
      sSign(g, { shape: 'informacion', icon: 'direccion' }, -7, 2.6, -48, 1.7);
      sBox(g, .08, 2.6, .08, 0x8d939c, 7, 1.3, -20);
      sBox(g, .08, 2.6, .08, 0x8d939c, -7, 1.3, -28);
      sBox(g, .08, 2.6, .08, 0x8d939c, 7, 1.3, -38);
      sBox(g, .08, 2.6, .08, 0x8d939c, -7, 1.3, -48);
      sBuilding(g, 4, 2.6, 3, 0xdce8f0, 10, -30);
      sCar(g, 0xf2c230, 8, -45, 0, 'bus');
      sTextPanel(g, 'BUS', 7.4, 3.6, -25, 3, 1.3);
      sTextPanel(v0, 'OBLIGACIÓN', 7, 3.6, -20, 5, 1.4);
      sTextPanel(v1, 'INFORMACIÓN', -7, 3.6, -38, 5, 1.4);
      sSign(v2, { shape: 'obligacion', icon: 'cadenas' }, 7, 2.6, -56, 1.7);
      sSign(v2, { shape: 'obligacion', icon: 'nieve' }, -7, 2.6, -56, 1.7);
      sTextPanel(v2, 'CADENAS', 8, 3.6, -60, 4, 1.4);
      break;
    }
    case 8: { // Arcén y carriles especiales
      sBox(g, .16, .02, 30, 0xffffff, 4.2, .03, -35);
      sSign(g, { shape: 'informacion', icon: 'vao' }, 7, 2.8, -36, 1.8);
      sTextPanel(g, 'BUS', 7.2, 3.6, -25, 3, 1.3);
      sBox(g, .12, 2.8, .12, 0x8d939c, 7, 1.4, -36);
      sBuilding(g, 4, 2.4, 3, 0xdce8f0, 10, -30);
      sCar(g, 0xf2c230, 8, -45, 0, 'bus');
      sBike(g, 6.2, -22, 0xd62828);
      sTextPanel(v0, 'CARRIL BUS', 7.2, 4.4, -30, 5, 1.4);
      sCar(v1, 0x2ecc71, 8, -35, 0);
      sPerson(v1, 0x1f5fbf, 6.8, -33, .8);
      sPerson(v1, 0xe0a11b, 9.2, -33, .8);
      sTextPanel(v1, 'VAO: 2 OCUPANTES', 7, 4.4, -40, 6, 1.4);
      sBox(v2, .14, .02, 30, 0xffffff, -1.6, .03, -40);
      sBox(v2, .14, .02, 30, 0xffffff, 1.6, .03, -40);
      sTextPanel(v2, 'REVERSIBLE', 7, 4.4, -50, 5, 1.4);
      break;
    }
    case 9: { // Prioridad
      sBox(g, 22, .02, 6, 0x41464f, -16, .005, -30);
      sBox(g, 22, .02, 6, 0x41464f, 16, .005, -30);
      for (let i = 0; i < 5; i++) { sBox(g, .5, .02, 2.2, 0xffffff, 7 + i * .9, .03, -30); sBox(g, .5, .02, 2.2, 0xffffff, -7 - i * .9, .03, -30); }
      sCar(g, 0x1f5fbf, -14, -30, Math.PI / 2);
      sCar(g, 0x2e7d32, 14, -30, -Math.PI / 2);
      sSign(g, { shape: 'ceda' }, 7, 2.4, -20, 1.6);
      sSign(g, { shape: 'stop' }, -7, 2.4, -20, 1.6);
      sTextPanel(v0, 'SIN SEÑALES', 7, 3.4, -22, 4.6, 1.4);
      sTextPanel(v1, 'CEDE EL PASO', -7, 3.4, -22, 5, 1.4);
      sTextPanel(v2, 'GLORIETA', 7, 3.4, -40, 4.2, 1.4);
      sSign(v2, { shape: 'obligacion', icon: 'glorieta' }, 7, 2.6, -44, 1.8);
      break;
    }
    case 10: { // Permisos y documentos
      sCar(g, 0x1f5fbf, 8, -32, 0);
      sBuilding(g, 4, 3, 4, 0xdce8f0, 13, -45);
      sTextPanel(g, 'TRÁFICO', 13, 2.4, -42.9, 3.6, 1.2);
      sBox(g, 3.2, 2.2, .15, 0xf7f3ea, 7.5, 3.1, -24);
      sBox(g, .4, .4, .02, 0x2ecc71, 6.8, 3.4, -23.9);
      sBox(g, .4, .4, .02, 0xf2c230, 7.5, 3.4, -23.9);
      sBox(g, .4, .4, .02, 0xd62828, 8.2, 3.4, -23.9);
      sBox(g, .12, 3, .12, 0x8d939c, 7.5, 1.5, -24);
      sTextPanel(g, '4 PAPELES', 7.5, 4.5, -24, 3.8, 1.2);
      const lTex = canvasTex(128, 128, k => { k.fillStyle = '#fff'; k.fillRect(0, 0, 128, 128); k.fillStyle = '#d62828'; k.font = 'bold 96px Arial'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('L', 64, 68); });
      const lPlate = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: lTex, transparent: true }));
      lPlate.position.set(6.6, 2, -20); g.add(lPlate);
      sBox(g, .08, 2, .08, 0x8d939c, 6.6, 1, -20);
      sTextPanel(v0, 'PERMISO', 7.5, 2.4, -20, 3.6, 1.2);
      sTextPanel(v1, 'ITV', 7.5, 2.4, -20, 2.6, 1.2);
      sTextPanel(v1, 'FAVORABLE', 7.5, 1.6, -20, 3.6, 1.2, '#1e8f4e');
      sTextPanel(v2, 'PUNTOS 8 · 12 · 15', 7.5, 3.8, -38, 5.4, 1.4);
      break;
    }
    case 11: { // Accidentes y primeros auxilios
      const car1 = sCar(g, 0x8d939c, 8, -30, 0); car1.rotation.z = .15;
      const car2 = sCar(g, 0xd62828, 11, -38, -.2); car2.rotation.z = -.1;
      for (let z = -22; z >= -38; z -= 4) sCone(g, 6.2, z);
      sTriangle(g, 6.2, -20); sTriangle(g, 6.8, -42);
      sCar(g, 0xffffff, 13, -50, 0, 'bus');
      sBox(g, .8, .15, .1, 0xd62828, 13, 2.4, -46.6); sBox(g, .15, .8, .1, 0xd62828, 13, 2.4, -46.6);
      sTextPanel(g, '112', 7.2, 3.6, -20, 2.6, 1.2);
      const b1 = sBox(g, .25, .25, .25, 0x2e6bff, 12.4, 2.8, -46.5, 1);
      const b2 = sBox(g, .25, .25, .25, 0xff3b30, 13.6, 2.8, -46.5, 1);
      sTextPanel(v0, 'ACCIDENTE', 7, 4.2, -45, 4.6, 1.4);
      sBox(v1, 1.2, .7, .6, 0xffffff, 7, 1.2, -24);
      sBox(v1, .3, .12, .05, 0xd62828, 7, 1.25, -23.6); sBox(v1, .12, .3, .05, 0xd62828, 7, 1.25, -23.6);
      sTextPanel(v1, 'BOTIQUÍN', 7, 2.2, -24, 3.6, 1.2);
      sPerson(v2, 0x2e7d32, 7, -24, .85);
      sTextPanel(v2, 'PAS', 7, 3.6, -26, 2.4, 1.2);
      anim = t => {
        const on = Math.floor(t / 350) % 2 === 0;
        (b1.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 1.4 : .05;
        (b2.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? .05 : 1.4;
      };
      break;
    }
    case 12: { // Seguridad, carga y pasajeros
      sCar(g, 0x1f5fbf, 8, -32, 0);
      sBox(g, 1.8, .12, 2.4, 0x333333, 8, 1.55, -32);
      sBox(g, 1.2, .5, .8, 0xe0a11b, 7.7, 1.85, -32.4);
      sBox(g, .8, .4, .7, 0x2e7d32, 8.5, 1.8, -31.6);
      sTextPanel(g, '1,35 m', 7.4, 3.4, -22, 3.4, 1.4);
      sTextPanel(g, '4 cm', -7, 3.4, -28, 2.8, 1.4);
      sSign(g, { shape: 'peligro', icon: 'ninos' }, -7, 2.6, -35, 1.7);
      sBox(g, .08, 2.6, .08, 0x8d939c, -7, 1.3, -35);
      sTextPanel(v0, 'CARGA', 8, 2.8, -40, 3.4, 1.4);
      sTextPanel(v1, 'SILLA INFANTIL', 8, 2.8, -40, 5.4, 1.4);
      sBox(v1, .6, .7, .6, 0xd62828, 6.8, .55, -24);
      sTextPanel(v2, 'CINTURÓN', 8, 2.8, -40, 4.4, 1.4);
      break;
    }
    case 13: { // ADAS y medio ambiente
      sCar(g, 0x2ecc71, 8, -32, 0);
      const rings = [sRing(g, 8, -32, 3), sRing(g, 8, -32, 5), sRing(g, 8, -32, 7)];
      sPerson(g, 0x1f5fbf, 6.2, -20, .9);
      sBike(g, 6.2, -24, 0xd62828);
      sTextPanel(g, '0 EMISIONES', 7.2, 3.4, -22, 5, 1.4);
      const wt = new THREE.Group(); wt.position.set(-14, 0, -38);
      wt.add(box(.25, 8, .25, 0xbfc5cc, 0, 4, 0));
      wt.add(mesh(new THREE.SphereGeometry(.4, 8, 6), 0xffffff, 0, 8, 0));
      const blades: THREE.Group[] = [];
      for (let i = 0; i < 3; i++) {
        const bg = new THREE.Group(); bg.position.set(0, 8, 0); bg.rotation.z = i * Math.PI * 2 / 3;
        bg.add(box(.18, 3.4, .12, 0xffffff, 0, 1.7, 0)); wt.add(bg); blades.push(bg);
      }
      g.add(wt);
      sTextPanel(v0, 'AEB', 8, 3.4, -20, 2.4, 1.2);
      sSign(v1, { shape: 'prohibicion', text: '40' }, 7, 2.6, -22, 1.7);
      sTextPanel(v1, 'TSR', 7, 3.6, -22, 2.4, 1.2);
      sBox(v2, 1.8, 2.4, 1.4, 0xdce8f0, 12, 1.2, -35);
      sTextPanel(v2, 'ECO', 8, 3.4, -40, 2.4, 1.2);
      anim = t => {
        rings.forEach((r, i) => {
          const s = 1 + Math.sin(t * .002 + i) * .05;
          r.scale.set(s, s, 1);
          (r.material as THREE.MeshBasicMaterial).opacity = .3 + .2 * Math.sin(t * .002 + i);
        });
        blades.forEach((b, i) => { b.rotation.z = i * Math.PI * 2 / 3 + t * .001; });
      };
      break;
    }
    case 14: { // Velocidad
      const speedSpecs: [number, number, string][] = [[7, -18, '30'], [-7, -28, '50'], [7, -38, '90'], [-7, -48, '120']];
      for (const [x, z, txt] of speedSpecs) {
        sSign(g, { shape: 'prohibicion', text: txt }, x, 2.6, z, 1.8);
        sBox(g, .08, 2.6, .08, 0x8d939c, x, 1.3, z);
      }
      sBox(g, 2.6, 1.4, .5, 0x9aa0a8, 8, 1.2, -35);
      sBox(g, 2.2, .8, .1, 0x111111, 8, 1.2, -34.7);
      const radarScreen = sTextPanel(g, '50', 8, 1.35, -34.6, 1.6, .7, '#111');
      for (let z = -20; z >= -60; z -= 10) sBox(g, .15, .8, .15, 0xffffff, 6.6, .4, z);
      sTextPanel(v0, 'ZONA 30', 7, 3.6, -18, 4, 1.4);
      sTextPanel(v1, 'CARRETERA 90', 7, 3.6, -28, 4.6, 1.4);
      sTextPanel(v2, 'AUTOPISTA 120', 7, 3.6, -38, 5, 1.4);
      anim = t => { (radarScreen.material as THREE.MeshBasicMaterial).opacity = .55 + .45 * Math.sin(t * .003); };
      break;
    }
    case 15: { // Luces
      sBox(g, 1, 6.5, 20, 0x6d6a66, -6.8, 3.25, -72);
      sBox(g, 1, 6.5, 20, 0x6d6a66, 6.8, 3.25, -72);
      sBox(g, 14.6, .8, 20, 0x5a5754, 0, 6.8, -72);
      for (let z = -64; z >= -82; z -= 6) { sBox(g, .25, .5, .25, 0xfff1c1, -6.25, 4.2, z, 1); sBox(g, .25, .5, .25, 0xfff1c1, 6.25, 4.2, z, 1); }
      sStreetLamp(g, 7, -22, true);
      sStreetLamp(g, -7, -40, true);
      sSign(g, { shape: 'peligro', icon: 'tunel' }, 7, 2.8, -58, 1.8);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: .08, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      for (const x of [-.65, .65]) {
        const beam = new THREE.Mesh(new THREE.ConeGeometry(3.2, 22, 12, 1, true), beamMat);
        beam.rotation.x = Math.PI / 2; beam.position.set(x, .7, -13); g.add(beam);
      }
      sTextPanel(v0, 'TÚNEL', 7, 3.8, -60.5, 3.4, 1.4);
      sTextPanel(v1, 'NOCHE', 7, 3.8, -22, 3, 1.4);
      sTextPanel(v2, 'NIEBLA', 7, 3.8, -22, 3.2, 1.4);
      break;
    }
    case 16: { // Alcohol, drogas, fatiga y sueño
      sBuilding(g, 6, 3.5, 5, 0x5a3a2a, 12, -38);
      sTextPanel(g, 'BAR', 12, 2.7, -35.4, 2.6, 1.2, '#8a1f1f');
      sTextPanel(g, '0,0', 7.2, 3.6, -22, 3, 1.4);
      sStreetLamp(g, 7, -20, true);
      sStreetLamp(g, -7, -35, true);
      const swerve = sCar(g, 0x8d939c, 8, -28, 0);
      sTextPanel(g, 'DESCANSO', 7.2, 3.6, -45, 4.4, 1.4);
      sTextPanel(v0, 'ALCOHOL', 7.2, 4.6, -22, 4, 1.4, '#8a1f1f');
      sTextPanel(v1, 'FATIGA', -7, 3.8, -30, 4, 1.4);
      sTextPanel(v2, 'SUEÑO', 7.2, 3.8, -52, 3.4, 1.4);
      anim = t => { swerve.position.x = 8 + Math.sin(t * .0012) * 1.1; };
      break;
    }
    case 17: { // Riesgos y distancias
      sCar(g, 0x1f5fbf, 8, -25, 0);
      sCar(g, 0x2e7d32, 8, -52, 0);
      for (let z = -30; z >= -48; z -= 4) sCone(g, 6.4, z);
      sTextPanel(g, '100 m', 7.4, 3.4, -35, 3, 1.4);
      sSign(g, { shape: 'peligro', icon: 'viento' }, -7, 2.6, -30, 1.7);
      sBike(g, 6.2, -20, 0xe0a11b);
      sPerson(g, 0x1f5fbf, 6.2, -18, .9);
      const ws = new THREE.Group(); ws.position.set(-7, 0, -30);
      ws.add(box(.1, 5, .1, 0x8d939c, 0, 2.5, 0));
      const sock = new THREE.Group(); sock.position.set(0, 5, 0);
      const sockCone = mesh(new THREE.ConeGeometry(.4, 2, 8), 0xff6b1a, 0, 0, 1.2); sockCone.rotation.x = Math.PI / 2; sock.add(sockCone); ws.add(sock); g.add(ws);
      sTextPanel(v0, 'DISTANCIA', 8, 3.6, -40, 4.4, 1.4);
      sTextPanel(v1, 'VIENTO', -7, 3.6, -30, 3.4, 1.4);
      sTextPanel(v2, 'NIEVE: 2ª', 7, 3.6, -55, 4.4, 1.4);
      anim = t => { sock.rotation.y = Math.sin(t * .0015) * .35; };
      break;
    }
    default: { // Motos y patinetes
      sCar(g, 0xd62828, 7, -30, 0, 'moto');
      sCar(g, 0x1f5fbf, 9, -40, 0, 'moto');
      sBike(g, 6.2, -20, 0x2e7d32);
      sSign(g, { shape: 'obligacion', icon: 'bici' }, -7, 2.6, -24, 1.7);
      sBox(g, .08, 2.6, .08, 0x8d939c, -7, 1.3, -24);
      sTextPanel(g, 'CASCO', 7.2, 3.4, -22, 3, 1.4);
      sTextPanel(g, '150 m', 7.2, 3.4, -48, 3, 1.4);
      sPerson(g, 0xe0a11b, 7, -30, 1);
      sBox(g, .12, .02, 30, 0xffffff, 5.4, .03, -35);
      sTextPanel(v0, 'MOTO', 7, 4.4, -30, 2.8, 1.4);
      sTextPanel(v1, 'VMP', 9, 4.4, -40, 2.8, 1.4);
      sTextPanel(v2, 'BICI', 6.2, 4, -20, 2.8, 1.4);
      break;
    }
  }
  g.userData.variants = [v0, v1, v2];
  return { g, anim };
}

const scenarios: Scenario[] = T.map((_, i) => buildScenario(i));

function hashSeed(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function pickVariant(tema: number, text: string, h: number): number {
  const t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  switch (tema) {
    case 0:
      if (t.includes('travesia') || t.includes('poblado') || t.includes('urbana')) return 1;
      if (t.includes('convencional') || t.includes('arcen')) return 2;
      return 0;
    case 1:
      if (t.includes('peat') || t.includes('paso')) return 0;
      if (t.includes('agente') || t.includes('policia')) return 1;
      if (t.includes('auxiliar') || t.includes('flecha')) return 2;
      break;
    case 2:
      if (t.includes('continua') || t.includes('linea')) return 0;
      if (t.includes('flecha') || t.includes('retorno')) return 1;
      if (t.includes('cebra') || t.includes('peat') || t.includes('paso')) return 2;
      break;
    case 3:
      if (t.includes('sentido') || t.includes('vuelta')) return 0;
      if (t.includes('izquierda') || t.includes('giro')) return 1;
      if (t.includes('estacion') || t.includes('bateria')) return 2;
      break;
    case 4:
      if (t.includes('incendio') || t.includes('fuego')) return 1;
      if (t.includes('mediana') || t.includes('atasco') || t.includes('trafico')) return 2;
      if (t.includes('triangulo') || t.includes('averia') || t.includes('parada')) return 0;
      break;
    case 5:
      if (t.includes('camion') || t.includes('grande') || t.includes('vulnerable')) return 0;
      if (t.includes('ciclista') || t.includes('1,5') || t.includes('bici')) return 2;
      if (t.includes('adelant')) return 1;
      break;
    case 6:
      if (t.includes('peligro') || t.includes('curva') || t.includes('resbal')) return 0;
      if (t.includes('prohib') || t.includes('camion') || t.includes('40')) return 1;
      if (t.includes('paso a nivel') || t.includes('nivel')) return 2;
      break;
    case 7:
      if (t.includes('obligacion') || t.includes('obligatorio') || t.includes('bici') || t.includes('cadena')) return 0;
      if (t.includes('informacion') || t.includes('parking') || t.includes('sentido')) return 1;
      if (t.includes('nieve') || t.includes('invierno') || t.includes('copo')) return 2;
      break;
    case 8:
      if (t.includes('bus') || t.includes('arcen')) return 0;
      if (t.includes('vao') || t.includes('ocupante')) return 1;
      if (t.includes('reversible')) return 2;
      break;
    case 9:
      if (t.includes('sin senal') || t.includes('sin ninguna') || t.includes('derecha')) return 0;
      if (t.includes('ceda') || t.includes('stop') || t.includes('paso')) return 1;
      if (t.includes('glorieta')) return 2;
      break;
    case 10:
      if (t.includes('itv')) return 1;
      if (t.includes('punto')) return 2;
      return 0;
    case 11:
      if (t.includes('botiquin') || t.includes('quemadura') || t.includes('rcp') || t.includes('hemorragia') || t.includes('agua')) return 1;
      if (t.includes('pas') || t.includes('socorrer') || t.includes('proteger') || t.includes('alertar')) return 2;
      return 0;
    case 12:
      if (t.includes('silla') || t.includes('nino') || t.includes('1,35') || t.includes('airbag')) return 1;
      if (t.includes('cinturon') || t.includes('reposacabezas') || t.includes('chaleco') || t.includes('carga')) return 2;
      return 0;
    case 13:
      if (t.includes('tsr') || t.includes('senal') || t.includes('adas')) return 1;
      if (t.includes('eco') || t.includes('emision') || t.includes('contamin') || t.includes('etiqueta')) return 2;
      return 0;
    case 14:
      if (t.includes('30') || t.includes('urbana') || t.includes('plataforma')) return 0;
      if (t.includes('90') || t.includes('convencional')) return 1;
      if (t.includes('120') || t.includes('autopista') || t.includes('autovia')) return 2;
      break;
    case 15:
      if (t.includes('tunel')) return 0;
      if (t.includes('noche') || t.includes('posicion') || t.includes('larga') || t.includes('corto')) return 1;
      if (t.includes('niebla') || t.includes('lluvia') || t.includes('antiniebla')) return 2;
      break;
    case 16:
      if (t.includes('alcohol') || t.includes('tasa') || t.includes('0,25')) return 0;
      if (t.includes('fatiga') || t.includes('cansancio')) return 1;
      if (t.includes('sueno') || t.includes('dormir')) return 2;
      break;
    case 17:
      if (t.includes('viento')) return 1;
      if (t.includes('nieve') || t.includes('marcha') || t.includes('bajada')) return 2;
      if (t.includes('distancia') || t.includes('100')) return 0;
      break;
    case 18:
      if (t.includes('vmp') || t.includes('patinete')) return 1;
      if (t.includes('bici') || t.includes('ciclo')) return 2;
      return 0;
  }
  return h % 3;
}
function applyAtmosphere(tema: number) {
  const night = tema === 15 || tema === 16;
  if (night) {
    S.background = nightSky;
    fog.color.setHex(0x141b2e); fog.near = 25; fog.far = 150;
    sun.intensity = .25; sun.color.setHex(0x9fb4e0);
    hemi.intensity = .45; hemi.color.setHex(0x415375); hemi.groundColor.setHex(0x161622);
    R.toneMappingExposure = .9;
    sunHalo.visible = false; sunCore.visible = false; skyGlow.visible = false; stars.visible = true;
    clouds.forEach(c => { c.visible = false; });
  } else {
    S.background = sunsetSky;
    fog.color.copy(BASE.fog); fog.near = BASE.fogNear; fog.far = BASE.fogFar;
    sun.intensity = BASE.sunIntensity; sun.color.copy(BASE.sun);
    hemi.intensity = BASE.hemiIntensity; hemi.color.copy(BASE.hemiSky); hemi.groundColor.copy(BASE.hemiGround);
    R.toneMappingExposure = BASE.exposure;
    sunHalo.visible = true; sunCore.visible = true; skyGlow.visible = true; stars.visible = false;
    clouds.forEach(c => { c.visible = true; });
  }
}
function showScenario(tema: number, seed: string) {
  if (tema < 0 || tema >= scenarios.length) return;
  const h = hashSeed(seed);
  scenarios.forEach((s, i) => { s.g.visible = i === tema; });
  decor.forEach(o => { o.visible = false; });
  activeScenario = tema;
  const active = scenarios[tema];
  const xoff = (tema === 4 || tema === 15) ? 0 : (((h >>> 7) % 5) - 2) * .25;
  active.g.position.set(xoff, 0, -((h >>> 3) % 6));
  const vars = active.g.userData.variants as THREE.Group[] | undefined;
  if (vars) {
    const pick = pickVariant(tema, seed, h) % vars.length;
    vars.forEach((v, i) => { v.visible = i === pick; });
  }
  applyAtmosphere(tema);
  if (tema !== 15 && tema !== 16) {
    sun.color.setHex([0xffb066, 0xffbd72, 0xffa45f][h % 3]);
    fog.color.setHex([0xe6a173, 0xe8ad7d, 0xdc946c][(h >>> 2) % 3]);
    R.toneMappingExposure = BASE.exposure + (((h >>> 5) % 5) - 2) * .015;
  }
}
function hideScenarios() {
  scenarios.forEach(s => { s.g.visible = false; });
  decor.forEach(o => { o.visible = true; });
  activeScenario = -1;
  applyAtmosphere(-1);
}

// ---------- Práctica libre con coche profesional ----------
const DRIVE_X = 300;
const driveWorld = new THREE.Group(); driveWorld.visible = false; S.add(driveWorld);
{
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshStandardMaterial({ color: 0x7d8c43, roughness: 1 }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(DRIVE_X, -.02, 0); grass.receiveShadow = true; driveWorld.add(grass);
  const tarmac = new THREE.Mesh(new THREE.PlaneGeometry(110, 90), new THREE.MeshStandardMaterial({ color: 0x454a54, roughness: .95 }));
  tarmac.rotation.x = -Math.PI / 2; tarmac.position.set(DRIVE_X, .005, 0); tarmac.receiveShadow = true; driveWorld.add(tarmac);
  const curbs: [number, number, number, number][] = [[112, .4, DRIVE_X, -45.2], [112, .4, DRIVE_X, 45.2], [.4, 90, DRIVE_X - 55.2, 0], [.4, 90, DRIVE_X + 55.2, 0]];
  for (const [w, d, x, z] of curbs) sBox(driveWorld, w, .2, d, 0xbfc5cc, x, .1, z);
  for (let z = -40; z <= 40; z += 6) sBox(driveWorld, .16, .02, 3, 0xffffff, DRIVE_X, .03, z);
  for (let i = 0; i < 4; i++) {
    const z = -32 + i * 7;
    sBox(driveWorld, .12, .02, 5, 0xffffff, DRIVE_X + 30, .03, z);
    sBox(driveWorld, .12, .02, 5, 0xffffff, DRIVE_X + 38, .03, z);
    sBox(driveWorld, 8, .02, .12, 0xffffff, DRIVE_X + 34, .03, z - 2.5);
  }
  for (let i = 0; i < 5; i++) sCone(driveWorld, DRIVE_X - 18, -20 + i * 10);
  sBox(driveWorld, 10, .02, .5, 0xffffff, DRIVE_X, .03, -35);
  sSign(driveWorld, { shape: 'stop' }, DRIVE_X + 5.5, 2.2, -35, 1.6);
  sBox(driveWorld, .1, 2.2, .1, 0x8d939c, DRIVE_X + 5.5, 1.1, -35);
  sSign(driveWorld, { shape: 'obligacion', icon: 'derecha' }, DRIVE_X - 5.5, 2.2, -35, 1.6);
  sBox(driveWorld, .1, 2.2, .1, 0x8d939c, DRIVE_X - 5.5, 1.1, -35);
  sBuilding(driveWorld, 8, 4, 6, 0xf7f3ea, DRIVE_X + 42, -60);
  sTextPanel(driveWorld, 'AUTOESCUELA', DRIVE_X + 42, 4.6, -56.9, 6, 1.4);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    const n = 10 + Math.floor(Math.random() * 7);
    for (let j = 0; j < n; j++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random());
      const s = new THREE.Sprite(cloudMats[Math.floor(Math.random() * cloudMats.length)]);
      s.position.set(Math.cos(a) * r * 20, rand(-1, 1) * 4 + (1 - r) * 5, Math.sin(a) * r * 9);
      const size = rand(16, 30) * (1.05 - r * .3);
      s.scale.set(size, size * rand(.45, .62), 1); g.add(s);
    }
    g.position.set(DRIVE_X + rand(-70, 70), rand(26, 40), rand(-150, -50)); driveWorld.add(g);
  }
}
const driveBuild = buildCar(0xf2f2f2, true);
const driveCar = driveBuild.group;
driveCar.position.set(DRIVE_X, 0, 20); driveCar.visible = false; S.add(driveCar);

const drive = {
  speed: 0, steer: 0, cam: 0, lights: false, signal: 0, running: false,
  up: false, down: false, left: false, right: false, hand: false,
};
function setDriveLighting(on: boolean) {
  if (on) { sun.target.position.set(DRIVE_X, 0, 0); sun.position.set(DRIVE_X - 26, 15, 8); }
  else { sun.target.position.set(0, 0, 0); sun.position.set(-26, 15, 8); }
  sun.target.updateMatrixWorld();
  sun.shadow.camera.updateProjectionMatrix();
}
function updateDriveLights() {
  const blink = Math.floor(performance.now() / 380) % 2 === 0;
  for (const m of driveBuild.head) m.emissiveIntensity = drive.lights ? 1.4 : .05;
  for (const m of driveBuild.brake) m.emissiveIntensity = drive.down ? 1.6 : .35;
  for (const m of driveBuild.left) m.emissiveIntensity = drive.signal === -1 && blink ? 1.6 : .02;
  for (const m of driveBuild.right) m.emissiveIntensity = drive.signal === 1 && blink ? 1.6 : .02;
  driveBuild.spotL.visible = drive.lights;
  driveBuild.spotR.visible = drive.lights;
}
function toggleDriveLights() { drive.lights = !drive.lights; updateDriveLights(); }
function toggleDriveSignal(d: number) { drive.signal = drive.signal === d ? 0 : d; }
function cycleDriveCamera() { drive.cam = (drive.cam + 1) % 3; }

function updateDriveCamera(dt: number) {
  const yaw = driveCar.rotation.y;
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  if (drive.cam === 0) {
    const back = new THREE.Vector3(-fwd.x * 8.5, 3.4, -fwd.z * 8.5);
    const target = driveCar.position.clone().add(back);
    C.position.lerp(target, 1 - Math.exp(-dt * 4));
    const look = driveCar.position.clone().add(fwd.clone().multiplyScalar(6)); look.y = 1.2;
    C.lookAt(look);
  } else if (drive.cam === 1) {
    const pos = driveCar.position.clone().add(new THREE.Vector3(0, 1.28, -1.9).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
    C.position.copy(pos);
    const look = driveCar.position.clone().add(fwd.clone().multiplyScalar(20)); look.y = 1.1;
    C.lookAt(look);
  } else {
    const pos = driveCar.position.clone().add(new THREE.Vector3(0, 1.18, .15).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
    C.position.copy(pos);
    const look = driveCar.position.clone().add(fwd.clone().multiplyScalar(20)); look.y = 1.2;
    C.lookAt(look);
  }
}
function updateDrive(dt: number) {
  if (!drive.running) return;
  if (drive.up) drive.speed += 7 * dt;
  if (drive.down) {
    if (drive.speed > .2) drive.speed -= 13 * dt;
    else drive.speed -= 4 * dt;
  }
  if (!drive.up && !drive.down) drive.speed -= Math.sign(drive.speed) * Math.min(Math.abs(drive.speed), 1.2 * dt);
  if (drive.hand) drive.speed -= Math.sign(drive.speed) * Math.min(Math.abs(drive.speed), 16 * dt);
  drive.speed = Math.max(-8, Math.min(30, drive.speed));
  const steerTarget = (drive.left ? 1 : 0) - (drive.right ? 1 : 0);
  drive.steer += (steerTarget - drive.steer) * Math.min(1, dt * 8);
  if (Math.abs(drive.speed) > .05) {
    const yawRate = (drive.speed / 2.6) * Math.tan(drive.steer * .55);
    driveCar.rotation.y += yawRate * dt;
    driveCar.position.x += -Math.sin(driveCar.rotation.y) * drive.speed * dt;
    driveCar.position.z += -Math.cos(driveCar.rotation.y) * drive.speed * dt;
  }
  driveCar.position.x = Math.max(DRIVE_X - 50, Math.min(DRIVE_X + 50, driveCar.position.x));
  driveCar.position.z = Math.max(-42, Math.min(42, driveCar.position.z));
  for (const w of driveBuild.wheels) w.rotation.x -= drive.speed * dt / .38;
  for (const p of driveBuild.front) p.rotation.y = drive.steer * .55;
  updateDriveLights();
  updateDriveCamera(dt);
  const kmh = Math.round(Math.abs(drive.speed) * 3.6);
  const gear = drive.speed < -.2 ? 'R' : Math.abs(drive.speed) < .2 ? 'N' : kmh < 20 ? '1' : kmh < 45 ? '2' : '3';
  $('h2').textContent = `${kmh} km/h · ${gear} · ${['Persecución', 'Capó', 'Cockpit'][drive.cam]} · Luces ${drive.lights ? 'ON' : 'OFF'}`;
}
function startDrive() {
  st = 'drive'; hideScenarios(); gates.visible = false; signBoard.visible = false; stopGroup.visible = false;
  decor.forEach(o => { o.visible = false; });
  clouds.forEach(c => { c.visible = false; });
  car.visible = false; driveWorld.visible = true; driveCar.visible = true;
  routeGroup.visible = false;
  setDriveLighting(true);
  driveCar.position.set(DRIVE_X, 0, 20); driveCar.rotation.y = 0;
  drive.speed = 0; drive.steer = 0; drive.cam = 0; drive.lights = false; drive.signal = 0; drive.running = false;
  drive.up = drive.down = drive.left = drive.right = drive.hand = false;
  C.position.set(DRIVE_X, 4, 28); C.lookAt(DRIVE_X, 1, 10);
  $('hud').classList.remove('hide'); $('h1').textContent = 'Práctica libre'; $('h2').textContent = '0 km/h · N';
  $('q').classList.add('hide'); $('answer').classList.add('hide');
  ov(`<h2>Práctica libre</h2>
  <p>Conduce el coche de autoescuela por el circuito. Acelera, frena, gira, aparca y prueba las luces e intermitentes.</p>
  <p class="m">Teclado: WASD o flechas. ESPACIO: freno de mano. L: luces. Q/E: intermitentes. C: cámara. ESC: salir.</p>
  <p class="m">Móvil: ▲ acelerar, ◀ ▶ girar y FRENAR.</p>
  <div class="nav"><button class="sec" data-a="driveexit">Volver</button><button data-a="drivestart">Empezar</button></div>`);
  controls();
}
function beginDrive() { drive.running = true; ov(''); controls(); }
function endDriveAndHome() {
  drive.running = false; driveWorld.visible = false; driveCar.visible = false; car.visible = true;
  setDriveLighting(false);
  C.position.set(0, 5, 9); C.lookAt(0, 1.2, -14);
  nav('home');
}

// ---------- Experiencias 3D guiadas (aros + preguntas) ----------
const ROUTE_N = 4;
const ROUTE_SPOTS: [number, number][] = [[300, -30], [266, -4], [300, 26], [336, -2]];
const routeGroup = new THREE.Group(); routeGroup.visible = false; driveWorld.add(routeGroup);
const routeMat = new THREE.MeshStandardMaterial({ color: 0xffc94d, emissive: 0xff9a1f, emissiveIntensity: 1.1, roughness: .35 });
const routeRings = ROUTE_SPOTS.map(([x, z]) => {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, .22, 10, 32), routeMat);
  ring.rotation.x = -Math.PI / 2; ring.position.set(x, .14, z); routeGroup.add(ring); return ring;
});
const routeArrow = new THREE.Mesh(new THREE.ConeGeometry(.85, 1.6, 4), new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffa000, emissiveIntensity: 1.5 }));
routeArrow.rotation.x = Math.PI; routeArrow.position.y = 4.8; routeGroup.add(routeArrow);
const route = {
  tema: 0, idx: 0, correct: 0, q: [] as Q[], fails: [] as Q[],
  paused: true, feedback: false, started: false, done: false,
};

function setRouteTarget() {
  const ring = routeRings[route.idx];
  routeArrow.visible = !!ring && !route.done;
  if (ring) routeArrow.position.set(ring.position.x, 4.8, ring.position.z);
  routeGroup.visible = true;
}
function startRoute(ti: number) {
  st = 'route'; hideScenarios(); gates.visible = false; signBoard.visible = false; stopGroup.visible = false;
  decor.forEach(o => { o.visible = false; });
  clouds.forEach(c => { c.visible = false; });
  car.visible = false; driveWorld.visible = true; driveCar.visible = true;
  setDriveLighting(true);
  route.tema = ti; route.idx = 0; route.correct = 0; route.fails = [];
  route.paused = true; route.feedback = false; route.started = false; route.done = false;
  const len = T[ti].q.length, start = (ti * 5) % len;
  route.q = [0, 1, 2, 3].map(k => shuffleQ(T[ti].q[(start + k * 3) % len]));
  driveCar.position.set(DRIVE_X, 0, 20); driveCar.rotation.y = 0;
  drive.speed = 0; drive.steer = 0; drive.cam = 0; drive.lights = false; drive.signal = 0; drive.running = false;
  drive.up = drive.down = drive.left = drive.right = drive.hand = false;
  C.position.set(DRIVE_X, 4, 28); C.lookAt(DRIVE_X, 1, 10);
  setRouteTarget();
  $('hud').classList.remove('hide');
  const { num, name } = temaName(ti);
  $('h1').textContent = `Experiencia 3D · ${num}`; $('h2').textContent = `0 km/h · Aro 1 de ${ROUTE_N}`;
  $('q').classList.add('hide'); $('answer').classList.add('hide');
  ov(`<h2>${name}</h2>
  <p>Conduce hasta los ${ROUTE_N} aros del circuito, <b>detente dentro</b> y responde una pregunta del tema. Necesitas 3 de ${ROUTE_N} para superarlo.</p>
  <p class="m">WASD o flechas para conducir · FRENAR o S para detenerte · L luces · Q/E intermitentes · C cámara · ESC salir.</p>
  <p class="m">El aro con la flecha amarilla marca el siguiente punto.</p>
  <div class="nav"><button class="sec" data-a="routehome">Inicio</button><button data-a="routestart">Empezar</button></div>`);
  controls();
}
function beginRoute() {
  route.started = true; route.paused = false; route.feedback = false;
  drive.running = true; ov(''); controls();
}
function arriveRoute() {
  route.paused = true; route.feedback = false;
  drive.running = false; drive.speed = 0;
  drive.up = drive.down = drive.left = drive.right = drive.hand = false;
  routeArrow.visible = false; controls();
  const q = route.q[route.idx];
  ov(`<h2>Aro ${route.idx + 1} de ${route.q.length}</h2>
  <p class="m">Te has detenido en el aro. Elige la respuesta correcta para continuar.</p>
  <p><b>${q[0]}</b></p>
  <div class="list">${q[1].map((o, i) => `<button class="row" data-a="rq:${i}"><span><b>${ABC[i]}</b>${o}</span></button>`).join('')}</div>`);
}
function rqAnswer(i: number) {
  if (!route.paused || route.feedback || route.done) return;
  const q = route.q[route.idx], good = i === q[2];
  route.feedback = true;
  if (good) route.correct++; else route.fails.push(q);
  const last = route.idx + 1 >= route.q.length;
  ov(`<h2 class="${good ? 'ok' : 'bad'}">${good ? '¡Correcto!' : 'No es esa'}</h2>
  <p class="m">${q[0]}</p>
  ${good ? '' : `<p>La correcta es <b>${ABC[q[2]]}: ${q[1][q[2]]}</b></p>`}
  <p>${q[3]}</p>
  <div class="nav"><span></span><button data-a="rqcont">${last ? 'Ver resultado' : 'Siguiente aro'}</button></div>`);
}
function rqContinue() {
  if (!route.paused || !route.feedback || route.done) return;
  route.feedback = false; route.idx++;
  if (route.idx >= route.q.length) return finishRoute();
  route.paused = false; drive.running = true; ov(''); controls(); setRouteTarget();
}
function finishRoute() {
  route.done = true; route.paused = true; drive.running = false; drive.speed = 0;
  routeGroup.visible = false; routeArrow.visible = false; controls();
  const total = route.q.length, pass = route.correct >= 3;
  saveBest(`r${route.tema}`, route.correct);
  const { num, name } = temaName(route.tema);
  ov(`<h2 class="${pass ? 'ok' : 'bad'}">${pass ? '¡Experiencia superada!' : 'Sigue practicando'}</h2>
  <p>${route.correct} de ${total} preguntas correctas en la experiencia de ${num}: ${name}.</p>
  ${route.fails.length ? `<details><summary>Repasa tus fallos (${route.fails.length})</summary><ul>${route.fails.map(q => `<li>${q[0]} <b>${q[1][q[2]]}</b></li>`).join('')}</ul></details>` : ''}
  <div class="nav"><button class="sec" data-a="routehome">Inicio</button><button class="sec" data-a="routelist">Experiencias</button><button data-a="routeretry">Repetir</button></div>`);
}
function stopRoute() {
  route.paused = true; route.done = true; route.started = false;
  drive.running = false; drive.speed = 0;
  drive.up = drive.down = drive.left = drive.right = drive.hand = false;
  driveWorld.visible = false; driveCar.visible = false; car.visible = true;
  routeGroup.visible = false;
  setDriveLighting(false);
  hideScenarios();
}
function exitRoute() { stopRoute(); nav('home'); }
function updateRoute(dt: number) {
  const now = performance.now();
  routeRings.forEach((r, i) => {
    const active = i === route.idx && !route.done;
    const s = active ? 1 + Math.sin(now * .005) * .06 : 1;
    r.scale.set(s, s, 1);
  });
  if (route.paused || route.done || !route.started) return;
  updateDrive(dt);
  const ring = routeRings[route.idx];
  if (!ring) return;
  routeArrow.position.set(ring.position.x, 4.8 + Math.sin(now * .003) * .3, ring.position.z);
  routeArrow.rotation.y += dt * 2.5;
  const dx = driveCar.position.x - ring.position.x, dz = driveCar.position.z - ring.position.z;
  if (Math.hypot(dx, dz) < 5.2 && Math.abs(drive.speed) < 1.6) { arriveRoute(); return; }
  const kmh = Math.round(Math.abs(drive.speed) * 3.6);
  $('h2').textContent = `${kmh} km/h · Aro ${route.idx + 1} de ${route.q.length} · detente en el aro`;
}

// ---------- Estado ----------
let st: State = 'menu', mode: Mode = 'tema', sel = 0;
let list: Q[] = [], tags: number[] = [], qi = 0, ok = 0, fails: [Q, number][] = [];
let lane = 1;
let signQueue: SQ[] = [];
let deadline = 0;

// ---------- Práctica: frenada y STOP ----------
const BRAKE_CFG = [
  { v: 50, d: 120, grip: 8, label: 'Asfalto seco' },
  { v: 70, d: 170, grip: 5.5, label: 'Asfalto mojado' },
  { v: 90, d: 230, grip: 8, label: 'Asfalto seco, más velocidad' },
];
let brakeRound = 0, brakeScore = 0, brakeSpeed = 0, brakeBraking = false, brakeRunning = false;
let brakeGrip = 8, brakeStartKmh = 0, brakeLabel = '';

// ---------- Utilidades ----------
function shuffle<T>(a: T[]): T[] { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function shuffleQ(q: Q): Q {
  const order = [0, 1, 2]; shuffle(order);
  const o = [q[1][order[0]], q[1][order[1]], q[1][order[2]]] as [string, string, string];
  return [q[0], o, order.indexOf(q[2]) as 0 | 1 | 2, q[3]];
}
function exam(e: number) {
  let seed = 1000 + e * 7919;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
  const all: { q: Q; t: number }[] = [];
  T.forEach((tm, ti) => tm.q.forEach(x => all.push({ q: x, t: ti })));
  const pick: { q: Q; t: number }[] = [];
  T.forEach((_, ti) => {
    const idx = all.map((x, i) => x.t === ti ? i : -1).filter(i => i >= 0);
    if (idx.length) { const i = idx[Math.floor(rnd() * idx.length)]; pick.push(all[i]); all.splice(i, 1); }
  });
  while (pick.length < EXAM_N && all.length) { const i = Math.floor(rnd() * all.length); pick.push(all[i]); all.splice(i, 1); }
  shuffle(pick);
  return { q: pick.map(x => x.q), t: pick.map(x => x.t) };
}

function ov(h: string) { $('ov').classList.toggle('lesson', st === 'lesson'); $('ov').innerHTML = h; $('ov').classList.toggle('hide', !h); $('ov').scrollTop = 0; }
const row = (r: string, title: string, sub: string, badge = '') =>
  `<button class="row" data-r="${r}"><span><b>${title}</b><small>${sub}</small></span>${badge ? `<em>${badge}</em>` : ''}</button>`;
const back = (r: string, label: string) => `<button class="back" data-r="${r}">‹ ${label}</button>`;
const score = (k: string, n: number) => k in best ? `${best[k]}/${n}` : 'Sin hacer';
const brakeScoreText = () => 'brake' in best ? `${best['brake']}/${BRAKE_N}` : 'Sin hacer';

function controls() {
  const qState = st === 'approach' || st === 'choose' || st === 'go';
  const driving = st === 'drive' || st === 'route';
  $('pad').classList.toggle('hide', !qState && !(driving && drive.running));
  $('brake').classList.toggle('hide', !((st === 'brake' && brakeRunning) || (driving && drive.running)));
  $('exit').classList.toggle('hide', !driving);
  const upBtn = document.querySelector<HTMLButtonElement>('#pad button[data-k="u"]');
  if (upBtn) upBtn.textContent = driving ? '▲' : '✔';
  if (!qState) $('answer').classList.add('hide');
}

// ---------- Navegación por niveles ----------
function nav(r: string) {
  const [k, a, b] = r.split(':');
  if (k === 'lesson') return lesson(+a);
  if (k === 'test') return start('tema', +a);
  if (k === 'exam') return start('exam', +a);
  if (k === 'signs') return start('signs', 0);
  if (k === 'brake') return startBrake();
  if (k === 'drive') return startDrive();
  if (k === 'route') {
    if (a !== undefined) return startRoute(+a);
    stopRoute(); st = 'menu'; gates.visible = false; signBoard.visible = false; stopGroup.visible = false; deadline = 0;
    $('q').classList.add('hide'); $('hud').classList.add('hide'); controls();
    C.position.set(0, 5, 9); C.lookAt(0, 1.2, -14);
    return showRoutes();
  }
  if (k === 'plan') { hideScenarios(); return showPlan(); }
  st = 'menu'; gates.visible = false; signBoard.visible = false; stopGroup.visible = false; brakeRunning = false; deadline = 0;
  hideScenarios();
  $('q').classList.add('hide'); $('hud').classList.add('hide'); controls();
  if (k === 'home') ov(`<h1>Autoescuela 3D</h1><p class="m">Permiso B · 19 temas con los apuntes de Autoescuela Torcal (PDF de Ángel y PDFs de los temas 5-7 y 11-13).</p>
    <p class="banner">Curso intensivo: cada día, 1 bloque de apuntes + tests de sus temas + 1 examen de 30.</p><div class="list">
    ${row('blocks:lec', 'Lecciones', 'Apuntes oficiales y trucos de examen')}
    ${row('blocks:tema', 'Tests por tema', 'Responde conduciendo, con explicación en cada pregunta')}
    ${row('exams', 'Exámenes DGT', '30 preguntas · 30 min · 27 aciertos para aprobar')}
    ${row('signs', 'Señales al volante', '12 señales: conduce y elige el significado correcto', score('sgn', SIGNS_N))}
    ${row('brake', 'Práctica: frenada y STOP', 'Frena en la zona verde antes de la línea', brakeScoreText())}
    ${row('drive', 'Práctica libre: coche y circuito', 'Conduce, aparca y usa luces e intermitentes')}
    ${row('route', 'Experiencias 3D por tema', 'Aros + preguntas con el coche, una por cada tema', `${T.filter((_, i) => `r${i}` in best).length}/19`)}
    ${row('plan', 'Plan intensivo', 'Cómo aprovechar la última semana y media')}</div>
    <p class="m" style="margin-top:10px">Lecciones, tests y exámenes son de teoría; las cuatro prácticas siguientes se juegan con el coche.</p>`);
  else if (k === 'blocks') ov(`${back('home', 'Inicio')}<h2>${a === 'lec' ? 'Lecciones' : 'Tests por tema'}</h2><div class="list">
    ${BLOCKS.map((B, i) => row(`temas:${a}:${i}`, B.n, `Temas ${B.t[0] + 1} a ${B.t[B.t.length - 1] + 1}`)).join('')}</div>`);
  else if (k === 'temas') {
    const B = BLOCKS[+b];
    ov(`${back(`blocks:${a}`, 'Bloques')}<h2>${B.n}</h2><div class="list">${B.t.map(ti => {
      const { num, name } = temaName(ti), n = T[ti].q.length;
      return a === 'lec' ? row(`lesson:${ti}`, name, num, `${T[ti].notes.length} apuntes`) : row(`test:${ti}`, name, num, score(`t${ti}`, n));
    }).join('')}</div>`);
  } else if (k === 'exams') ov(`${back('home', 'Inicio')}<h2>Exámenes</h2><p class="m">30 preguntas, 30 minutos y máximo 3 fallos, como en la DGT.</p><div class="list">
    ${Array.from({ length: 4 }, (_, e) => row(`exam:${e}`, `Examen ${e + 1}`, `${EXAM_N} preguntas de los 19 temas`, score(`e${e}`, EXAM_N))).join('')}</div>`);
}

function showPlan() {
  ov(`${back('home', 'Inicio')}<h2>Plan intensivo</h2>
  <ol class="notes">
    <li><b>Días 1-3:</b> Temas 1-6. Lee los apuntes y haz el test de cada tema; no pases con menos del 80 %.</li>
    <li><b>Días 4-6:</b> Temas 7-12. Apuntes, test y un examen DGT al día.</li>
    <li><b>Días 7-9:</b> Temas 13-19. Apuntes, test y examen; repite los temas con más fallos.</li>
    <li><b>Días 10-11:</b> Un examen completo por la mañana y otro por la tarde. Repasa solo los fallos.</li>
    <li><b>Último día:</b> Señales al volante, frenada y STOP y repaso de apuntes. Duerme bien.</li>
  </ol>
  <p class="banner">Regla de oro: 27 de 30. Si fallas más de 3, vuelve al tema antes de hacer otro examen.</p>
  <div class="nav"><button data-r="home">Volver al inicio</button></div>`);
}

function showRoutes() {
  ov(`${back('home', 'Inicio')}<h2>Experiencias 3D por tema</h2>
  <p class="m">Conduce el coche de autoescuela hasta 4 aros, detente dentro y responde una pregunta de cada tema. Con 3 aciertos se supera.</p>
  <div class="list">${T.map((_, i) => row(`route:${i}`, temaName(i).name, temaName(i).num, score(`r${i}`, ROUTE_N))).join('')}</div>`);
}

function lesson(i: number) {
  st = 'lesson'; sel = i; gates.visible = false; signBoard.visible = false; stopGroup.visible = false;
  showScenario(i, T[i].n);
  $('q').classList.add('hide'); $('hud').classList.add('hide'); controls();
  const t = T[i], { num, name } = temaName(i);
  ov(`${back(`temas:lec:${blockOf(i)}`, 'Temas')}<h2>${num}: ${name}</h2>
  <p class="m">Apuntes oficiales · Autoescuela Torcal (PDF de Ángel y PDFs de los temas 5-7 y 11-13)</p>
  <ul class="notes">${t.notes.map(n => `<li>${n}</li>`).join('')}</ul>
  <div class="nav"><button class="sec" data-r="home">Inicio</button><button class="sec" data-r="route:${i}">Experiencia 3D</button><button data-r="test:${i}">Hacer el test del tema</button></div>`);
}

function start(m: Mode, i: number) {
  mode = m; sel = i;
  if (m === 'exam') { const e = exam(i); list = e.q; tags = e.t; deadline = performance.now() + EXAM_TIME * 1000; }
  else if (m === 'signs') {
    signQueue = shuffle(SIGN_Q.slice()).slice(0, SIGNS_N).map(x => ({ sign: x.sign, q: shuffleQ(x.q) }));
    list = signQueue.map(x => x.q); tags = list.map(() => 0); deadline = 0;
  } else { list = T[i].q.slice(); tags = list.map(() => i); deadline = 0; }
  qi = ok = 0; fails = []; $('hud').classList.remove('hide'); ov(''); next();
}

function next() {
  if (qi >= list.length) return end();
  const [text, opts] = list[qi];
  if (mode === 'signs') showScenario(1, list[qi][0]);
  else showScenario(tags[qi], list[qi][0]);
  $('qt').textContent = text;
  $('ops').innerHTML = opts.map((o, i) => `<li data-i="${i}"><b>${ABC[i]}</b>${o}</li>`).join('');
  if (mode === 'signs' && signQueue[qi]) {
    const sg = signQueue[qi].sign;
    $('qsign').classList.remove('hide');
    $('qsign').innerHTML = `<img alt="Señal de tráfico" src="${signURL(sg)}">`;
    const mat = signBoard.material as THREE.MeshBasicMaterial;
    mat.map?.dispose(); mat.map = signTexture(sg); mat.needsUpdate = true;
    signBoard.visible = true;
    lanePanels.forEach(p => p.position.y = 3.7);
  } else {
    $('qsign').classList.add('hide'); $('qsign').innerHTML = '';
    signBoard.visible = false;
    lanePanels.forEach(p => p.position.y = 5.1);
  }
  $('q').classList.remove('hide'); $('answer').classList.add('hide');
  lane = 1; gates.position.z = -110; gates.visible = true; hud(); st = 'approach'; controls();
}

function hud() {
  if (mode === 'signs') $('h1').textContent = 'Señales al volante';
  else if (mode === 'exam') $('h1').textContent = `Examen ${sel + 1}`;
  else {
    const { num, name } = temaName(tags[Math.min(qi, list.length - 1)]);
    $('h1').textContent = `${num}: ${name}`;
  }
  $('h2').textContent = `${Math.min(qi + 1, list.length)} de ${list.length}`;
}
function answer() { if (st === 'choose') { st = 'go'; $('answer').classList.add('hide'); } }

function judge() {
  const q = list[qi], [text, opts, right, why] = q, good = lane === right;
  const signHTML = mode === 'signs' && signQueue[qi] ? `<img class="fbsign" alt="Señal" src="${signURL(signQueue[qi].sign)}">` : '';
  if (good) ok++; else fails.push([q, tags[qi]]);
  gates.visible = false; st = 'fb'; qi++; $('q').classList.add('hide'); controls();
  if (mode === 'exam') { ov(`<h2>Respuesta ${ABC[lane]} anotada</h2>`); setTimeout(cont, 700); return; }
  ov(`<h2 class="${good ? 'ok' : 'bad'}">${good ? '¡Correcto!' : 'No es esa'}</h2>${signHTML}<p class="m">${text}</p>
  ${good ? '' : `<p>La correcta es <b>${ABC[right]}: ${opts[right]}</b></p>`}<p>${why}</p>
  <div class="nav"><span></span><button data-a="cont">Siguiente pregunta</button></div>`);
}
function cont() { if (st !== 'fb') return; ov(''); next(); }

function end() {
  st = 'end'; gates.visible = false; signBoard.visible = false; deadline = 0; controls();
  $('q').classList.add('hide');
  const p = Math.round((ok / list.length) * 100);
  const passMark = mode === 'exam' ? EXAM_PASS : mode === 'signs' ? 10 : Math.max(1, Math.ceil(list.length * .8));
  const pass = ok >= passMark;
  const key = mode === 'exam' ? `e${sel}` : mode === 'signs' ? 'sgn' : `t${sel}`;
  saveBest(key, ok);
  const temas = [...new Set(fails.map(f => f[1]))];
  const exit = mode === 'exam' ? back('exams', 'Exámenes') : mode === 'signs' ? back('home', 'Inicio') : back(`temas:tema:${blockOf(sel)}`, 'Temas');
  const detail = mode === 'exam' ? `${ok} de ${list.length} aciertos (${p} %). En la DGT apruebas con 27 de 30.`
    : mode === 'signs' ? `${ok} de ${list.length} señales correctas (${p} %). Necesitas 10 para aprobar.`
      : `${ok} de ${list.length} aciertos (${p} %). La referencia es acertar al menos el 80 %.`;
  ov(`${exit}<h2 class="${pass ? 'ok' : 'bad'}">${pass ? '¡Aprobado!' : 'Sigue practicando'}</h2>
  <p>${detail}</p>
  ${mode === 'exam' && temas.length ? `<p><b>Temas a repasar</b></p><div class="list">${temas.map(ti => row(`lesson:${ti}`, temaName(ti).name, temaName(ti).num, `${fails.filter(f => f[1] === ti).length} fallo(s)`)).join('')}</div>` : ''}
  ${fails.length ? `<details><summary>Ver tus fallos (${fails.length})</summary><ul>${fails.map(([q]) => `<li>${q[0]} <b>${q[1][q[2]]}</b></li>`).join('')}</ul></details>` : ''}
  <div class="nav"><button class="sec" data-a="again">Repetir</button>${mode === 'tema' ? `<button data-r="lesson:${sel}">Repasar la lección</button>` : ''}</div>`);
}

// ---------- Modo práctico: frenada y STOP ----------
function startBrake() {
  st = 'brake'; brakeRound = 0; brakeScore = 0; brakeRunning = false; brakeBraking = false; deadline = 0;
  gates.visible = false; signBoard.visible = false; stopGroup.visible = false;
  hideScenarios();
  $('q').classList.add('hide'); $('hud').classList.remove('hide');
  $('h1').textContent = 'Práctica: frenada y STOP'; $('h2').textContent = `${BRAKE_N} paradas`;
  ov(`<h2>Frenada y STOP</h2>
  <p>Vas a llegar a una línea de STOP. Mantén pulsado <b>ESPACIO</b> (o el botón FRENAR) para frenar y detente en la zona verde.</p>
  <p class="m">La velocidad y la adherencia cambian en cada intento. Si frenas tarde te pasas; si frenas pronto no llegas a la zona.</p>
  <div class="nav"><button class="sec" data-r="home">Inicio</button><button data-a="brakestart">Empezar</button></div>`);
  controls();
}
function beginBrakeRound() {
  const cfg = BRAKE_CFG[brakeRound];
  brakeSpeed = cfg.v / 3.6; brakeGrip = cfg.grip; brakeStartKmh = cfg.v; brakeLabel = cfg.label;
  stopGroup.position.z = -cfg.d; stopGroup.visible = true;
  brakeRunning = true; brakeBraking = false; st = 'brake'; ov('');
  $('h1').textContent = `Parada ${brakeRound + 1} de ${BRAKE_N} · ${cfg.label}`;
  hudBrake(); controls();
}
function hudBrake() {
  const kmh = Math.round(brakeSpeed * 3.6), gap = Math.max(0, Math.round(-stopGroup.position.z - 2));
  $('h2').textContent = `${kmh} km/h · ${gap} m hasta el STOP`;
}
function brakeResult(gap: number) {
  brakeRunning = false; brakeBraking = false; controls();
  const good = gap >= 1 && gap <= 8;
  if (good) brakeScore++;
  const msg = gap < 1 ? 'Te has pasado de la línea o has frenado sobre ella.'
    : gap > 8 ? 'Has frenado demasiado pronto y no has llegado a la zona.'
      : 'Has detenido el coche en la zona verde, antes de la línea.';
  const tip = brakeGrip < 7 ? 'Con asfalto mojado la distancia de frenado aumenta: hay que empezar antes.'
    : 'A más velocidad, la distancia de frenado crece mucho: no esperes al último momento.';
  ov(`<h2 class="${good ? 'ok' : 'bad'}">${good ? '¡Bien!' : 'No ha sido válido'}</h2><p>${msg}</p>
  <p class="m">${brakeStartKmh} km/h · ${brakeLabel}. ${tip}</p>
  <div class="nav"><button class="sec" data-r="home">Inicio</button>${brakeRound + 1 < BRAKE_N ? `<button data-a="brakenext">Siguiente parada</button>` : `<button data-a="brakefinish">Ver resultado</button>`}</div>`);
}
function nextBrakeRound() { if (!brakeRunning && brakeRound + 1 < BRAKE_N) { brakeRound++; beginBrakeRound(); } }
function finishBrake() {
  brakeRound = BRAKE_N; brakeRunning = false; stopGroup.visible = false; controls();
  const pass = brakeScore >= 2;
  saveBest('brake', brakeScore);
  ov(`<h2 class="${pass ? 'ok' : 'bad'}">${pass ? 'Práctica superada' : 'Sigue practicando'}</h2>
  <p>${brakeScore} de ${BRAKE_N} paradas correctas.</p>
  <p class="m">Recuerda: la distancia de frenado depende de la velocidad, del estado del firme y de tus reflejos. En mojado, frena antes.</p>
  <div class="nav"><button class="sec" data-r="home">Inicio</button><button data-a="brakeretry">Repetir práctica</button></div>`);
  $('h1').textContent = 'Práctica: frenada y STOP'; $('h2').textContent = `${brakeScore} de ${BRAKE_N}`;
}

// ---------- Entrada ----------
$('ov').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button'); if (!b) return;
  const { r, a } = b.dataset;
  if (r) nav(r);
  else if (a === 'cont') cont();
  else if (a === 'again') start(mode, sel);
  else if (a === 'brakestart') beginBrakeRound();
  else if (a === 'brakenext') nextBrakeRound();
  else if (a === 'brakefinish') finishBrake();
  else if (a === 'brakeretry') startBrake();
  else if (a === 'drivestart') beginDrive();
  else if (a === 'driveexit') endDriveAndHome();
  else if (a === 'routestart') beginRoute();
  else if (a === 'rqcont') rqContinue();
  else if (a?.startsWith('rq:')) rqAnswer(+a.slice(3));
  else if (a === 'routeretry') startRoute(route.tema);
  else if (a === 'routehome') exitRoute();
  else if (a === 'routelist') { stopRoute(); nav('route'); }
});
$('ops').addEventListener('click', e => {
  const li = (e.target as HTMLElement).closest('li');
  if (li && (st === 'choose' || st === 'approach')) lane = +li.dataset.i!;
});
$('answer').addEventListener('click', answer);
type Key = 'l' | 'r' | 'u';
const press = (k: Key) => {
  if (st !== 'choose' && st !== 'approach') return;
  if (k === 'l') lane = Math.max(0, lane - 1);
  if (k === 'r') lane = Math.min(2, lane + 1);
  if (k === 'u') answer();
};
const KEYS: Record<string, Key> = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', Enter: 'u', ' ': 'u' };
const driveKey = (e: KeyboardEvent): 'up' | 'down' | 'left' | 'right' | 'hand' | null => {
  const k = e.key.toLowerCase();
  if (e.key === 'ArrowUp' || k === 'w') return 'up';
  if (e.key === 'ArrowDown' || k === 's') return 'down';
  if (e.key === 'ArrowLeft' || k === 'a') return 'left';
  if (e.key === 'ArrowRight' || k === 'd') return 'right';
  if (e.key === ' ') return 'hand';
  return null;
};
addEventListener('keydown', e => {
  if (st === 'route') {
    if (route.done) {
      if (e.key === 'Escape') exitRoute();
      return;
    }
    if (!route.started) {
      if (e.key === 'Enter') beginRoute();
      else if (e.key === 'Escape') exitRoute();
      return;
    }
    if (route.paused) {
      if (route.feedback) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rqContinue(); }
        else if (e.key === 'Escape') exitRoute();
      } else {
        const pick: Record<string, number> = { '1': 0, '2': 1, '3': 2, a: 0, b: 1, c: 2 };
        const i = pick[e.key.toLowerCase()];
        if (i !== undefined) { e.preventDefault(); rqAnswer(i); }
        else if (e.key === 'Escape') exitRoute();
      }
      return;
    }
    const rk = driveKey(e);
    if (rk) { e.preventDefault(); drive[rk] = true; return; }
    if (e.key === 'Escape') return exitRoute();
    if (e.repeat) return;
    const rl = e.key.toLowerCase();
    if (rl === 'l') toggleDriveLights();
    else if (rl === 'q') toggleDriveSignal(-1);
    else if (rl === 'e') toggleDriveSignal(1);
    else if (rl === 'c') cycleDriveCamera();
    return;
  }
  if (st === 'drive') {
    if (!drive.running) {
      if (e.key === 'Enter') beginDrive();
      else if (e.key === 'Escape') endDriveAndHome();
      return;
    }
    const dk = driveKey(e);
    if (dk) { e.preventDefault(); drive[dk] = true; return; }
    if (e.key === 'Escape') return endDriveAndHome();
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'l') toggleDriveLights();
    else if (k === 'q') toggleDriveSignal(-1);
    else if (k === 'e') toggleDriveSignal(1);
    else if (k === 'c') cycleDriveCamera();
    return;
  }
  if (st === 'brake' && brakeRunning && (e.key === ' ' || e.key === 'ArrowDown' || e.key === 's')) { e.preventDefault(); brakeBraking = true; return; }
  if (e.repeat) return;
  if ((e.key === 'Enter' || e.key === ' ') && st === 'fb' && mode !== 'exam') { e.preventDefault(); return cont(); }
  const k = KEYS[e.key]; if (k) { e.preventDefault(); press(k); }
});
addEventListener('keyup', e => {
  if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 's') brakeBraking = false;
  const dk = driveKey(e);
  if ((st === 'drive' || st === 'route') && dk) drive[dk] = false;
});
document.querySelectorAll<HTMLButtonElement>('#pad button').forEach(b => {
  const k = b.dataset.k as Key;
  b.addEventListener('click', () => { if (st !== 'drive' && st !== 'route') press(k); });
  b.addEventListener('pointerdown', e => {
    if ((st !== 'drive' && st !== 'route') || !drive.running) return;
    e.preventDefault();
    if (k === 'u') drive.up = true; else if (k === 'l') drive.left = true; else drive.right = true;
  });
  const release = () => { drive.up = false; drive.left = false; drive.right = false; };
  b.addEventListener('pointerup', release);
  b.addEventListener('pointerleave', release);
  b.addEventListener('pointercancel', release);
});
const brakeBtn = $('brake');
const releaseBrake = () => { brakeBraking = false; drive.down = false; };
brakeBtn.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (st === 'brake' && brakeRunning) brakeBraking = true;
  else if ((st === 'drive' || st === 'route') && drive.running) drive.down = true;
});
brakeBtn.addEventListener('pointerup', releaseBrake);
brakeBtn.addEventListener('pointerleave', releaseBrake);
brakeBtn.addEventListener('pointercancel', releaseBrake);
$('exit').addEventListener('click', () => {
  if (st === 'drive') endDriveAndHome();
  else if (st === 'route') exitRoute();
});

function resize() { R.setSize(innerWidth, innerHeight); C.aspect = innerWidth / innerHeight; C.fov = C.aspect < 1 ? 74 : 55; C.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------- Bucle ----------
let last = performance.now(), speed = 6;
function loop(t: number) {
  const dt = Math.min((t - last) / 1000, .05); last = t;
  if (st === 'drive' || st === 'route') {
    if (st === 'drive') updateDrive(dt); else updateRoute(dt);
    R.render(S, C);
    requestAnimationFrame(loop);
    return;
  }
  let target = 3;
  if (st === 'menu' || st === 'lesson') target = 6;
  if (st === 'approach') target = Math.max(1.2, Math.min(14, (STOP - gates.position.z) * .55));
  if (st === 'choose') target = 0;
  if (st === 'go') target = 12;
  if (st === 'brake') target = 0;
  speed += (target - speed) * Math.min(1, dt * (st === 'approach' ? 8 : 2.5));
  const dz = speed * dt;
  if (st !== 'brake') {
    for (const o of movers) { o.position.z += dz; if (o.position.z > 20) o.position.z -= WRAP; }
    for (const w of wheels) w.rotation.x -= dz / .4;
  }
  for (const c of clouds) { c.position.x += dt * .45; if (c.position.x > 120) c.position.x = -120; }
  if (activeScenario >= 0) scenarios[activeScenario].anim?.(t);
  if (st === 'approach' || st === 'go') gates.position.z += dz;
  if (st === 'approach' && gates.position.z >= STOP - .05) { gates.position.z = STOP; st = 'choose'; $('answer').classList.remove('hide'); }
  if (st === 'go' && gates.position.z >= -1.5) judge();
  if (st === 'brake' && brakeRunning) {
    brakeSpeed = Math.max(0, brakeSpeed - (brakeBraking ? brakeGrip : .35) * dt);
    const bdz = brakeSpeed * dt;
    for (const o of movers) { o.position.z += bdz; if (o.position.z > 20) o.position.z -= WRAP; }
    for (const w of wheels) w.rotation.x -= bdz / .4;
    stopGroup.position.z += bdz;
    hudBrake();
    if (brakeSpeed < .25) brakeResult(-stopGroup.position.z - 2);
    else if (stopGroup.position.z > 6) brakeResult(-stopGroup.position.z - 2);
  }
  if (mode === 'exam' && deadline && st !== 'end') {
    const left = Math.max(0, deadline - performance.now());
    const mm = Math.floor(left / 60000), ss = Math.floor(left % 60000 / 1000);
    $('h2').textContent = `${Math.min(qi + 1, list.length)} de ${list.length} · ${mm}:${String(ss).padStart(2, '0')}`;
    if (left <= 0) { deadline = 0; end(); }
  }
  const tx = L[lane];
  car.position.x += (tx - car.position.x) * Math.min(1, dt * 5);
  car.rotation.y = (car.position.x - tx) * .1;
  C.position.x += (car.position.x * .35 - C.position.x) * Math.min(1, dt * 3);
  document.querySelectorAll<HTMLLIElement>('#ops li').forEach(li => li.classList.toggle('on', +li.dataset.i! === lane));
  R.render(S, C);
  requestAnimationFrame(loop);
}
nav('home');
requestAnimationFrame(loop);
