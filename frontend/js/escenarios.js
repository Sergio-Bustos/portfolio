import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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
const print = (g, w, h, t, x, y, z, rx = FLAT, rz = 0) => add(g, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .8 }), x, y, z, rx, 0, rz);
const image = url => new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; dispatchEvent(new Event('escena-lista')); }), transparent: true, depthWrite: false });
function words(x, list) { list.forEach(([s, px, py, font, color, rot = 0]) => { x.save(); x.translate(px, py); x.rotate(rot); x.font = font; x.fillStyle = color; x.textAlign = 'center'; x.fillText(s, 0, 0); x.restore(); }); }

function table(g) {
  const wood = tex(1024, 512, (x, w, h) => {
    x.fillStyle = '#6b3f22'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { x.strokeStyle = i % 2 ? '#7d4d2b' : '#54301a'; x.lineWidth = .5 + i % 4; x.globalAlpha = .35 + (i % 5) * .13; x.beginPath(); const y = i * 37 % h; x.moveTo(0, y); x.bezierCurveTo(w / 3, y + 9, w / 1.5, y - 9, w, y); x.stroke(); }
  });
  add(g, box(6.2, .18, 3.5), new THREE.MeshPhysicalMaterial({ map: wood, bumpMap: wood, bumpScale: 1.2, roughness: .42, clearcoat: .6, clearcoatRoughness: .25 }), .2, -.093, .2);
}
function wall(g, t) {
  const m = add(g, new THREE.PlaneGeometry(6.2, 2.8), new THREE.MeshBasicMaterial({ map: t, transparent: true }), .2, 1.5, -2.4);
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
  const hojas = new THREE.InstancedMesh(new THREE.SphereGeometry(.065, 8, 6), new THREE.MeshStandardMaterial({ roughness: .6 }), 420), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < 420; i++) {
    const [cx, cy, r] = [[0, 1, .34], [-.22, .76, .23], [.23, .8, .25]][i % 3], a = i * 2.39996, v = 1 - 2 * ((i * .618) % 1), h = Math.sqrt(1 - v * v), d = r * (.75 + (i % 7) * .045);
    o.position.set(cx + Math.cos(a) * h * d, cy + v * d * .75, Math.sin(a) * h * d); o.rotation.set(a, i, v); o.scale.set(1, .35, .7); o.updateMatrix();
    hojas.setMatrixAt(i, o.matrix); hojas.setColorAt(i, c.setHSL(.27 + (i % 9) * .006, .6, .28 + (i % 11) * .022));
  }
  t.add(hojas);
}
function climate(g) {
  [[-2.7, -1.05, 1.3], [-2.65, 1.15, .65], [2.8, -1.05, 1.3], [2.75, 1.15, .65]].forEach(a => tree(g, ...a));
}
function money(g, x0, z0) {
  const bill = tex(256, 128, x => { x.fillStyle = '#9fcf9a'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#2f6b3a'; x.lineWidth = 8; x.strokeRect(10, 10, 236, 108); words(x, [['$ 50.000', 128, 82, '48px Anton', '#2f6b3a']]); });
  [0, 1, 2, 3].forEach(i => print(g, .65, .32, bill, x0 + i * .14, .016 + i * .006, z0, FLAT, i * .18 - .2));
}
function parking(g) {
  moto(g, -2.6, .1); money(g, -1.2, 1.42);
  add(g, cyl(.27, .08), M('#c8ccd4', .25, .9), .8, .04, 1.4);
  print(g, .46, .46, tex(256, 256, x => { x.fillStyle = '#fff'; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.fill(); words(x, [['00:42', 128, 150, '64px Anton', '#111']]); }), .8, .085, 1.4);
  add(g, cyl(.04, .09), '#c8ccd4', .8, .04, 1.09, PI / 2);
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
  const cup = M('#f4f1ea', .3);
  add(g, cyl(.22, .02), cup, 1.55, .012, 1.4); add(g, cyl(.15, .28, .12), cup, 1.55, .16, 1.4);
  add(g, cyl(.13, .01), '#4a2a18', 1.55, .302, 1.4); add(g, tor(.08, .022), cup, 1.72, .17, 1.4);
  pencil(g, -.5, 1.45, .1, '#22b8cf');
  const geo = new THREE.IcosahedronGeometry(.17, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 33) * .22; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  geo.computeVertexNormals();
  const paper = new THREE.MeshStandardMaterial({ color: '#eee', flatShading: true });
  [[-2.35, .2], [-2.45, .9], [-2.2, -.5]].forEach(([x, z]) => add(g, geo, paper, x, .16, z, x, z));
}
function cutlery(g, x, z) {
  const m = M('#cfd3da', .25, .9);
  [true, false].forEach(fork => {
    const c = new THREE.Group(); c.position.set(x, fork ? .03 : .075, z); c.rotation.y = fork ? .3 : -.3; g.add(c);
    add(c, box(.45, .035, .07), m, .2, 0, 0);
    if (fork) { add(c, box(.14, .03, .17), m, -.08, 0, 0); [-.065, 0, .065].forEach(k => add(c, box(.22, .025, .03), m, -.26, 0, k)); }
    else add(c, box(.42, .015, .11), m, -.23, 0, .015);
  });
}
function moto(g, x, z) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.scale.setScalar(.72); g.add(s);
  [-.38, .38].forEach(a => add(s, tor(.2, .07), '#15151b', a, .27));
  add(s, box(.65, .22, .22), '#ff3d71', 0, .42); add(s, box(.38, .09, .2), '#222', -.12, .58);
  add(s, cyl(.035, .65), '#ccd', .36, .58, 0, 0, 0, .35); add(s, cyl(.025, .4), '#222', .24, .9, 0, PI / 2);
  add(s, box(.34, .3, .32), '#ffb81c', -.45, .76);
}
function tamal(g, x, z) {
  add(g, cyl(.42, .025), '#2f7d32', x, .013, z).scale.set(1.25, 1, .85);
  add(g, ball(.27), '#f0c45a', x, .06, z).scale.set(1.25, .4, .85);
  [['#8a4b2a', -.12, -.04], ['#8a4b2a', .11, .07], ['#f57c20', .02, -.1], ['#f57c20', -.08, .1]].forEach(([c, a, b]) => add(g, box(.11, .07, .09), c, x + a, .17, z + b, 0, a * 9));
  [[.14, -.07], [-.01, .03], [.2, .02], [-.18, .04]].forEach(([a, b]) => add(g, ball(.035), '#5cb338', x + a, .18, z + b));
}
function food(g, isNam, title) {
  if (title) print(g, 3, .75, tex(1600, 400, x => { x.shadowColor = '#7df9ff'; x.shadowBlur = 30; words(x, [[title, 800, 260, '210px Pacifico', '#cdfbff']]); }), .2, 2.35, -1.8, 0);
  add(g, cyl(3.3, .16, 3.3, 64), '#3b2a8c', .2, -.085, .2).scale.z = .75;
  tamal(g, -1.25, 1.45); tamal(g, 1.3, 1.45);
  cutlery(g, .02, 1.5);
  if (isNam) return moto(g, -2.6, .1);
  const s = new THREE.Group(); s.position.set(-2.4, 0, .1); g.add(s);
  add(s, cyl(.25, .1), '#222', 0, .05); add(s, cyl(.06, .65), '#8a4a24', 0, .42);
  add(s, cyl(.025, .35), '#ccd', 0, .9); add(s, box(.46, .55, .04), M('#cfd3da', .3, .8), 0, 1.33);
  [-.12, 0, .12].forEach(a => add(s, box(.045, .35, .05), '#555', a, 1.34));
}
function bills(g) {
  const sheet = (lines) => tex(256, 340, x => { x.fillStyle = '#fbfaf5'; x.fillRect(0, 0, 256, 340); words(x, lines.map(([s, y, px]) => [s, 128, y, `${px}px Anton`, '#1d2b22'])); x.fillStyle = '#99a'; for (let y = 150; y < 260; y += 24) x.fillRect(30, y, 196, 4); });
  const a = sheet([['CONTRATO', 60, 42], ['-------------', 100, 30], ['$ 5.000.000', 305, 38]]), b = sheet([['$', 115, 110], ['TOTAL', 305, 38]]);
  [[-1.55, 1.4, .25, a], [-.85, 1.45, -.15, b], [-.1, 1.4, .1, a], [.65, 1.5, -.25, b], [1.85, -.7, .3, a], [2.35, -.9, -.2, b], [-2.45, .3, .15, a]].forEach(([x, z, r, t], i) => print(g, .5, .66, t, x, .008 + i * .002, z, FLAT, r));
  money(g, 1.6, 1.35);
  sena(g);
}
function crayons(g) {
  const doodle = tex(300, 380, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 300, 380); ['#e63946', '#3b82f6', '#22c55e', '#a855f7'].forEach((c, i) => { x.strokeStyle = c; x.lineWidth = 6; x.beginPath(); x.arc(80 + i * 45, 80 + i * 40, 30 + i * 6, 0, 7); x.stroke(); x.beginPath(); x.moveTo(20, 260 + i * 25); for (let k = 1; k < 9; k++) x.lineTo(20 + k * 32, 250 + i * 25 + (k % 2) * 35); x.stroke(); }); });
  [[-.9, 1.42, .2], [-.3, 1.45, -.2], [1.95, -.75, .3]].forEach(([x, z, r], i) => print(g, .55, .7, doodle, x, .008 + i * .003, z, FLAT, r));
  ['#e63946', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'].forEach((c, i) => { const x = .45 + i * .17; add(g, cyl(.05, .45), c, x, .05, 1.45, PI / 2, 0, i * .05 - .1); add(g, cyl(0, .11, .05), c, x + (i * .05 - .1) * .28, .05, 1.17, FLAT); });
  ['#e8a33d', '#ec4899', '#22b8cf', '#22c55e', '#ef4444', '#8b5cf6'].forEach((c, i) => pencil(g, -2.8 + i * .13, .2, PI / 2 + (i % 2) * .08, c));
  const regla = tex(512, 64, x => { x.fillStyle = '#f7d774'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#333'; for (let i = 8; i < 512; i += 16) x.fillRect(i, 0, 3, i % 80 === 8 ? 32 : 18); });
  print(g, 1.1, .14, regla, -1.75, .016, 1.5, FLAT, .12); print(g, .9, .12, regla, 2.6, .016, .3, FLAT, 1.45);
  const tri = new THREE.Shape([[0, 0], [.7, 0], [0, .5]].map(q => new THREE.Vector2(...q))), hole = new THREE.Path([[.1, .09], [.4, .09], [.1, .3]].map(q => new THREE.Vector2(...q)));
  tri.holes.push(hole);
  [['#38bdf8', -2.75, 1.35], ['#fb7185', 2.2, 1.35]].forEach(([c, x, z]) => add(g, new THREE.ShapeGeometry(tri), new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: .85, side: THREE.DoubleSide }), x, .02, z, FLAT));
}
function cup(g, x, z, color = '#f4f1ea') {
  add(g, cyl(.15, .28, .12), color, x, .14, z); add(g, cyl(.13, .01), '#4a2a18', x, .285, z); add(g, tor(.08, .022), color, x + .17, .15, z);
}
function study(g) {
  [['#7a2e2a', 0], ['#24496b', .25], ['#b08a45', -.15]].forEach(([c, a], i) => add(g, box(.62, .11, .44), c, 2.7, .056 + i * .112, -.55, 0, a));
  add(g, cyl(.24, .05), '#222', -2.6, .025, -.5); add(g, cyl(.025, 1.1), '#222', -2.6, .58, -.5);
  add(g, cyl(.1, .26, .26), '#e8a33d', -2.45, 1.17, -.5, 0, 0, .6);
  cup(g, -1.5, 1.45); pencil(g, 0, 1.5, .15);
}
function eco(g) {
  add(g, cyl(.2, .42, .15), '#2563eb', .9, .21, 1.45); add(g, tor(.2, .025), '#1d4ed8', .9, .42, 1.45, FLAT);
  add(g, cyl(.16, .22, .11), '#b4562f', -.15, .11, 1.5); [-.1, 0, .1].forEach(a => add(g, ball(.11), '#4ade80', -.15 + a, .3 - Math.abs(a), 1.5));
  add(g, box(.75, .03, .48), '#1e3a8a', -1.35, .17, 1.45, .45); add(g, box(.05, .15, .05), '#999', -1.35, .075, 1.42);
  add(g, cyl(.025, 1.3, .05), '#eee', 2.6, .65, -.1); [0, 1, 2].forEach(i => { const a = i * PI * 2 / 3; add(g, box(.08, .55, .02), '#fff', 2.6 - Math.sin(a) * .27, 1.3 + Math.cos(a) * .27, -.05, 0, 0, a); });
}
function parkingExtra(g) {
  add(g, cyl(.035, 1), '#999', 2.65, .5, -.6);
  print(g, .55, .55, tex(256, 256, x => { x.fillStyle = '#2563eb'; x.fillRect(0, 0, 256, 256); words(x, [['P', 128, 205, '210px Anton', '#fff']]); }), 2.65, 1.25, -.56, 0);
  add(g, box(.55, .14, .28), '#dc2626', -.05, .13, 1.5); add(g, box(.3, .13, .26), '#fca5a5', -.07, .26, 1.5);
  [-.18, .18].forEach(a => [-.14, .14].forEach(b => add(g, cyl(.07, .05), '#111', -.05 + a, .07, 1.5 + b, FLAT)));
}
function idExtra(g) {
  add(g, box(.45, .28, .2), '#222', 1.25, .14, 1.45); add(g, cyl(.11, .12), '#555', 1.25, .15, 1.6, FLAT); add(g, box(.12, .07, .1), '#39a900', 1.15, .31, 1.45);
  add(g, tor(.27, .022), '#39a900', 2.25, .025, 1.25, FLAT).scale.y = .6; add(g, box(.16, .02, .24), '#eee', 2.25, .02, 1.48);
}
function office(g) {
  add(g, box(.5, .07, .7), '#2b2f36', -2.6, .035, -.7, 0, .2); add(g, box(.38, .02, .15), '#9fe8c0', -2.63, .08, -.91, 0, .2);
  [0, 1, 2].forEach(i => [0, 1, 2].forEach(j => add(g, box(.08, .03, .08), '#e5e7eb', -2.71 + i * .13, .08, -.68 + j * .13)));
  add(g, box(.3, .1, .2), '#7a4a2c', 2.65, .05, .6); add(g, cyl(.05, .22), '#7a4a2c', 2.65, .2, .6); add(g, ball(.09), '#7a4a2c', 2.65, .34, .6);
}
function pot(g) {
  add(g, cyl(.34, .42, .28), '#a4452a', 2.45, .21, -.75); add(g, tor(.34, .03), '#7c2f1b', 2.45, .42, -.75, FLAT);
  add(g, cyl(.31, .02), '#e8a33d', 2.45, .41, -.75);
}
function fastFood(g) {
  add(g, cyl(.24, .42, .17), '#dc2626', 2.4, .21, -.7, 0, PI / 4);
  for (let i = 0; i < 9; i++) add(g, box(.05, .35, .05), '#facc15', 2.27 + (i % 3) * .12, .5 + (i % 2) * .05, -.8 + Math.floor(i / 3) * .09, 0, 0, (i % 3 - 1) * .15);
  add(g, cyl(.19, .55, .14), '#f4f1ea', 2.85, .275, 0); add(g, cyl(.015, .4), '#dc2626', 2.88, .7, 0, 0, 0, -.25);
}
const SETS = {
  'NoteFlow': g => { table(g); library(g); study(g); },
  'CV Web': g => { table(g); notebook(g); cup(g, -2.55, .3); },
  'Cambio Climático': g => { table(g); climate(g); eco(g); },
  'Parking Center S.A.S': g => { table(g); parking(g); parkingExtra(g); },
  'Carnetización Digital Institucional': g => { table(g); cards(g); sena(g); idExtra(g); },
  'developer-os': g => { table(g); goals(g); },
  'Herencia Culinaria': g => { food(g, false); pot(g); },
  'Ñam': g => { food(g, true); fastFood(g); },
  'Cuentas de cobro de contratistas SENA': g => { table(g); bills(g); office(g); },
  'Forma3DAI': g => { table(g); crayons(g); }
};
const built = {};
let sombra;
function contacto(set) {
  sombra ||= new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(128, 128, x => { const g = x.createRadialGradient(64, 64, 8, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }) });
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
  built[name] = new THREE.Group(); built[name].visible = false; SETS[name](built[name]); contacto(built[name]); scene.add(built[name]);
}
export function showSet(scene, name) {
  let nuevo = false;
  if (!built[name] && SETS[name]) { built[name] = new THREE.Group(); SETS[name](built[name]); contacto(built[name]); scene.add(built[name]); nuevo = true; }
  for (const k in built) built[k].visible = k === name;
  return nuevo;
}
