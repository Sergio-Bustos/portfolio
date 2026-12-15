/* ============================================================
   INTRO 3D — "Tú lo sueñas. SB lo hace."
   · Logo SB extruido en Three.js (Space Grotesk Bold) controlado por el scroll
   · Texto que se enciende palabra por palabra y zoom final hacia el logo
   · Puente Habilidades → Proyectos (luces de colores + títulos)
   ============================================================ */
/* Three.js se importa dentro de init3D(): si el CDN falla, el resto de la intro (texto, scroll) sigue funcionando */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const range = (v, a, b) => clamp((v - a) / (b - a));
const sm = t => t * t * (3 - 2 * t);
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

const story = document.getElementById('inicio');
const bridge = document.getElementById('sbBridge');
if (!story && !bridge) throw new Error('intro3d: sin secciones');

const progress = sec => { const r = sec.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };

/* ---------- Luces desenfocadas (bokeh) del fondo del hero ---------- */
const pin = story && story.querySelector('.sb-pin');
const dots = [];
if (pin) {
    const host = pin.querySelector('.sb-bg'), cols = ['#8b5cf6', '#22d3ee', '#f472b6', '#8b5cf6', '#ffffff'];
    for (let i = 0; i < 22; i++) {
        const r = n => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
        const d = document.createElement('i'), s = 6 + r(1) * 26;
        d.className = 'sb-dot';
        d.style.cssText = `left:${(r(2) * 100).toFixed(1)}%;top:${(r(3) * 100).toFixed(1)}%;width:${s}px;height:${s}px;--c:${cols[i % cols.length]};--o:${(.18 + r(4) * .42).toFixed(2)}`;
        host.appendChild(d); dots.push([d, .3 + r(5) * 1.2]);
    }
}

/* ---------- Texto central, palabra por palabra (respeta el idioma ES/EN) ---------- */
const st = document.getElementById('sbStatement');
let words = [];
function buildStatement() {
    if (!st) return;
    const t = (window.PBI18n && window.PBI18n.t) ? window.PBI18n.t : x => x;
    const a = t(st.dataset.a), b = t(st.dataset.b);
    st.textContent = ''; words = [];
    st.setAttribute('aria-label', a + ' ' + b);
    [[a, 0], [b, 1]].forEach(([txt, hl]) => txt.split(/\s+/).forEach(w => {
        const s = document.createElement('span');
        s.className = 'w' + (hl ? ' hl' : ''); s.textContent = w; s.setAttribute('aria-hidden', 'true');
        st.appendChild(s); st.appendChild(document.createTextNode(' ')); words.push(s);
    }));
}
buildStatement();
document.addEventListener('pb-lang', buildStatement);

/* ---------- Logo SB en 3D ---------- */
const FONT_TTF = 'https://cdn.jsdelivr.net/npm/@fontsource/space-grotesk@5.0.8/files/space-grotesk-latin-700-normal.woff';
const FONT_JSON = 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/fonts/helvetiker_bold.typeface.json';
async function loadFont(FontLoader, TTFLoader) {
    try {
        const json = await new Promise((ok, ko) => new TTFLoader().load(FONT_TTF, ok, undefined, ko));
        return new FontLoader().parse(json);
    } catch (e) {
        return new Promise((ok, ko) => new FontLoader().load(FONT_JSON, ok, undefined, ko));   // respaldo
    }
}

let R = null;   // { renderer, scene, camera, logo, lights }
async function init3D() {
    if (!pin) return;
    const cv = pin.querySelector('.sb-canvas');
    try {
        const gl = document.createElement('canvas');
        if (!(gl.getContext('webgl2') || gl.getContext('webgl'))) throw new Error('sin WebGL');
        const [THREE, { RoomEnvironment }, { FontLoader }, { TTFLoader }, { TextGeometry }] = await Promise.all([
            import('three'), import('three/addons/environments/RoomEnvironment.js'), import('three/addons/loaders/FontLoader.js'),
            import('three/addons/loaders/TTFLoader.js'), import('three/addons/geometries/TextGeometry.js')]);
        const font = await loadFont(FontLoader, TTFLoader);
        const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;
        const scene = new THREE.Scene();
        const pm = new THREE.PMREMGenerator(renderer);
        scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .7; pm.dispose();

        const mat = new THREE.MeshPhysicalMaterial({ color: 0x11121a, metalness: .9, roughness: .26, clearcoat: .7, clearcoatRoughness: .2 });
        const glyph = ch => {
            const g = new TextGeometry(ch, { font, size: 2.4, depth: .5, curveSegments: 12, bevelEnabled: true, bevelThickness: .05, bevelSize: .04, bevelSegments: 5 });
            g.computeBoundingBox(); const b = g.boundingBox;
            g.translate(-(b.max.x + b.min.x) / 2, -(b.max.y + b.min.y) / 2, -(b.max.z + b.min.z) / 2);
            return { g, w: b.max.x - b.min.x };
        };
        const S = glyph('S'), B = glyph('B'), gap = .16;
        const logo = new THREE.Group(); scene.add(logo);
        const mS = new THREE.Mesh(S.g, mat), mB = new THREE.Mesh(B.g, mat);
        const total = S.w + B.w + gap;
        mS.position.x = -total / 2 + S.w / 2; mB.position.x = total / 2 - B.w / 2; mB.position.z = -.12;
        logo.add(mS, mB);

        scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x1a1030, .5));
        const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-3, 4, 6); scene.add(key);
        const l1 = new THREE.PointLight(0x22d3ee, 150, 0, 2); l1.position.set(-5, 1.5, -2); scene.add(l1);
        const l2 = new THREE.PointLight(0xf472b6, 170, 0, 2); l2.position.set(5, -1.5, -2); scene.add(l2);
        const l3 = new THREE.PointLight(0x8b5cf6, 110, 0, 2); l3.position.set(0, -3.5, 4); scene.add(l3);

        const camera = new THREE.PerspectiveCamera(32, 1, .05, 80);
        R = { renderer, scene, camera, logo, total, mS, mB, l1, l2, l3, w: 0, h: 0 };
        resize();
        story.classList.add('is-3d');
        kick();
    } catch (e) {
        console.warn('[intro3d] 3D no disponible, se usa el logo plano:', e);
        story.classList.add('no-3d');
    }
}
function resize() {
    if (!R || !pin) return;
    const w = pin.clientWidth, h = pin.clientHeight;
    if (w === R.w && h === R.h) return;
    R.w = w; R.h = h;
    R.renderer.setSize(w, h, false);
    R.camera.aspect = w / h; R.camera.updateProjectionMatrix();
}

/* ---------- Bucle ---------- */
let storyVis = true, bridgeVis = false, running = false, started = 0, mx = 0, my = 0, tmx = 0, tmy = 0, P = 0;
const q = s => pin && pin.querySelector(s);
const el = pin ? { top: q('.sb-top'), h1: q('.sb-h1'), l1: q('.sb-l1'), l2: q('.sb-l2'), sub: q('.sb-sub'), ctas: q('.sb-ctas'), scroll: q('.sb-scroll'),
    scrim: q('.sb-scrim'), fade: q('.sb-fade'), fb: q('.sb-fallback') } : {};
const put = (e, o, y = 0, x = 0) => { if (!e) return; e.style.opacity = o.toFixed(3); e.style.transform = `translate3d(${x}px,${y}px,0)`; };

function drawStory(now) {
    const pl = document.querySelector('.preloader');
    if (!started && (!pl || pl.classList.contains('done'))) started = now;
    const intro = k => started ? ease(range((now - started) / 1000, k * .12, k * .12 + 1.1)) : 0;
    const target = progress(story);
    P += (target - P) * (reduced ? 1 : .14);
    const p = P, vh = innerHeight;

    // Fase 1: titular y texto de apoyo (se van al empezar a bajar)
    const out = sm(range(p, .1, .26));
    put(el.top, intro(0) * (1 - out));
    put(el.l1, intro(1) * (1 - out), -out * vh * .1 + (1 - intro(1)) * 30);
    put(el.l2, intro(2) * (1 - out), -out * vh * .14 + (1 - intro(2)) * 30);
    put(el.sub, intro(3) * (1 - out), -out * 40 + (1 - intro(3)) * 20);
    const ctaShow = Math.max(1 - sm(range(p, .08, .2)), sm(range(p, .84, .92)) * (1 - sm(range(p, .86, 1))));
    put(el.ctas, intro(4) * ctaShow, (1 - intro(4)) * 20);
    put(el.scroll, intro(5) * (1 - range(p, .02, .1)));

    // Fase 2: la frase central se enciende palabra por palabra
    const n = words.length || 1;
    const sIn = sm(range(p, .24, .32)), sOut = 1 - sm(range(p, .78, .88));
    put(st, sIn * sOut, 0);
    if (st) st.style.transform = `translate3d(-50%,calc(-50% + ${(1 - sIn) * 30 + (1 - sOut) * -30}px),0)`;
    words.forEach((w, i) => { const s = .3 + (i / n) * .28; w.style.opacity = (.16 + .84 * range(p, s, s + .05)).toFixed(3); });
    if (el.scrim) el.scrim.style.opacity = (sIn * sOut).toFixed(3);

    // Fase 3: zoom hacia el logo y salida a negro
    if (el.fade) el.fade.style.opacity = 0;
    // ...y ya en negro se disuelve en transparente: el fondo de la página aparece sin línea divisoria
    if (pin) pin.style.opacity = (1 - sm(range(p, .96, 1))).toFixed(3);
    dots.forEach(([d, k]) => { d.style.transform = `translate3d(0,${(-p * k * 140).toFixed(1)}px,0)`; });

    if (R) {
        resize();
        mx += (tmx - mx) * .06; my += (tmy - my) * .06;
        const pop = intro(0);
        const spin = -.5 + .9 * sm(range(p, 0, .32)) - .5 * sm(range(p, .32, .72)) + .2 * Math.sin(now / 2600);
        R.logo.rotation.set(.12 * sm(range(p, 0, .3)) - my * .1, spin + mx * .22, 0);
        // Responsive: en pantallas angostas el logo se encoge para caber completo (ancho visible a 8.6 de distancia)
        const fit = Math.min(1, (4.93 * R.camera.aspect * .82) / R.total);
        R.logo.position.y = Math.sin(now / 1800) * .06 - .1 * sm(range(p, 0, .3)) + (R.camera.aspect < .8 ? .2 : 0);
        R.logo.scale.setScalar(lerp(.86, 1, pop) * fit);
        R.mS.rotation.y = .12 * Math.sin(p * 6); R.mB.rotation.y = -.1 * Math.sin(p * 6);
        const dive = ease(range(p, .6, .96));
        R.camera.position.set(lerp(0, -.6, dive), lerp(0, .2, dive), lerp(lerp(8.6, 7.4, sm(range(p, 0, .3))), 1.1, dive));
        R.camera.lookAt(lerp(0, -.6, dive), 0, 0);
        R.l1.position.x = -5 + 3 * Math.sin(p * 5); R.l2.position.x = 5 - 3 * Math.sin(p * 5);
        R.renderer.render(R.scene, R.camera);
    } else if (el.fb) {
        el.fb.style.transform = `scale(${(1 + ease(range(p, .6, .96)) * 3).toFixed(3)})`;
    }
}

function drawBridge() {
    const pb = bridge.querySelector('.sb-bridge-pin'), p = progress(bridge);
    pb.style.setProperty('--bp', p.toFixed(4));
    pb.style.setProperty('--bo', sm(range(p, .04, .38)).toFixed(3));
    pb.style.setProperty('--tm', sm(range(p, .2, .4)).toFixed(3));
    pb.style.setProperty('--t1', ease(range(p, .16, .5)).toFixed(3));
    pb.style.setProperty('--t2', ease(range(p, .38, .72)).toFixed(3));
    pb.style.setProperty('--bf', (1 - sm(range(p, .94, 1))).toFixed(3));
}

function frame(now) {
    running = false;
    if (storyVis && story) drawStory(now);
    if (bridgeVis && bridge) drawBridge();
    if ((storyVis && story && (Math.abs(progress(story) - P) > 5e-4 || !started || now - started < 2500 || R)) || bridgeVis) { running = true; requestAnimationFrame(frame); }
}
function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }

if (story) new IntersectionObserver(e => { storyVis = e[0].isIntersecting; kick(); }, { rootMargin: '10% 0px' }).observe(story);
if (bridge) new IntersectionObserver(e => { bridgeVis = e[0].isIntersecting; kick(); }, { rootMargin: '10% 0px' }).observe(bridge);
addEventListener('scroll', kick, { passive: true });
addEventListener('resize', kick, { passive: true });
if (finePointer && !reduced && pin) {
    pin.addEventListener('pointermove', e => { tmx = (e.clientX / innerWidth - .5) * 2; tmy = (e.clientY / innerHeight - .5) * 2; kick(); });
    pin.addEventListener('pointerleave', () => { tmx = tmy = 0; kick(); });
}
kick();
init3D();
