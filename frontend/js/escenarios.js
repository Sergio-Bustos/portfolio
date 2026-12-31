import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const loader = new GLTFLoader(), cache = {};
function fundir(escena) {
  escena.updateMatrixWorld(true);
  const grupos = new Map(), salida = new THREE.Group();
  escena.traverse(m => {
    if (!m.isMesh) return;
    const t = m.material, k = [t.map?.uuid, t.color.getHexString(), Math.round(t.metalness * 4), Math.round(t.roughness * 4), t.transparent, t.opacity, t.alphaTest, t.emissive.getHexString(), Object.keys(m.geometry.attributes).sort()].join();
    if (!grupos.has(k)) grupos.set(k, { material: t, partes: [] });
    grupos.get(k).partes.push(m.geometry.clone().applyMatrix4(m.matrixWorld));
  });
  grupos.forEach(({ material, partes }) => {
    const unida = partes.length > 1 ? mergeGeometries(partes) : partes[0];
    (unida ? [unida] : partes).forEach(geo => salida.add(new THREE.Mesh(geo, material)));
  });
  return salida;
}
// Modelo .glb: se escala a `size`, se apoya en la mesa y se descarga al mostrar su proyecto
function model(g, name, x, z, size, { ry = 0, y = 0, tint, ajuste, fondo } = {}) {
  (g.userData.cola ||= []).push(() => (cache[name] ||= loader.loadAsync(`images/escenas/modelos/${name}.glb`).then(gl => ({ scene: fundir(gl.scene) }))).then(gl => {
    const o = gl.scene.clone(), h = new THREE.Group(), caja = new THREE.Box3(), t = new THREE.Vector3(), c = new THREE.Vector3();
    o.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; if (m.material.map) m.material.map.anisotropy = 16; if (tint) { m.material = m.material.clone(); m.material.color.set(tint); } });
    ajuste?.(o);
    caja.setFromObject(o); caja.getSize(t); caja.getCenter(c);
    const k = size / Math.max(t.x, t.y, t.z);
    o.scale.multiplyScalar(k); o.position.set(-c.x * k, -caja.min.y * k, -c.z * k);
    h.add(o); h.position.set(x, y, z > 1.2 && !fondo ? z + .25 : z); h.rotation.y = ry;
    caja.setFromObject(h);
    const [x0, x1] = g.userData.redonda ? [-2.7, 3.1] : [-2.85, 3.25], meter = (min, max, a, b) => min < a ? a - min : max > b ? b - max : 0;
    if (!fondo) h.position.x += meter(caja.min.x, caja.max.x, x0, x1); if (!fondo) h.position.z += meter(caja.min.z, caja.max.z, -2.3, 2.38);
    g.add(h);
    if (y === 0 && !fondo) {
      caja.setFromObject(h); caja.getSize(t); caja.getCenter(c);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(t.x * 1.35, t.z * 1.35), sombraMat());
      s.position.set(c.x, .004, c.z); s.rotation.x = -Math.PI / 2; g.add(s);
    }
    dispatchEvent(new Event('escena-lista'));
  }).catch(e => console.warn('Modelo 3D', name, e)));
}
const PI = Math.PI, FLAT = -PI / 2;
const redraws = [];
function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const run = () => { x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; };
  run(); redraws.push(run); return t;
}
export const fontsReady = () => Promise.all(['700 60px Caveat', '60px Anton', '60px Pacifico'].map(f => document.fonts.load(f))).then(() => redraws.forEach(r => r()));
const mats = new Map();
const M = (color, rough = .6, metal = 0) => {
  const k = [color, rough, metal].join();
  if (!mats.has(k)) mats.set(k, new THREE.MeshPhysicalMaterial({ color, roughness: rough * .8, metalness: metal, clearcoat: .35, clearcoatRoughness: .3 }));
  return mats.get(k);
};
function add(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, typeof mat === 'object' ? mat : M(mat));
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
const box = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, Math.min(.03, w * .3, h * .3, d * .3));
const cyl = (r, h, r2 = r, s = 40) => new THREE.CylinderGeometry(r, r2, h, s);
const ball = r => new THREE.SphereGeometry(r, 40, 28);
const tor = (r, t) => new THREE.TorusGeometry(r, t, 10, 40);
const print = (g, w, h, t, x, y, z, rx = FLAT, rz = 0) => add(g, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .8, alphaTest: .05 }), x, y, z, rx, 0, rz);
const image = url => new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; dispatchEvent(new Event('escena-lista')); }), transparent: true, depthWrite: false });
function words(x, list) { list.forEach(([s, px, py, font, color, rot = 0]) => { x.save(); x.translate(px, py); x.rotate(rot); x.font = font; x.fillStyle = color; x.textAlign = 'center'; x.fillText(s, 0, 0); x.restore(); }); }

function patas(g, color, puntos) {
  const p = new THREE.Group(); g.add(p);
  puntos.forEach(([x, z]) => add(p, cyl(.13, 1.3, .09), color, x, -.82, z));
}
function table(g) {
  patas(g, '#5a351d', [[-2.6, -2], [3, -2], [-2.6, 2.1], [3, 2.1]]);
  const wood = tex(1024, 512, (x, w, h) => {
    x.fillStyle = '#6b3f22'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { x.strokeStyle = i % 2 ? '#7d4d2b' : '#54301a'; x.lineWidth = .5 + i % 4; x.globalAlpha = .35 + (i % 5) * .13; x.beginPath(); const y = i * 37 % h; x.moveTo(0, y); x.bezierCurveTo(w / 3, y + 9, w / 1.5, y - 9, w, y); x.stroke(); }
  });
  add(g, box(6.2, .18, 4.8), new THREE.MeshPhysicalMaterial({ map: wood, bumpMap: wood, bumpScale: 1.2, roughness: .42, clearcoat: .6, clearcoatRoughness: .25 }), .2, -.093, .05);
}
function wall(g, t) {
  const m = add(g, new THREE.PlaneGeometry(6.2, 2.8), new THREE.MeshBasicMaterial({ map: t, alphaTest: .5 }), .2, 1.5, -2.4);
  m.castShadow = false;
}
const panel = c => tex(1024, 512, (x, w, h) => { x.fillStyle = c; x.beginPath(); x.roundRect(0, 0, w, h, 48); x.fill(); });
function lados(g, mapa) {
  const f = new THREE.Group(); g.add(f);
  [[-3, Math.PI / 2], [3.4, -Math.PI / 2]].forEach(([x, ry]) => add(f, new THREE.PlaneGeometry(2.9, 3.1), new THREE.MeshBasicMaterial({ map: mapa, alphaTest: .5, color: '#c9c9c9' }), x, 1.45, -1, 0, ry));
}
function library(g) {
  const mapa = tex(2048, 1024, (x, w, h) => {
    x.beginPath(); x.roundRect(0, 0, w, h, 60); x.clip(); x.fillStyle = '#1c0f09'; x.fillRect(0, 0, w, h);
    const c = ['#7a2e2a', '#24496b', '#2f5d46', '#b08a45', '#4a3060', '#8a5a32'];
    for (let y = 0, n = 0; y < h; y += 128) {
      for (let px = 4; px < w; n++) { const bw = 16 + n * 7 % 22, bh = 80 + n * 13 % 36; x.fillStyle = c[n * 5 % 6]; x.fillRect(px, y + 120 - bh, bw, bh); x.fillStyle = '#d9b56a'; x.fillRect(px + 3, y + 136 - bh, bw - 6, 3); px += bw + 3; }
      x.fillStyle = '#5a351d'; x.fillRect(0, y + 120, w, 9);
    }
  });
  wall(g, mapa); lados(g, mapa);
}
function pencil(g, x, z, ry, color = '#e8a33d') {
  model(g, 'pencil', x, z, .9, { ry, tint: color });
}
function sello(papel) {
  add(papel, new THREE.PlaneGeometry(.17, .17), image('images/escenas/sena.webp'), .12, -.1, .004, 0, 0, -.2);
}
function notebook(g) {
  const page = tex(1024, 640, (x, w, h) => {
    x.fillStyle = '#f6edd8'; x.fillRect(0, 0, w, h); x.fillStyle = '#b9c6d8';
    for (let y = 90; y < h; y += 55) x.fillRect(30, y, w - 60, 2);
    ['Freelancer', 'Desarrollador', 'Flask'].forEach((s, i) => { const y = 180 + i * 150; words(x, [[s, 256, y, '700 80px Caveat', '#24365e', -.04]]); x.fillStyle = '#c0392b'; x.fillRect(60, y - 25, 390, 7); });
    words(x, [['En busca', 760, 250, '80px Pacifico', '#7c3aed', -.22], ['de empleo ★', 775, 390, '76px Pacifico', '#db2777', -.22]]);
    x.strokeStyle = '#555'; x.lineWidth = 7; for (let y = 30; y < h; y += 40) { x.beginPath(); x.arc(w / 2, y, 17, 0, 7); x.stroke(); }
  });
  add(g, box(1.55, .05, 1), '#1f3b4d', 1.95, .025, -.75, 0, -.3);
  const p = print(g, 1.48, .94, page, 1.95, .056, -.75); p.rotation.z = .3;
  model(g, 'old_compass_source', .95, 1.4, 1.2, { tint: '#c9a14a' });
  pencil(g, -.2, 1.45, .12);
}
function tree(g, x, z, s) {
  model(g, 'oak_tree', x, z, 1.7 * s, { ry: x * 2 });
}
function climate(g) {
  [[-2.55, -1.3, .8], [-2.55, 1.2, .5], [2.8, -1.2, .95], [2.8, 1.15, .55]].forEach(a => tree(g, ...a));
}
function money(g, x0, z0) {
  const bill = tex(256, 128, x => { x.fillStyle = '#9fcf9a'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#2f6b3a'; x.lineWidth = 8; x.strokeRect(10, 10, 236, 108); words(x, [['$ 50.000', 128, 82, '48px Anton', '#2f6b3a']]); });
  [0, 1, 2, 3].forEach(i => print(g, .65, .32, bill, x0 + i * .14, .016 + i * .006, z0, FLAT, i * .18 - .2));
}
function parking(g) {
  moto(g, -2.6, .1);
  model(g, 'nissan', .2, -3.7, 6.2, { ry: PI / 2, y: -.15, fondo: true });
  model(g, 'stopwatch', 2.82, .55, .85, { ry: -.2 });
}
function cards(g) {
  const card = tex(256, 400, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 400); x.fillStyle = '#39a900'; x.fillRect(0, 0, 256, 90); x.fillStyle = '#ccd'; x.fillRect(68, 115, 120, 140); words(x, [['SENA', 128, 66, '52px Anton', '#fff'], ['APRENDIZ', 128, 310, '36px Anton', '#222']]); x.fillStyle = '#222'; for (let i = 40; i < 216; i += 9) x.fillRect(i, 340, 3 + i % 4, 40); });
  [[-1.2, -.3], [-.75, .15], [-.3, -.1]].forEach(([x, r], i) => print(g, .34, .53, card, x, .01 + i * .004, 1.42, FLAT, r));
  const s = new THREE.Group(); s.position.set(-2.65, 0, .1); s.scale.setScalar(.75); g.add(s);
  add(s, box(1, .5, .65), '#e8eaee', 0, .25, 0); add(s, box(.85, .16, .5), '#2b2f36', 0, .57, -.05);
  add(s, box(.65, .04, .06), '#111', 0, .2, .33); print(s, .34, .4, card, 0, .23, .5);
  add(s, box(.12, .06, .02), '#39a900', .33, .4, .335);
}
function goals(g) {
  print(g, .62, .72, tex(320, 380, x => { x.fillStyle = '#f9a8d4'; x.fillRect(0, 0, 320, 380); words(x, [['METAS /', 160, 170, '76px Anton', '#3b1230'], ['GOALS', 160, 270, '76px Anton', '#3b1230']]); }), .75, .016, 1.45, FLAT, -.15);
  cup(g, 1.55, 1.4); model(g, 'crumpled', 2.65, -.6, .7, { ry: .5 });
  pencil(g, -.5, 1.45, .1);
  const geo = new THREE.IcosahedronGeometry(.17, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 33) * .22; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  geo.computeVertexNormals();
  const paper = new THREE.MeshStandardMaterial({ color: '#eee', flatShading: true });
  [[-2.35, .2], [-2.45, .9], [-2.2, -.5]].forEach(([x, z]) => add(g, geo, paper, x, .16, z, x, z));
}
function cutlery(g, x, z) {
  model(g, 'cub_a', x, z, .8, { ry: .4, tint: '#d5d9e0' });
  model(g, 'cub_b', x, z, .8, { ry: -.4, y: .05, tint: '#d5d9e0' });
}
function moto(g, x, z) {
  model(g, 'motor_for_seal', x, z, 1.15, { ry: PI });
}
function tamal(g, x, z) {
  add(g, cyl(.42, .025), '#2f7d32', x, .013, z).scale.set(1.25, 1, .85);
  add(g, ball(.27), '#f0c45a', x, .06, z).scale.set(1.25, .4, .85);
  [['#8a4b2a', -.12, -.04], ['#8a4b2a', .11, .07], ['#f57c20', .02, -.1], ['#f57c20', -.08, .1]].forEach(([c, a, b]) => add(g, box(.11, .07, .09), c, x + a, .17, z + b, 0, a * 9));
  [[.14, -.07], [-.01, .03], [.2, .02], [-.18, .04]].forEach(([a, b]) => add(g, ball(.035), '#5cb338', x + a, .18, z + b));
}
function food(g, isNam, title) {
  g.userData.redonda = true;
  patas(g, isNam ? '#cfae48' : '#8c684b', [[-1.9, -1.2], [2.3, -1.2], [-1.9, 1.6], [2.3, 1.6]]);
  if (title) print(g, 3, .75, tex(1600, 400, x => { x.shadowColor = '#7df9ff'; x.shadowBlur = 30; words(x, [[title, 800, 260, '210px Pacifico', '#cdfbff']]); }), .2, 2.35, -1.8, 0);
  add(g, cyl(3.3, .16, 3.3, 64), new THREE.MeshStandardMaterial({ color: isNam ? '#e8c95f' : '#a98262', roughness: .95, envMapIntensity: .25 }), .2, -.085, .2).scale.z = .75;
  if (isNam) [-.5, .65].forEach(x => model(g, 'burger', x, 1.45, 1.05));
  else { tamal(g, -1.25, 1.45); tamal(g, 1.3, 1.45); }
  cutlery(g, isNam ? -1.65 : .02, 1.5);
  model(g, 'spatula', -2.45, .5, 1.3, { ry: PI / 2 - .2 });
}
function bills(g) {
  const sheet = (lines) => tex(256, 340, x => { x.fillStyle = '#fbfaf5'; x.fillRect(0, 0, 256, 340); words(x, lines.map(([s, y, px]) => [s, 128, y, `${px}px Anton`, '#1d2b22'])); x.fillStyle = '#99a'; for (let y = 150; y < 260; y += 24) x.fillRect(30, y, 196, 4); });
  const a = sheet([['CONTRATO', 60, 42], ['-------------', 100, 30], ['$ 5.000.000', 305, 38]]), b = sheet([['$', 115, 110], ['TOTAL', 305, 38]]);
  [[-1.55, 1.4, .25, a], [-.85, 1.45, -.15, b], [-.1, 1.4, .1, a], [.65, 1.5, -.25, b], [1.85, -.7, .3, a], [2.35, -.9, -.2, b], [-2.45, .3, .15, a]].forEach(([x, z, r, t], i) => sello(print(g, .5, .66, t, x, .008 + i * .002, z, FLAT, r)));
  money(g, 1.6, 1.35);
}
function crayons(g) {
  const doodle = tex(300, 380, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 300, 380); ['#e63946', '#3b82f6', '#22c55e', '#a855f7'].forEach((c, i) => { x.strokeStyle = c; x.lineWidth = 6; x.beginPath(); x.arc(80 + i * 45, 80 + i * 40, 30 + i * 6, 0, 7); x.stroke(); x.beginPath(); x.moveTo(20, 260 + i * 25); for (let k = 1; k < 9; k++) x.lineTo(20 + k * 32, 250 + i * 25 + (k % 2) * 35); x.stroke(); }); });
  [[-.9, 1.42, .2], [-.3, 1.45, -.2], [1.95, -.75, .3]].forEach(([x, z, r], i) => print(g, .55, .7, doodle, x, .008 + i * .003, z, FLAT, r));
  ['#e63946', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'].forEach((c, i) => model(g, 'crayon', .25 + i * .26, 1.45, .55, { ry: i * .06 - .12, tint: c }));
  ['#e8a33d', '#ec4899', '#22b8cf', '#22c55e', '#ef4444', '#8b5cf6'].forEach((c, i) => pencil(g, -2.8 + i * .13, .2, PI / 2 + (i % 2) * .08, c));
  const regla = tex(512, 64, x => { x.fillStyle = '#f7d774'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#333'; for (let i = 8; i < 512; i += 16) x.fillRect(i, 0, 3, i % 80 === 8 ? 32 : 18); });
  print(g, 1.1, .14, regla, -1.75, .016, 1.5, FLAT, .12); print(g, .9, .12, regla, 2.6, .016, .3, FLAT, 1.45);
  const tri = new THREE.Shape([[0, 0], [.7, 0], [0, .5]].map(q => new THREE.Vector2(...q))), hole = new THREE.Path([[.1, .09], [.4, .09], [.1, .3]].map(q => new THREE.Vector2(...q)));
  tri.holes.push(hole);
  [['#38bdf8', -2.75, 1.35], ['#fb7185', 2.2, 1.35]].forEach(([c, x, z]) => add(g, new THREE.ShapeGeometry(tri), new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: .85, side: THREE.DoubleSide }), x, .02, z, FLAT));
}
function cup(g, x, z) {
  model(g, 'coffe_mug', x, z, .48);
}
function study(g) {
  model(g, 'bookstavl', 2.7, -.6, .95, { ry: -.3 });
  model(g, 'lamp', -2.55, -.5, 1.35, { ry: .6, tint: '#e8a33d' });
  model(g, 'book_a', .2, 1.45, .85); model(g, 'book_b', 1.3, 1.45, 1.2);
  cup(g, -1.75, 1.45); pencil(g, -.85, 1.6, .15);
}
function eco(g) {
  model(g, 'flower', -2.45, .15, .65, { ajuste: o => { const caja = new THREE.Box3().setFromObject(o), medio = (caja.min.y + caja.max.y) / 2;
    o.traverse(m => { if (!m.isMesh) return; m.material = m.material.clone(); m.material.color.set(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()).y > medio ? '#3fa34d' : '#b4562f'); }); } });
  model(g, 'windmill_tutorial', 2.55, -.15, 1.7, { ry: -.3 });
}
function parkingExtra(g) {
  add(g, cyl(.035, 1), '#999', -2.45, .5, -1.05);
  print(g, .55, .55, tex(256, 256, x => { x.fillStyle = '#2563eb'; x.fillRect(0, 0, 256, 256); words(x, [['P', 128, 205, '210px Anton', '#fff']]); }), -2.45, 1.25, -1.01, 0);
  model(g, 'parking', -2.65, 1.2, .6);
}
function idExtra(g) {
  model(g, 'camera', 1.25, 1.45, .6, { ry: PI, tint: '#2b2f36' });
  model(g, 'id_card', 2.25, 1.35, .6, { ry: -.2 });
}
function office(g) {
  model(g, 'calculator', -2.55, -.7, .7, { ry: .2 });
  add(g, box(.3, .1, .2), '#7a4a2c', 2.65, .05, .6); add(g, cyl(.05, .22), '#7a4a2c', 2.65, .2, .6); add(g, ball(.09), '#7a4a2c', 2.65, .34, .6);
}
function pot(g) {
  model(g, 'clay', 2.45, -.75, .75);
}
function fastFood(g) {
  add(g, cyl(.24, .42, .17), '#dc2626', 2.4, .21, -.7, 0, PI / 4);
  for (let i = 0; i < 9; i++) add(g, box(.05, .35, .05), '#facc15', 2.27 + (i % 3) * .12, .5 + (i % 2) * .05, -.8 + Math.floor(i / 3) * .09, 0, 0, (i % 3 - 1) * .15);
  add(g, cyl(.19, .55, .14), '#f4f1ea', 2.85, .275, 0); add(g, cyl(.015, .4), '#dc2626', 2.88, .7, 0, 0, 0, -.25);
}
function hierba(g, n, sitio, alto, color = '#4f9a3a') {
  const m = new THREE.InstancedMesh(new THREE.ConeGeometry(.018, 1, 4).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color, roughness: .8 }), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const [x, y, z] = sitio(i);
    o.position.set(x, y, z); o.rotation.set(Math.sin(i * 7.1) * .25, i, Math.sin(i * 3.3) * .25); o.scale.set(1, alto * (.6 + (i * .618) % 1 * .7), 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
  }
  g.add(m);
}
function charca(g) {
  const f = new THREE.Group(); g.add(f);
  add(f, cyl(4.8, .02, 4.8, 64), new THREE.MeshStandardMaterial({ color: '#1d7a80', roughness: .06, metalness: .5, transparent: true, opacity: .92 }), .2, -.19, 0).scale.z = .65;
  const roca = new THREE.MeshStandardMaterial({ color: '#9b9484', roughness: 1, flatShading: true });
  const mojada = new THREE.MeshStandardMaterial({ color: '#3f5a55', roughness: .05, metalness: .4, transparent: true, opacity: .75 });
  add(f, cyl(2.5, .22, 2.65, 19), roca, .05, -.111, .1).scale.z = .68;
  const islas = [[-2.7, -1.25], [-2.75, 1.2], [2.8, -1.2], [2.85, 1.15]];
  islas.forEach(([x, z]) => add(f, cyl(.36, .2, .46, 11), roca, x, -.103, z));
  [[-1.9, 1.25, .34], [-.7, 1.62, .42], [.9, 1.6, .3], [2.15, .95, .34], [-2.3, -.2, .26], [2.4, -.35, .24]].forEach(([x, z, k]) => add(f, cyl(k, .006), mojada, x, .002, z).scale.z = .5);
  for (let i = 0; i < 22; i++) add(f, ball(.07 + (i % 4) * .035), roca, .05 + Math.cos(i * 1.7) * (2.6 + i % 3 * .12), -.17, .1 + Math.sin(i * 1.7) * (1.75 + i % 3 * .1)).scale.y = .55;
  const orilla = i => { const a = Math.PI * (1.04 + (i % 89) / 89 * .92), r = 3.6 + (i % 11) * .11; return [.2 + Math.cos(a) * r, -.19, Math.sin(a) * r * .75]; };
  hierba(f, 420, orilla, 1.05);
  hierba(f, 90, i => { const [x, y, z] = orilla(i * 7); return [x * .97, y, z * .97]; }, 1.3, '#8a9a3c');
  for (let i = 0; i < 18; i++) { const [x, , z] = orilla(i * 5 + 2); add(f, cyl(.012, 1), '#5d7f33', x, .3, z); add(f, cyl(.038, .24), '#6b4220', x, .82, z); }
  hierba(f, 220, i => { const [x, z] = islas[i % 4]; return [x + Math.sin(i * 2.4) * .3, -.01, z + Math.cos(i * 1.7) * .3]; }, .34, '#6fbf45');
  for (let i = 0; i < 9; i++) add(f, cyl(.2, .012), '#3f8f3a', .2 + Math.cos(i * 2.3) * (3 + i % 2 * .5), -.17, Math.abs(Math.sin(i * 2.3)) * 2.1);
}
function muro(g, es, en) {
  lados(g, muroTex('', ''));
  const f = new THREE.Group(); g.add(f);
  add(f, new THREE.PlaneGeometry(6.4, 3.1), new THREE.MeshBasicMaterial({ map: muroTex(es, en), alphaTest: .5 }), .2, 1.45, -2.45);
}
function muroTex(es, en) {
  return tex(2048, 1024, (x, w, h) => {
    x.beginPath(); x.roundRect(0, 0, w, h, 50); x.clip(); x.fillStyle = '#6b3f22'; x.fillRect(0, 0, w, h);
    const c = ['#7a2e2a', '#24496b', '#2f5d46', '#b08a45', '#4a3060', '#39a900'];
    for (let y = 0, n = 0; y < h; y += 128) for (let px = 8; px < w - 40; n++) {
      if (es && px > 330 && px < 1500 && y < 512) { px = 1500; continue; }
      const bw = 18 + n * 7 % 22, bh = 80 + n * 13 % 36;
      x.fillStyle = c[n * 5 % 6]; x.fillRect(px, y + 120 - bh, bw, bh); x.fillStyle = '#e6cf9a'; x.fillRect(px + 3, y + 136 - bh, bw - 6, 4); x.fillStyle = '#4a2a16'; x.fillRect(px - 8, y + 120, bw + 11, 9); px += bw + 3;
    }
    if (es) words(x, [[es, 915, 215, '130px Anton', '#fff1d0'], [en, 915, 390, '100px Anton', '#e8c58a']]);
  });
}
function podio(g) {
  const f = new THREE.Group(); g.add(f);
  [.75, 1.05, 1.35, 1.65].forEach((h, i) => {
    const x = -2.15 + i * 1.55;
    add(f, box(1.5, h, .8), '#efe7e4', x, h / 2 - .2, -2.85);
    add(f, box(1.52, .035, .82), new THREE.MeshBasicMaterial({ color: '#c4a5ff' }), x, h - .2, -2.85);
  });
  const c = new THREE.Group(); c.position.set(2.5, 1.47, -2.65); c.scale.setScalar(1.6); f.add(c);
  const oro = new THREE.MeshStandardMaterial({ color: '#ffc93c', roughness: .25, metalness: .75, emissive: '#7a5200', emissiveIntensity: .55 });
  add(c, box(.45, .14, .35), oro, 0, .07, 0); add(c, cyl(.06, .25), oro, 0, .26, 0);
  add(c, cyl(.34, .48, .11), oro, 0, .62, 0); add(c, tor(.34, .03), oro, 0, .86, 0, FLAT); [-.34, .34].forEach(d => add(c, tor(.15, .038), oro, d, .66, 0));
  print(c, .46, .36, tex(256, 200, x => words(x, [['#1', 128, 165, '180px Anton', '#2b1500']])), 0, .62, .36, 0);
}
function campo(g) {
  const f = new THREE.Group(); g.add(f);
  const suelo = -1.47;
  const pasto = tex(512, 512, x => {
    const r = x.createRadialGradient(256, 256, 150, 256, 256, 255); r.addColorStop(0, '#4e8a32'); r.addColorStop(1, 'rgba(62,112,40,0)'); x.fillStyle = r; x.fillRect(0, 0, 512, 512);
    x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 2600; i++) { x.fillStyle = ['#6fae45', '#3b7027', '#85bd52'][i % 3]; x.fillRect((i * 97.3) % 512, (i * 57.7) % 512, 3, 7); }
  });
  add(f, new THREE.CircleGeometry(4.6, 48), new THREE.MeshStandardMaterial({ map: pasto, transparent: true, roughness: 1 }), .2, suelo, -.2, FLAT).scale.y = .7;
  model(g, 'oak_tree', -3, -2.1, 3.8, { y: suelo, fondo: true }); model(g, 'oak_tree', 3.3, -2.1, 3.4, { y: suelo, fondo: true, ry: 2 });
  [[-1.7, -2.7, 3.2], [-.4, -3, 3.7], [1, -2.8, 3.1], [2.2, -3, 3.6], [-3.4, -1, 3.3], [-3.5, .5, 2.6], [3.8, -1, 3.2], [3.9, .5, 2.6]]
    .forEach(([x, z, t], i) => model(g, 'oak_tree', x, z, t, { y: suelo, fondo: true, ry: i * 1.7 }));
  hierba(f, 700, i => { const a = i * 2.39996, d = Math.sqrt((i * .618) % 1) * 3.7; return [.2 + Math.cos(a) * d, suelo, -.2 + Math.sin(a) * d * .68]; }, .32);
  hierba(f, 260, i => [.2 + Math.sin(i * 12.9) * 3.3, suelo, -1.9 - (i * .618) % 1 * .6], 1.1, '#5fa83f');
}
function figuras(g) {
  const f = new THREE.Group(); g.add(f);
  [new THREE.IcosahedronGeometry(.42), new THREE.TorusKnotGeometry(.27, .09, 90, 12), box(.6, .6, .6), new THREE.ConeGeometry(.38, .8, 4), tor(.34, .13), new THREE.OctahedronGeometry(.45), ball(.36), new THREE.DodecahedronGeometry(.4), cyl(.25, .75), new THREE.TetrahedronGeometry(.5)]
    .forEach((geo, i) => add(f, geo, ['#8b5cf6', '#ec4899', '#22d3ee', '#f59e0b', '#34d399'][i % 5], -2.8 + i * .66, i % 2 ? 2.2 : 1.35, -2.7 - (i % 3) * .5, i * .7, i * 1.3, i * .4));
  const formas = [new THREE.IcosahedronGeometry(.3), new THREE.TorusKnotGeometry(.2, .07, 80, 10), box(.42, .42, .42), new THREE.ConeGeometry(.27, .6, 5), tor(.25, .1), new THREE.OctahedronGeometry(.32)];
  for (let i = 0; i < 16; i++) add(f, formas[i % 6], ['#8b5cf6', '#ec4899', '#22d3ee', '#f59e0b', '#34d399'][i % 5], (i % 2 ? 3.45 : -3.05) + Math.sin(i * 2.1) * .2, .35 + (i % 4) * .65, -2.3 + Math.floor(i / 2) * .36, i, i * 1.7, i * .6);
}
function letras(g, texto, y, alto) {
  const f = new THREE.Group(); g.add(f);
  const colores = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa', '#f783ac'];
  const paso = Math.min(alto * .72, 6 / texto.length), geo = new THREE.PlaneGeometry(alto, alto), o = new THREE.Object3D(), tinte = new THREE.Color();
  [...texto].forEach((ch, i) => {
    if (ch === ' ') return;
    const mapa = tex(128, 128, x => words(x, [[ch, 64, 108, '112px Anton', '#fff']]));
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: mapa, alphaTest: .5 }), 12);
    for (let k = 0; k < 12; k++) {
      o.position.set(.2 + (i - (texto.length - 1) / 2) * paso, y, -2.55 + k * .018); o.updateMatrix(); m.setMatrixAt(k, o.matrix);
      m.setColorAt(k, tinte.set(colores[i % 8]).multiplyScalar(k === 11 ? 1 : .45));
    }
    f.add(m);
  });
}
const SETS = {
  'NoteFlow': g => { table(g); library(g); study(g); },
  'CV Web': g => { table(g); notebook(g); cup(g, -2.55, .3); letras(g, 'BUSCANDO EMPLEO', 2.65, .55); letras(g, 'LOOKING FOR A JOB', 2.1, .46); },
  'Cambio Climático': g => { charca(g); climate(g); },
  'Parking Center S.A.S': g => { table(g); parking(g); parkingExtra(g); },
  'Carnetización Digital Institucional': g => { table(g); cards(g); idExtra(g); muro(g, 'CARNETS', 'ID CARDS'); sello(print(g, .5, .66, tex(256, 340, x => { x.fillStyle = '#fbfaf5'; x.fillRect(0, 0, 256, 340); words(x, [['CONSTANCIA', 128, 60, '36px Anton', '#1d2b22']]); x.fillStyle = '#99a'; for (let y = 100; y < 220; y += 24) x.fillRect(30, y, 196, 4); }), -1.9, .012, 1.35, FLAT, .15)); },
  'developer-os': g => { table(g); goals(g); podio(g); },
  'Herencia Culinaria': g => { food(g, false); pot(g); campo(g); },
  'Ñam': g => { food(g, true); fastFood(g); },
  'Cuentas de cobro de contratistas SENA': g => { table(g); bills(g); office(g); muro(g, 'CONTRATOS PAGADOS', 'PAID CONTRACTS'); },
  'Forma3DAI': g => { table(g); crayons(g); figuras(g); }
};
const built = {};
let sombra;
function sombraMat() {
  return sombra ||= new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(128, 128, x => { const g = x.createRadialGradient(64, 64, 8, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }) });
}
function contacto(set) {
  sombraMat();
  set.updateMatrixWorld(true);
  const caja = new THREE.Box3(), t = new THREE.Vector3(), c = new THREE.Vector3(), lista = [];
  set.children.forEach(o => {
    caja.setFromObject(o); caja.getSize(t); caja.getCenter(c);
    if (caja.min.y > -.01 && caja.min.y < .12 && t.y > .04 && t.x < 1.4 && t.z < 1.4) lista.push([c.x, c.z, t.x * 1.6, t.z * 1.6]);
  });
  lista.forEach(([x, z, w, d]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), sombra); m.position.set(x, .004, z); m.rotation.x = FLAT; set.add(m); });
}
export function prebuild(scene, name) {
  if (built[name] || !SETS[name]) return;
  built[name] = new THREE.Group(); built[name].visible = false; SETS[name](built[name]); built[name].children.forEach(o => { if (o.position.z > 1.2) o.position.z += .25; }); contacto(built[name]); scene.add(built[name]);
}
export function showSet(scene, name) {
  let nuevo = false;
  if (!built[name] && SETS[name]) { built[name] = new THREE.Group(); SETS[name](built[name]); built[name].children.forEach(o => { if (o.position.z > 1.2) o.position.z += .25; }); contacto(built[name]); scene.add(built[name]); nuevo = true; }
  for (const k in built) built[k].visible = k === name;
  built[name]?.traverse(o => { o.frustumCulled = false; });
  const orden = Object.keys(SETS), sig = orden[orden.indexOf(name) + 1];
  [name, sig].forEach(n => built[n]?.userData.cola?.splice(0).forEach(cargar => cargar()));
  return nuevo;
}
