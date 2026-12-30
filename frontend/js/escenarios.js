import * as THREE from 'three';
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
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return mats.get(k);
};
function add(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, typeof mat === 'object' ? mat : M(mat));
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r, h, r2 = r, s = 24) => new THREE.CylinderGeometry(r, r2, h, s);
const ball = r => new THREE.SphereGeometry(r, 24, 16);
const tor = (r, t) => new THREE.TorusGeometry(r, t, 10, 40);
const print = (g, w, h, t, x, y, z, rx = FLAT, rz = 0) => add(g, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .8 }), x, y, z, rx, 0, rz);
const image = url => new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; dispatchEvent(new Event('escena-lista')); }), transparent: true, depthWrite: false });
function words(x, list) { list.forEach(([s, px, py, font, color, rot = 0]) => { x.save(); x.translate(px, py); x.rotate(rot); x.font = font; x.fillStyle = color; x.textAlign = 'center'; x.fillText(s, 0, 0); x.restore(); }); }

function table(g) {
  const wood = tex(512, 256, (x, w, h) => {
    x.fillStyle = '#6b3f22'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { x.strokeStyle = i % 2 ? '#7d4d2b' : '#54301a'; x.lineWidth = 1 + i % 3; x.beginPath(); const y = i * 37 % h; x.moveTo(0, y); x.bezierCurveTo(w / 3, y + 9, w / 1.5, y - 9, w, y); x.stroke(); }
  });
  add(g, box(6.2, .18, 3.5), new THREE.MeshStandardMaterial({ map: wood, roughness: .55 }), .2, -.093, .2);
}
function wall(g, t) {
  const m = add(g, new THREE.PlaneGeometry(5.6, 2.8), new THREE.MeshBasicMaterial({ map: t, transparent: true }), .2, 1.5, -2.4);
  m.castShadow = false;
}
const panel = c => tex(1024, 512, (x, w, h) => { x.fillStyle = c; x.beginPath(); x.roundRect(0, 0, w, h, 48); x.fill(); });
function library(g) {
  wall(g, tex(2048, 1024, (x, w, h) => {
    x.beginPath(); x.roundRect(0, 0, w, h, 60); x.clip(); x.fillStyle = '#1c0f09'; x.fillRect(0, 0, w, h);
    const c = ['#7a2e2a', '#24496b', '#2f5d46', '#b08a45', '#4a3060', '#8a5a32'];
    for (let y = 0, n = 0; y < h; y += 128) {
      for (let px = 4; px < w; n++) { const bw = 16 + n * 7 % 22, bh = 80 + n * 13 % 36; x.fillStyle = c[n * 5 % 6]; x.fillRect(px, y + 120 - bh, bw, bh); x.fillStyle = '#d9b56a'; x.fillRect(px + 3, y + 136 - bh, bw - 6, 3); px += bw + 3; }
      x.fillStyle = '#5a351d'; x.fillRect(0, y + 120, w, 9);
    }
  }));
}
function pencil(g, x, z, ry, color = '#e8a33d', y = .04) {
  const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.y = ry; g.add(p);
  add(p, cyl(.035, .8, .035, 6), color, 0, 0, 0, 0, 0, PI / 2);
  add(p, cyl(0, .13, .035, 6), '#e9c99a', -.46, 0, 0, 0, 0, PI / 2);
  add(p, cyl(.037, .09), '#e77f93', .44, 0, 0, 0, 0, PI / 2);
}
function sena(g) {
  const m = image('images/escenas/sena.webp');
  [[-1.9, 1.4], [-1.45, 1.6], [1.15, 1.3], [2.45, -.35]].forEach(([x, z]) => add(g, new THREE.PlaneGeometry(.24, .24), m, x, .012, z, FLAT));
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
  add(g, cyl(.2, .07), M('#b88a35', .3, .9), 1.05, .035, 1.4);
  add(g, cyl(.17, .01), '#f2e9d0', 1.05, .075, 1.4);
  add(g, box(.045, .01, .27), '#d4462f', 1.05, .085, 1.4, 0, .6);
  pencil(g, -.2, 1.45, .12);
}
function tree(g, x, z, s) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(s); g.add(t);
  add(t, cyl(.06, .7, .1), '#7a4a2c', 0, .35);
  [[0, 1, .3], [-.22, .75, .2], [.23, .8, .22]].forEach(([a, b, r], i) => add(t, ball(r), i ? '#58a832' : '#6cc23c', a, b).scale.y = .7);
}
function climate(g) {
  const geo = new THREE.SphereGeometry(.95, 64, 48), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / .95 * .48, .5 + p.getY(i) / .95 * .48);
  const map = new THREE.TextureLoader().load('images/escenas/tierra.webp', () => dispatchEvent(new Event('escena-lista')));
  map.colorSpace = THREE.SRGBColorSpace;
  add(g, geo, new THREE.MeshStandardMaterial({ map, roughness: .65 }), 1.2, 1.75, -1.9);
  [[-2.5, -.9, 1.2], [-2.35, .5, .8], [2.45, -.9, 1.3], [2.6, .7, .8], [1.55, -1.25, .9], [-1.9, -1.45, 1.1]].forEach(a => tree(g, ...a));
}
function parking(g) {
  wall(g, panel('#eeeae2'));
  print(g, 1.5, 1.05, tex(600, 420, x => {
    x.fillStyle = '#6f4a2f'; x.fillRect(0, 0, 600, 420); x.fillStyle = '#e8d9bd'; x.fillRect(28, 28, 544, 364);
    x.fillStyle = '#9c5b36'; x.beginPath(); x.roundRect(90, 215, 420, 85, 35); x.fill(); x.beginPath(); x.moveTo(170, 220); x.lineTo(230, 135); x.lineTo(370, 135); x.lineTo(445, 220); x.fill();
    x.fillStyle = '#e8d9bd'; x.fillRect(240, 153, 55, 60); x.fillRect(310, 153, 55, 60);
    x.fillStyle = '#3b2b20'; [180, 420].forEach(c => { x.beginPath(); x.arc(c, 300, 45, 0, 7); x.fill(); });
  }), 1.75, 1.95, -2.35, 0);
  const bill = tex(256, 128, x => { x.fillStyle = '#9fcf9a'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#2f6b3a'; x.lineWidth = 8; x.strokeRect(10, 10, 236, 108); words(x, [['$ 50.000', 128, 82, '48px Anton', '#2f6b3a']]); });
  [0, 1, 2, 3].forEach(i => print(g, .65, .32, bill, -1.2 + i * .14, .01 + i * .006, 1.42, FLAT, i * .18 - .2));
  add(g, cyl(.27, .08), M('#c8ccd4', .25, .9), .8, .04, 1.4);
  print(g, .46, .46, tex(256, 256, x => { x.fillStyle = '#fff'; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.fill(); words(x, [['00:42', 128, 150, '64px Anton', '#111']]); }), .8, .085, 1.4);
  add(g, cyl(.04, .09), '#c8ccd4', .8, .04, 1.09, PI / 2);
}
function cards(g) {
  const card = tex(256, 400, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 400); x.fillStyle = '#39a900'; x.fillRect(0, 0, 256, 90); x.fillStyle = '#ccd'; x.fillRect(68, 115, 120, 140); words(x, [['SENA', 128, 66, '52px Anton', '#fff'], ['APRENDIZ', 128, 310, '36px Anton', '#222']]); x.fillStyle = '#222'; for (let i = 40; i < 216; i += 9) x.fillRect(i, 340, 3 + i % 4, 40); });
  [[-1.2, -.3], [-.75, .15], [-.3, -.1]].forEach(([x, r], i) => print(g, .34, .53, card, x, .01 + i * .004, 1.42, FLAT, r));
  add(g, box(1, .5, .65), '#e8eaee', 2.05, .25, -.8); add(g, box(.85, .16, .5), '#2b2f36', 2.05, .57, -.85);
  add(g, box(.65, .04, .06), '#111', 2.05, .2, -.47); print(g, .34, .5, card, 2.05, .23, -.28, FLAT);
  add(g, box(.12, .06, .02), '#39a900', 2.38, .4, -.465);
}
function goals(g) {
  wall(g, panel('#f1efea'));
  print(g, 3.6, 1, tex(1440, 400, x => { x.fillStyle = '#6d727b'; x.fillRect(0, 0, 1440, 400); words(x, [['METAS DE ESTE AÑO', 720, 250, '150px Anton', '#fff']]); }), .4, 2.3, -2.35, 0);
  print(g, .8, 1, tex(320, 400, x => { x.fillStyle = '#8b5cf6'; x.fillRect(0, 0, 320, 400); words(x, ['Metas', 'de este', 'año'].map((s, i) => [s, 160, 130 + i * 90, '700 80px Caveat', '#fff'])); }), 2.05, .012, -.7, FLAT, -.2);
  pencil(g, -.5, 1.45, .1, '#22b8cf');
  const geo = new THREE.IcosahedronGeometry(.17, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 33) * .22; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  geo.computeVertexNormals();
  const paper = new THREE.MeshStandardMaterial({ color: '#eee', flatShading: true });
  [[-2.35, .2], [-2.45, .9], [-2.2, -.5]].forEach(([x, z]) => add(g, geo, paper, x, .16, z, x, z));
}
function food(g, moto, title) {
  print(g, 4.4, 1.1, tex(1600, 400, x => { x.shadowColor = '#7df9ff'; x.shadowBlur = 30; words(x, title.map((s, i) => [s, 800, title.length > 1 ? 160 + i * 170 : 260, `${title.length > 1 ? 120 : 210}px Pacifico`, i ? '#ffd58a' : '#cdfbff'])); }), .2, 2.35, -2.35, 0);
  add(g, cyl(3, .16, 3, 64), '#3b2a8c', .2, -.085, .2).scale.z = .6;
  const husk = new THREE.MeshStandardMaterial({ roughness: .7, map: tex(256, 256, x => { x.fillStyle = '#e9b23c'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#c98a22'; for (let i = 0; i < 256; i += 11) x.fillRect(i, 0, 3, 256); }) });
  add(g, cyl(.55, .3), '#6d4bd1', 2.05, .15, -.85);
  [[1.85, -.95], [2.25, -.75]].forEach(([x, z]) => { add(g, ball(.3), husk, x, .48, z, 0, .4).scale.set(1.25, .6, .8); add(g, tor(.2, .03), '#f2d28b', x, .48, z, 0, .4 + PI / 2).scale.set(1.15, .9, 1); });
  [-.2, .2].forEach((r, i) => { const x = -.5 + i * .5; add(g, cyl(.025, .7), M('#cfd3da', .25, .9), x, .03, 1.45, PI / 2, 0, r); add(g, ball(.12), M('#cfd3da', .25, .9), x + r * 1.8, .04, 1.05).scale.set(.8, .3, 1.1); });
  const s = new THREE.Group(); s.position.set(-2.4, 0, .1); g.add(s);
  if (moto) {
    [-.38, .38].forEach(x => add(s, tor(.2, .07), '#15151b', x, .27));
    add(s, box(.65, .22, .22), '#ff3d71', 0, .42); add(s, box(.38, .09, .2), '#222', -.12, .58);
    add(s, cyl(.035, .65), '#ccd', .36, .58, 0, 0, 0, .35); add(s, cyl(.025, .4), '#222', .24, .9, 0, PI / 2);
    add(s, box(.34, .3, .32), '#ffb81c', -.45, .76);
  } else {
    add(s, cyl(.25, .1), '#222', 0, .05); add(s, cyl(.06, .65), '#8a4a24', 0, .42);
    add(s, cyl(.025, .35), '#ccd', 0, .9); add(s, box(.46, .55, .04), M('#cfd3da', .3, .8), 0, 1.33);
    [-.12, 0, .12].forEach(x => add(s, box(.045, .35, .05), '#555', x, 1.34));
  }
}
function bills(g) {
  const sheet = (lines) => tex(256, 340, x => { x.fillStyle = '#fbfaf5'; x.fillRect(0, 0, 256, 340); words(x, lines.map(([s, y, px]) => [s, 128, y, `${px}px Anton`, '#1d2b22'])); x.fillStyle = '#99a'; for (let y = 150; y < 260; y += 24) x.fillRect(30, y, 196, 4); });
  const a = sheet([['CONTRATO', 60, 42], ['-------------', 100, 30], ['$ 5.000.000', 305, 38]]), b = sheet([['$', 115, 110], ['TOTAL', 305, 38]]);
  [[-1.55, 1.4, .25, a], [-.85, 1.45, -.15, b], [-.1, 1.4, .1, a], [.65, 1.5, -.25, b], [1.85, -.7, .3, a], [2.35, -.9, -.2, b], [-2.45, .3, .15, a]].forEach(([x, z, r, t], i) => print(g, .5, .66, t, x, .008 + i * .002, z, FLAT, r));
  sena(g);
}
function crayons(g) {
  const doodle = tex(300, 380, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 300, 380); ['#e63946', '#3b82f6', '#22c55e', '#a855f7'].forEach((c, i) => { x.strokeStyle = c; x.lineWidth = 6; x.beginPath(); x.arc(80 + i * 45, 80 + i * 40, 30 + i * 6, 0, 7); x.stroke(); x.beginPath(); x.moveTo(20, 260 + i * 25); for (let k = 1; k < 9; k++) x.lineTo(20 + k * 32, 250 + i * 25 + (k % 2) * 35); x.stroke(); }); });
  [[-.9, 1.42, .2], [-.3, 1.45, -.2], [1.95, -.75, .3]].forEach(([x, z, r], i) => print(g, .55, .7, doodle, x, .008 + i * .003, z, FLAT, r));
  ['#e63946', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'].forEach((c, i) => { const x = .45 + i * .17; add(g, cyl(.05, .45), c, x, .05, 1.45, PI / 2, 0, i * .05 - .1); add(g, cyl(0, .11, .05), c, x + (i * .05 - .1) * .28, .05, 1.17, FLAT); });
  ['#e8a33d', '#ec4899', '#22b8cf'].forEach((c, i) => pencil(g, -2.35, .1 + i * .22, .25 + i * .15, c));
}
const SETS = {
  'NoteFlow': g => { table(g); library(g); },
  'CV Web': g => { table(g); notebook(g); },
  'Cambio Climático': g => { table(g); climate(g); },
  'Parking Center S.A.S': g => { table(g); parking(g); },
  'Carnetización Digital Institucional': g => { table(g); cards(g); sena(g); },
  'developer-os': g => { table(g); goals(g); },
  'Herencia Culinaria': g => food(g, false, ['Herencia Culinaria', 'Culinary Heritage']),
  'Ñam': g => food(g, true, ['Ñam']),
  'Cuentas de cobro de contratistas SENA': g => { table(g); bills(g); },
  'Forma3DAI': g => { table(g); crayons(g); }
};
const built = {};
export function prebuild(scene, name) {
  if (built[name] || !SETS[name]) return;
  built[name] = new THREE.Group(); built[name].visible = false; SETS[name](built[name]); scene.add(built[name]);
}
export function showSet(scene, name) {
  let nuevo = false;
  if (!built[name] && SETS[name]) { built[name] = new THREE.Group(); SETS[name](built[name]); scene.add(built[name]); nuevo = true; }
  for (const k in built) built[k].visible = k === name;
  return nuevo;
}
