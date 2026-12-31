/* ============================================================
   PROYECTOS 3D — experiencia cinematográfica controlada por scroll
   ------------------------------------------------------------
   Sistema reutilizable para todas las <article class="p3d">:
     · data-shots="1|2|3"  → 1 = PC inicial, 2 = PC durante el scroll, 3 = celular
     · Izquierda: la tarjeta original del proyecto (HTML intacto)
     · Derecha: escena Three.js con laptop y celular modelados en 3D
   El progreso de la animación = posición del scroll dentro de la
   sección fijada (sticky). Si el scroll se detiene, la escena también.
   Rendimiento: un único contexto WebGL (fuera del DOM) dibuja la escena de
   cada sección visible y la copia a un <canvas> 2D dentro de su escenario.
   Así las texturas se suben una sola vez, no hay desfase con el scroll y
   solo se dibuja cuando algo cambia.
   ============================================================ */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { showSet, prebuild, fontsReady } from './escenarios.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const range = (v, a, b) => clamp((v - a) / (b - a));
const smooth = t => t * t * (3 - 2 * t);
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const DEG = Math.PI / 180;

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isSmall = () => innerWidth < 992;

/* Calidad / rendimiento (ajustable en un solo lugar)
   La resolución es la MISMA en reposo y durante el scroll: nunca se baja la nitidez. */
const QUALITY = {
    dprMin: 1.5,                         // nunca se renderiza por debajo de 2x (supermuestreo: bordes y texto más limpios)
    dprMax: 1.9, dprMaxSmall: 1.9,        // resolución máxima del 3D (PC / celular)
    texMax: 4096, texMaxSmall: 2048,    // lado máximo de las capturas subidas a la GPU
    sharpen: 0.4,                      // afinado de las capturas en pantalla (0 = sin afinado)
    lodBias: -0.4                       // <0 = texturas más nítidas al reducirse
};

/* ------------------------------------------------------------
   1. ESCENA: medidas y coreografía (unidades de escena)
   ------------------------------------------------------------ */
const LX = -0.55;                    // posición X del laptop
const PHONE = { W: 0.72, H: 1.48, D: 0.08 };
const DOCK = new THREE.Vector3(1.75, 0, 0.42);
const SHOT_ASPECT = 1920 / 1093;     // proporción de las capturas de PC (1920×1093 ≈ 16:9)
const SCREEN = { W: 2.8, H: 2.8 / SHOT_ASPECT };  // pantalla del laptop con la MISMA proporción: la captura calza completa, sin recortar los costados
const LID = { W: 3.0, H: SCREEN.H + 0.25 };       // tapa: marco de ~0.125 alrededor de la pantalla
const LID_CY = LID.H / 2;                         // centro vertical de la tapa (su borde inferior queda en la bisagra)
const LID_OPEN = -15 * DEG, LID_CLOSED = 88 * DEG;

// Celular: reposo (apoyado en su base) → protagonista (horizontal, frente a la cámara)
const PHONE_REST = { pos: new THREE.Vector3(DOCK.x, 0.1 + PHONE.H / 2 * Math.cos(.2), DOCK.z - PHONE.H / 2 * Math.sin(.2)), rot: new THREE.Vector3(-.2, -.32, 0) };
const PHONE_HERO = { pos: new THREE.Vector3(1.45, 1.05, 1.05), rot: new THREE.Vector3(0, -.08, 0) };

// Cámara por fotogramas clave: objetivo, dirección desde el objetivo y encuadre (ancho/alto a cubrir)
const KEYS = [
    { p: 0.00, t: [0.15, 0.66, -0.30], d: [0.10, 0.30, 1], w: 5.7, h: 3.2 },  // plano general
    { p: 0.12, t: [0.15, 0.45, 0.15], d: [-0.32, 0.48, 1], w: 5.3, h: 2.9 },  // giro por la izquierda, con toda la mesa
    { p: 0.25, t: [0.15, 0.45, 0.15], d: [0.32, 0.48, 1], w: 5.3, h: 2.9 },   // giro por la derecha
    { p: 0.38, t: [LX, 1.04, -1.25], d: [-0.04, 0.27, 1], w: 3.25, h: 2.05 }, // pantalla del PC
    { p: 0.52, t: [LX + .05, 1.02, -1.25], d: [0.06, 0.24, 1], w: 2.9, h: 1.75 }, // acercamiento máximo
    { p: 0.66, t: [0.75, 0.95, 0.20], d: [0.30, 0.20, 1], w: 3.4, h: 2.2 },   // transición PC → celular
    { p: 0.82, t: [1.45, 1.05, 1.05], d: [0.05, 0.06, 1], w: 1.95, h: 1.15 }, // celular protagonista
    { p: 1.00, t: [1.36, 1.03, 0.95], d: [0.20, 0.12, 1], w: 2.15, h: 1.3 }   // cierre: el celular sigue como protagonista
].map(k => ({ ...k, t: new THREE.Vector3(...k.t), d: new THREE.Vector3(...k.d).normalize() }));

/* ------------------------------------------------------------
   2. GEOMETRÍAS AUXILIARES
   ------------------------------------------------------------ */
function roundedShape(w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
}
// Plano con esquinas redondeadas y UV 0..1 (rotateUV: para la pantalla horizontal del celular)
function roundedPlane(w, h, r, rotateUV = false) {
    const g = new THREE.ShapeGeometry(roundedShape(w, h, r), 10);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
        const u = (pos.getX(i) + w / 2) / w, v = (pos.getY(i) + h / 2) / h;
        if (rotateUV) uv.setXY(i, 1 - v, u); else uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    return g;
}
// Bloque con esquinas redondeadas en planta y borde biselado (cuerpo del celular, tapa, base)
function roundedSlab(w, h, depth, r, bevel) {
    const g = new THREE.ExtrudeGeometry(roundedShape(w - bevel * 2, h - bevel * 2, Math.max(.001, r - bevel)), {
        depth: Math.max(.001, depth - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
        bevelSegments: 4, curveSegments: 10
    });
    g.translate(0, 0, -(depth - bevel * 2) / 2);
    g.computeVertexNormals();
    return g;
}
function canvasTexture(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* ------------------------------------------------------------
   3. MATERIAL DE PANTALLA (capturas reales + transición)
   Ajusta la captura al ancho de la pantalla como un navegador:
   si es más alta se desplaza (pan), si es más ancha se amplía hasta
   cubrir la pantalla (sin franjas vacías). uMix desliza la captura 2 sobre la 1 como un scroll de página.
   ------------------------------------------------------------ */
function screenMaterial(aspect) {
    return new THREE.ShaderMaterial({
        uniforms: {
            tA: { value: null }, tB: { value: null }, hasA: { value: 0 }, hasB: { value: 0 },
            uExtra: { value: 1 }, aspS: { value: aspect }, aspA: { value: 1.6 }, aspB: { value: 1.6 },
            tsA: { value: new THREE.Vector2(1 / 1600, 1 / 900) }, tsB: { value: new THREE.Vector2(1 / 1600, 1 / 900) },
            uSharp: { value: QUALITY.sharpen }, uBias: { value: QUALITY.lodBias },
            aTop: { value: new THREE.Color() }, aBot: { value: new THREE.Color() },
            bTop: { value: new THREE.Color() }, bBot: { value: new THREE.Color() },
            panA: { value: 0 }, panB: { value: 0 }, uMix: { value: 0 }, uPower: { value: 0 },
            uAccent: { value: new THREE.Color('#22d3ee') }, uAccent2: { value: new THREE.Color('#8b5cf6') },
            uOff: { value: new THREE.Color('#05060b') }
        },
        vertexShader: /* glsl */`
            varying vec2 vUv;
            void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */`
            uniform sampler2D tA, tB;
            uniform float uExtra, hasA, hasB, aspS, aspA, aspB, panA, panB, uMix, uPower, uSharp, uBias;
            uniform vec2 tsA, tsB;
            uniform vec3 aTop, aBot, bTop, bBot, uAccent, uAccent2, uOff;
            varying vec2 vUv;
            vec3 shot(sampler2D t, float aspI, float pan, vec3 top, vec3 bot, vec2 uv, vec2 ts) {
                float h = aspS / aspI;
                float ty = 1.0 - uv.y, iy, ux = uv.x;
                if (h >= 1.0) iy = ty / h + pan * (1.0 - 1.0 / h);   // más alta que la pantalla: se desplaza
                else {                                                 // más baja: se amplía hasta cubrir TODA la pantalla
                    iy = ty / uExtra + pan * (1.0 - 1.0 / uExtra);     // (se recortan un poco los costados, sin franjas vacías)
                    ux = 0.5 + (uv.x - 0.5) * h / uExtra;
                }
                // La textura se muestrea SIEMPRE, antes de cualquier 'if': dentro de una rama las derivadas
                // quedan indefinidas en el borde de la captura y la GPU elegía un mipmap erróneo
                // (fila de píxeles con el color promedio = "línea" encima de la imagen).
                // Además se descartan 2 texeles de cada borde (filas/columnas sucias de la captura).
                vec2 p = vec2(clamp(ux, 2.0 * ts.x, 1.0 - 2.0 * ts.x),
                              clamp(1.0 - iy, 2.0 * ts.y, 1.0 - 2.0 * ts.y));
                vec3 c = texture2D(t, p, uBias).rgb;
                // Afinado suave (unsharp mask): recupera el detalle que quita el filtrado al reducir la captura
                vec3 bl = (texture2D(t, p + vec2(ts.x, 0.0)).rgb + texture2D(t, p - vec2(ts.x, 0.0)).rgb
                         + texture2D(t, p + vec2(0.0, ts.y)).rgb + texture2D(t, p - vec2(0.0, ts.y)).rgb) * 0.25;
                vec3 img = clamp(c + (c - bl) * uSharp, 0.0, 1.0);
                // Borde de la captura (cuando es más baja que la pantalla): unión suavizada de ~1 px, sin escalón duro
                float aa = max(fwidth(iy), 1e-5);
                float wt = clamp(iy / aa + 0.5, 0.0, 1.0);
                float wb = clamp((1.0 - iy) / aa + 0.5, 0.0, 1.0);
                return mix(bot, mix(top, img, wt), wb);
            }
            void main() {
                vec3 off = uOff + vec3(0.010, 0.012, 0.030) * (1.0 - vUv.y) + uAccent2 * 0.035 * smoothstep(0.2, 1.0, vUv.x * vUv.y);
                float m = hasB > 0.5 ? uMix : 0.0;
                vec2 uvA = vec2(vUv.x, vUv.y - m);
                vec2 uvB = vec2(vUv.x, vUv.y + 1.0 - m);
                vec3 a = hasA > 0.5 ? shot(tA, aspA, panA, aTop, aBot, uvA, tsA) : off;
                vec3 b = hasB > 0.5 ? shot(tB, aspB, panB, bTop, bBot, uvB, tsB) : a;
                // La captura 2 entra deslizándose desde abajo mientras la 1 sube, como cuando
                // bajas por una página web (sin línea ni barrido luminoso)
                float ty = 1.0 - vUv.y;
                vec3 col = (ty + m < 1.0) ? a : b;
                col = mix(off, col, uPower);
                // (sin viñeteado ni brillo diagonal: la captura se ve tal cual es)
                gl_FragColor = vec4(col, 1.0);
                #include <colorspace_fragment>
            }`
    });
}

/* ------------------------------------------------------------
   4. CAPTURAS: carga perezosa + caché compartida
   ------------------------------------------------------------ */
const texCache = new Map();
let maxAniso = 4;
function loadShot(url) {
    if (texCache.has(url)) return texCache.get(url);
    const pr = new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            // La captura solo se reduce si supera el máximo (2048 px)
            let src = img;
            const cap = isSmall() ? QUALITY.texMaxSmall : QUALITY.texMax;
            if (img.width > cap) {
                const cv = document.createElement('canvas');
                cv.width = cap; cv.height = Math.round(img.height * cap / img.width);
                const cx = cv.getContext('2d'); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
                cx.drawImage(img, 0, 0, cv.width, cv.height);
                src = cv;
            }
            const tex = new THREE.Texture(src);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = maxAniso;
            tex.generateMipmaps = true;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.needsUpdate = true;
            // color de los bordes superior/inferior (relleno cuando la captura es muy ancha)
            const c = document.createElement('canvas'), cw = 48, ch = Math.max(2, Math.round(48 * img.height / img.width));
            c.width = cw; c.height = ch;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(img, 0, 0, cw, ch);
            const avg = y => {
                const d = ctx.getImageData(0, y, cw, 1).data; let r = 0, g = 0, b = 0;
                for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
                const n = d.length / 4;
                return new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace);
            };
            resolve({ tex, aspect: img.width / img.height, tw: src.width, th: src.height, top: avg(0), bot: avg(ch - 1) });
        };
        img.onerror = reject;
        img.src = url;
    });
    texCache.set(url, pr);
    return pr;
}

/* ------------------------------------------------------------
   5. MODELOS 3D: laptop + celular (inspirados en las referencias:
   formas suaves y redondeadas, aluminio claro, teclas oscuras,
   celular de marco grafito con isla y cámara trasera)
   ------------------------------------------------------------ */
function buildRig(small) {
    const scene = new THREE.Scene();
    const rig = new THREE.Group(); scene.add(rig);

    const alu = new THREE.MeshStandardMaterial({ color: 0x3b3e47, metalness: .85, roughness: .34 });
    const aluDark = new THREE.MeshStandardMaterial({ color: 0xb9b3a8, metalness: .55, roughness: .42 });   // trackpad champán
    const keyMat = new THREE.MeshStandardMaterial({ color: 0x0c0d11, metalness: .2, roughness: .6 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x020305, metalness: 0, roughness: .3 });
    const graphite = new THREE.MeshStandardMaterial({ color: 0x1b1d24, metalness: .85, roughness: .3 });
    const lens = new THREE.MeshStandardMaterial({ color: 0x0a0b10, metalness: .9, roughness: .08 });

    /* ---- Laptop ---- */
    const laptop = new THREE.Group(); laptop.position.x = LX; rig.add(laptop);

    const base = new THREE.Mesh(roundedSlab(3.0, 2.05, 0.09, 0.16, 0.03), alu);
    base.rotation.x = -Math.PI / 2; base.position.y = 0.045;
    base.castShadow = true; base.receiveShadow = true; laptop.add(base);

    // Teclado (instanciado: un solo draw call)
    const rows = [
        { d: .09, k: Array(14).fill(1) },
        { d: .15, k: [...Array(13).fill(1), 1.6] },
        { d: .15, k: [1.5, ...Array(12).fill(1), 1.1] },
        { d: .15, k: [1.8, ...Array(11).fill(1), 1.8] },
        { d: .15, k: [2.3, ...Array(10).fill(1), 2.3] },
        { d: .15, k: [1, 1, 1, 1.3, 5.4, 1.3, 1, 1, 1] }
    ];
    const kbW = 2.5, gap = .024, keys = [];
    let z = -0.88;
    rows.forEach(r => {
        const units = r.k.reduce((a, b) => a + b, 0);
        const u = (kbW - gap * (r.k.length - 1)) / units;
        let x = -kbW / 2;
        r.k.forEach(k => { const w = k * u; keys.push([x + w / 2, z + r.d / 2, w, r.d]); x += w + gap; });
        z += r.d + gap;
    });
    const keyGeo = new RoundedBoxGeometry(1, 1, 1, 2, .18);
    const keyMesh = new THREE.InstancedMesh(keyGeo, keyMat, keys.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    keys.forEach(([x, kz, w, d], i) => {
        m4.compose(new THREE.Vector3(x, 0.09 + 0.006, kz), q, new THREE.Vector3(w, 0.018, d));
        keyMesh.setMatrixAt(i, m4);
    });
    keyMesh.castShadow = false; keyMesh.receiveShadow = true;
    laptop.add(keyMesh);

    const pad = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.008, 0.68, 2, .003), new THREE.MeshStandardMaterial({ color: 0x08080a, metalness: .2, roughness: .28 }));
    pad.position.set(0, 0.092, 0.56); laptop.add(pad);

    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 2.4, 20), alu);
    hinge.rotation.z = Math.PI / 2; hinge.position.set(0, 0.1, -0.99); laptop.add(hinge);

    // Tapa con bisagra
    const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.105, -1.0); laptop.add(lidPivot);
    const lid = new THREE.Mesh(roundedSlab(LID.W, LID.H, 0.045, 0.13, 0.02), alu);
    lid.position.set(0, LID_CY, -0.0225); lid.castShadow = true; lidPivot.add(lid);
    const bezel = new THREE.Mesh(roundedPlane(LID.W - .1, LID.H - .1, .1), glass);
    bezel.position.set(0, LID_CY, 0.0012); lidPivot.add(bezel);
    const lapScreenMat = screenMaterial(SCREEN.W / SCREEN.H);
    const lapScreen = new THREE.Mesh(roundedPlane(SCREEN.W, SCREEN.H, .03), lapScreenMat);
    lapScreen.position.set(0, LID_CY, 0.0026); lidPivot.add(lapScreen);
    const cam = new THREE.Mesh(new THREE.CircleGeometry(.014, 16), lens);
    cam.position.set(0, LID.H - .065, 0.003); lidPivot.add(cam);
    // Logo "SB" del portafolio en la parte trasera de la tapa
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false,
        map: canvasTexture(256, 256, (x, w, h) => {
            const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#e7e9f2'); g.addColorStop(1, '#a9aec0');
            x.fillStyle = g; x.font = '700 130px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
            x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SB', w / 2, h / 2 + 6);
        })
    }));
    logo.rotation.y = Math.PI; logo.position.set(0, LID_CY, -0.0465); lidPivot.add(logo);

    /* ---- Celular + base ---- */
    const dock = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.1, 0.5, 3, .04), graphite);
    dock.position.set(DOCK.x, 0.05, DOCK.z); dock.castShadow = true; dock.receiveShadow = true; rig.add(dock);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.012, 0.01), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
    strip.position.set(DOCK.x, 0.05, DOCK.z + 0.252); rig.add(strip);

    const phone = new THREE.Group(); rig.add(phone);
    const body = new THREE.Mesh(roundedSlab(PHONE.W, PHONE.H, PHONE.D, 0.11, 0.022), graphite);
    body.castShadow = true; phone.add(body);
    const front = new THREE.Mesh(roundedPlane(PHONE.W - .03, PHONE.H - .03, .095), glass);
    front.position.z = PHONE.D / 2 + .0006; phone.add(front);
    const phScreenMat = screenMaterial(PHONE.W / PHONE.H);   // la captura se ve en horizontal
    const phScreen = new THREE.Mesh(roundedPlane(PHONE.W - .07, PHONE.H - .07, .075), phScreenMat);
    phScreen.position.z = PHONE.D / 2 + .0012; phone.add(phScreen);
    phScreenMat.uniforms.aspS.value = (PHONE.W - .07) / (PHONE.H - .07);
    phScreenMat.uniforms.uExtra.value = 1.5;   // capturas anchas: se amplían un poco para poder bajar
    const island = new THREE.Mesh(roundedPlane(.17, .046, .023), glass);
    island.position.set(0, PHONE.H / 2 - .085, PHONE.D / 2 + .0018); phone.add(island);
    const bump = new THREE.Mesh(roundedSlab(.3, .3, .03, .075, .01), graphite);
    bump.position.set(-PHONE.W / 2 + .2, PHONE.H / 2 - .2, -PHONE.D / 2 - .008); phone.add(bump);
    [[-.06, .06], [.06, .06], [-.06, -.06]].forEach(([x, y]) => {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(.04, .045, .03, 20), lens);
        l.rotation.x = Math.PI / 2; l.position.set(bump.position.x + x, bump.position.y + y, -PHONE.D / 2 - .03); phone.add(l);
    });
    [[PHONE.W / 2 + .004, .32, .2], [-PHONE.W / 2 - .004, .38, .1], [-PHONE.W / 2 - .004, .22, .1]].forEach(([x, y, h]) => {
        const b = new THREE.Mesh(new RoundedBoxGeometry(.014, h, .03, 2, .006), graphite);
        b.position.set(x, y, 0); phone.add(b);
    });

    /* ---- Suelo, sombras y halo ---- */
    let ground;
    if (small) {
        const blob = canvasTexture(128, 128, (x, w, h) => {
            const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
            g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(.6, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            x.fillStyle = g; x.fillRect(0, 0, w, h);
        });
        ground = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.6), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: .34 }));
        ground.position.set(0.35, 0.001, 0.05);
    } else {
        ground = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ opacity: .32 }));
        ground.receiveShadow = true;
    }
    ground.rotation.x = -Math.PI / 2; scene.add(ground);

    const glowTex = canvasTexture(256, 256, (x, w, h) => {
        const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        g.addColorStop(0, 'rgba(255,255,255,.6)'); g.addColorStop(.45, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 4.2), new THREE.MeshBasicMaterial({ map: glowTex, color: 0x8b5cf6, transparent: true, depthWrite: false, opacity: .55 }));
    glow.rotation.x = -Math.PI / 2; glow.position.set(0.45, 0.002, 0); rig.add(glow);

    const ring = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.575, 160), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: .35, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.scale.set(1.25, .62, 1); ring.position.set(0.45, 0.003, 0); rig.add(ring);

    /* ---- Luces ---- */
    scene.add(new THREE.HemisphereLight(0xe4ecff, 0x1b1630, .55));
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(-2.6, 6, 4.2); key.target.position.set(0.4, 0, 0);
    key.castShadow = !small;
    key.shadow.mapSize.set(small ? 512 : 1024, small ? 512 : 1024);
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    scene.add(key, key.target);
    const rimC = new THREE.PointLight(0x22d3ee, 6, 9, 1.6); rimC.position.set(-3.2, 2.4, -2.6); scene.add(rimC);
    const rimV = new THREE.PointLight(0x8b5cf6, 7, 9, 1.6); rimV.position.set(3.4, 2.2, -1.8); scene.add(rimV);
    // (se quitó la luz de relleno ámbar: teñía de amarillo el marco del celular)

    return { scene, rig, lidPivot, phone, lapScreenMat, phScreenMat, ground, glow, ring, strip, rimC, rimV };
}

/* ------------------------------------------------------------
   6. MOTOR: un solo renderizador WebGL compartido
   ------------------------------------------------------------ */
let E = null;
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();

function createEngine() {
    const small = isSmall();
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    const dpr = Math.min(Math.max(devicePixelRatio || 1, QUALITY.dprMin), small ? QUALITY.dprMaxSmall : QUALITY.dprMax);
    r.setPixelRatio(dpr);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = !small;   // en celular la sombra es un degradado (mucho más liviano)
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setClearColor(0x000000, 0);
    maxAniso = Math.min(16, r.capabilities.getMaxAnisotropy());

    const s = buildRig(small);
    const pmrem = new THREE.PMREMGenerator(r);
    s.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    s.scene.environmentIntensity = .75;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 60);
    try { r.compile(s.scene, camera); } catch (e) { }   // precompila shaders

    const eng = { r, s, camera, dpr, w: 0, h: 0, lost: false };
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); eng.lost = true; });
    r.domElement.addEventListener('webglcontextrestored', () => { eng.lost = false; projects.forEach(p => p.dirty = true); kick(); });
    return eng;
}

function ensureSize(w, h) {
    if (w <= E.w && h <= E.h) return;
    E.w = Math.max(w, E.w); E.h = Math.max(h, E.h);
    E.r.setSize(E.w, E.h, false);
}

function setShot(u, k, d) {
    const lk = k.toLowerCase();
    if (!d) { u['has' + k].value = 0; return; }
    u['t' + k].value = d.tex; u['asp' + k].value = d.aspect; u['ts' + k].value.set(1 / d.tw, 1 / d.th);
    u[lk + 'Top'].value.copy(d.top); u[lk + 'Bot'].value.copy(d.bot);
    u['has' + k].value = 1;
}

function renderProject(p, theme, sc = 1) {
    if (!p.w || !p.h || E.lost) return;
    ensureSize(p.w, p.h);
    const { rig, lidPivot, phone, lapScreenMat, phScreenMat, ground, glow, ring, rimC, rimV, strip } = E.s;
    // Iluminación del proyecto: cada uno tiene su propio color (data-glow en el HTML)
    const gc = p.glow || (p.glow = (p.el.dataset.glow || '#22d3ee,#8b5cf6').split(',').map(c => new THREE.Color(c.trim())));
    glow.material.color.copy(gc[0]); ring.material.color.copy(gc[0]); strip.material.color.copy(gc[0]);
    rimC.color.copy(gc[0]); rimV.color.copy(gc[1] || gc[0]);
    const L = lapScreenMat.uniforms, P = phScreenMat.uniforms;
    // Orden estricto de capturas: 0 → PC inicial, 1 → PC durante el scroll, 2 → celular
    setShot(L, 'A', p.tex[0]); setShot(L, 'B', p.tex[1]); setShot(P, 'A', p.tex[2]);

    if (showSet(E.s.scene, p.el.dataset.title)) E.r.compile(E.s.scene, E.camera);
    glow.visible = ring.visible = false;

    p.ult = performance.now();
    const t = p.p, e = p.enter;

    // Entrada: el equipo aparece y la tapa se abre mientras la sección llega
    rig.position.y = 0;
    rig.rotation.y = 0;
    lidPivot.rotation.x = lerp(LID_CLOSED, LID_OPEN, ease(range(e, 0.15, 0.92)));

    // Pantalla del PC: captura 1 → (barrido) captura 2, que luego se desplaza;
    // se atenúa un poco cuando el foco pasa al celular (profundidad)
    L.uPower.value = smooth(range(e, 0.55, 0.97)) * (1 - 0.4 * smooth(range(t, 0.62, 0.82)));
    L.uMix.value = ease(range(t, 0.16, 0.42));
    L.panA.value = smooth(range(t, 0.02, 0.20)) * 0.25;
    L.panB.value = smooth(range(t, 0.40, 0.64));

    // Celular: se levanta, gira a horizontal y se enciende con la captura 3
    const pm = ease(range(t, 0.50, 0.80));
    phone.position.lerpVectors(PHONE_REST.pos, PHONE_HERO.pos, pm);
    phone.position.y += Math.sin(pm * Math.PI) * 0.18;
    phone.rotation.set(
        lerp(PHONE_REST.rot.x, PHONE_HERO.rot.x, pm) + Math.sin(pm * Math.PI) * .12,
        lerp(PHONE_REST.rot.y, PHONE_HERO.rot.y, pm) - Math.sin(pm * Math.PI) * .25,
        lerp(PHONE_REST.rot.z, PHONE_HERO.rot.z, ease(range(t, 0.56, 0.80)))
    );
    P.uMix.value = 0;
    P.uPower.value = smooth(range(t, 0.62, 0.76));
    P.panA.value = smooth(range(t, 0.64, 0.98));

    // Cámara: fotogramas clave + encuadre que se adapta al tamaño del escenario
    const cam = E.camera;
    cam.aspect = p.w / p.h; cam.updateProjectionMatrix();
    let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1].p) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = smooth(range(t, a.p, b.p));
    const n = KEYS.indexOf(a), antes = KEYS[n - 1] || a, despues = KEYS[n + 2] || b;
    const u = b.p === a.p ? 0 : Math.min(1, Math.max(0, (t - a.p) / (b.p - a.p)));
    const curva = (p0, p1, p2, p3) => p1 + .5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0)));
    const vec = (out, c) => out.fromArray([0, 1, 2].map(i => curva(...[antes, a, b, despues].map(q => q[c].isVector3 ? q[c].getComponent(i) : q[c][i]))));
    const tgt = vec(_v1, 't');
    const dir = vec(_v2, 'd');
    const vivo = reduced ? 0 : performance.now() / 1000;   // respiración suave de la cámara
    if (vivo) { dir.x += Math.sin(vivo * .55) * .035; dir.y += Math.sin(vivo * .8) * .012; }
    dir.x += p.mx * 0.07; dir.y += p.my * 0.045;
    dir.normalize();
    const fw = curva(antes.w, a.w, b.w, despues.w), fh = curva(antes.h, a.h, b.h, despues.h);
    const tan = Math.tan(cam.fov * DEG / 2);
    const dist = Math.max(fh / 2 / tan, fw / 2 / (tan * cam.aspect));
    cam.position.copy(tgt).addScaledVector(dir, dist);
    cam.lookAt(tgt);

    ground.material.opacity = theme === 'light' ? .2 : .34;
    glow.material.opacity = theme === 'light' ? .3 : .55;
    ring.material.opacity = (theme === 'light' ? .25 : .35) * (1 - .6 * range(t, .3, .6));

    // Dibuja en la esquina inferior izquierda del lienzo WebGL (a menor resolución mientras
    // hay movimiento) y copia al canvas del escenario; en reposo se redibuja a resolución completa
    const vw = p.w * sc, vh = p.h * sc;
    // Se limpia TODO el lienzo: así no quedan filas de fotogramas anteriores fuera de la región
    // dibujada (eran las que se colaban como una línea gris al escalar la imagen)
    E.r.setScissorTest(false);
    E.r.clear();
    E.r.setViewport(0, 0, vw, vh);
    E.r.setScissor(0, 0, vw, vh);
    E.r.setScissorTest(true);
    E.r.render(E.s.scene, cam);
    const W = p.canvas.width, H = p.canvas.height, gl = E.r.domElement, ctx = p.ctx;
    const sw = Math.min(gl.width, Math.round(vw * E.dpr)), sh = Math.min(gl.height, Math.round(vh * E.dpr));
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    // Al escalar (sc < 1) se descarta 1 px del borde superior/derecho para que el filtrado
    // nunca mezcle píxeles que están fuera de la región dibujada
    const ins = sc < 1 ? 1 : 0;
    ctx.drawImage(gl, 0, gl.height - sh + ins, sw - ins, sh - ins, 0, 0, W, H);
    // Bordes suavizados (antes era una máscara CSS, mucho más costosa en cada frame)
    ctx.globalCompositeOperation = 'destination-in';
    if (p.fadeX) { ctx.fillStyle = p.fadeX; ctx.fillRect(0, 0, W, H); }
    if (p.fadeY) { ctx.fillStyle = p.fadeY; ctx.fillRect(0, 0, W, H); }
    ctx.globalCompositeOperation = 'source-over';

    if (p.tex[0] && !p.ready) { p.ready = true; p.stage.classList.add('is-ready'); }
}

/* ------------------------------------------------------------
   7. PROYECTOS, SCROLL Y BUCLE DE RENDER
   ------------------------------------------------------------ */
const articles = [...document.querySelectorAll('[data-p3d]')];
const projects = articles.map(el => ({
    el,
    pin: el.querySelector('.p3d-pin'),
    stage: el.querySelector('.p3d-stage'),
    info: el.querySelector('.p3d-info'),
    spacer: el.querySelector('.p3d-spacer'),
    steps: [...el.querySelectorAll('.p3d-step')],
    shots: (el.dataset.shots || '').split('|').map(s => s.trim()).filter(Boolean),
    tex: [null, null, null], requested: false,
    p: 0, tp: 0, enter: 0, te: 0, mx: 0, my: 0, tmx: 0, tmy: 0,
    flow: false, visible: false, dirty: true, ready: false, step: -1, lastBar: -1,
    canvas: null, ctx: null, w: 0, h: 0
}));

function useFallback() {
    projects.forEach(p => {
        p.el.classList.add('p3d--static');
        const img = p.stage.querySelector('.p3d-fallback');
        if (img && img.dataset.src) img.src = img.dataset.src;
    });
}

function hasWebGL() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
    catch (e) { return false; }
}

let running = false, idle = 0, navH = 72, lastW = 0, lastH = 0;
const navbar = document.querySelector('.navbar');

/* Ajusta cada tarjeta para que la descripción SIEMPRE quede fija junto a la escena 3D.
   Si la tarjeta es muy alta (título largo, muchas etiquetas, párrafo extenso) en vez de
   dejarla scrollear se compacta por niveles:
     1) p3d--tight   → se ocultan las etiquetas (la descripción queda completa)
     2) p3d--compact → además letra y espaciado más pequeños (nunca se recorta el texto)
   Solo si en celular ni así cabe se usa el modo "flow" (último recurso). */
function fitInfo(p) {
    const cl = p.el.classList;
    cl.remove('p3d--flow', 'p3d--tight', 'p3d--compact'); p.flow = false;
    const small = isSmall();
    const room = p.pin.clientHeight;
    const limit = small ? room * 0.52 : room - navH - 48;
    for (const level of ['p3d--tight', 'p3d--compact']) {
        if (p.info.offsetHeight <= limit) break;
        cl.add(level);
    }
    if (small && p.info.offsetHeight > limit) { cl.add('p3d--flow'); p.flow = true; }
    p.dirty = true;
}

function layout(force) {
    // En celular se ignoran los cambios de alto (barra del navegador); en escritorio sí cuentan
    const sameSize = innerWidth === lastW && (isSmall() || Math.abs(innerHeight - lastH) < 40);
    if (!force && sameSize) return;
    lastW = innerWidth; lastH = innerHeight;
    navH = navbar ? Math.round(navbar.getBoundingClientRect().height) || 72 : 72;
    document.documentElement.style.setProperty('--p3d-nav', navH + 'px');
    projects.forEach(fitInfo);
    cacheGeom();
}

function sizeCanvas(p) {
    const w = p.stage.clientWidth, h = p.stage.clientHeight;
    if (w === p.w && h === p.h) return;
    p.w = w; p.h = h;
    p.canvas.width = Math.max(1, Math.round(w * E.dpr));
    p.canvas.height = Math.max(1, Math.round(h * E.dpr));
    const W = p.canvas.width, H = p.canvas.height, small = isSmall();
    if (small) p.fadeX = null;
    else {
        const par = p.el.matches(':nth-of-type(even)');
        p.fadeX = p.ctx.createLinearGradient(par ? W : 0, 0, par ? 0 : W, 0);
        p.fadeX.addColorStop(0, 'rgba(0,0,0,0)'); p.fadeX.addColorStop(.09, '#000');
    }
    p.fadeY = p.ctx.createLinearGradient(0, H, 0, 0);
    p.fadeY.addColorStop(0, 'rgba(0,0,0,0)'); p.fadeY.addColorStop(small ? .04 : .06, '#000');
    p.dirty = true;
}

const uploads = [];

function requestShots(p) {
    if (p.requested) return;
    p.requested = true;
    const gen = p.gen = (p.gen || 0) + 1;
    p.shots.forEach((url, i) => loadShot(url).then(d => {
        if (gen !== p.gen || !p.requested) return;   // se liberó mientras cargaba
        p.tex[i] = d;
        uploads.push(d.tex);   // se sube a la GPU de a una por frame (evita tirones al acercarse)
        p.dirty = true; kick();
    }).catch(() => { }));
}

// Libera texturas y lienzo de los proyectos lejanos (ahorra memoria en celulares)
function releaseShots(p) {
    if (!p.requested) return;
    p.requested = false; p.gen = (p.gen || 0) + 1;
    p.tex = [null, null, null];
    p.shots.forEach(url => {
        const pr = texCache.get(url);
        texCache.delete(url);
        if (pr) pr.then(d => { d.tex.dispose(); d.tex.image = null; }).catch(() => { });
    });
    if (p.canvas) { p.canvas.width = p.canvas.height = 1; p.w = p.h = 0; }
    p.dirty = true;
}

/* Geometría de cada proyecto, medida solo al cambiar el layout (no en cada frame).
   A = tope del artículo en la página · spTop/spH = zona de recorrido · H = alto del bloque fijado */
function cacheGeom() {
    const y = scrollY;
    projects.forEach(p => {
        const er = p.el.getBoundingClientRect();
        p.G = {
            A: er.top + y, Ah: p.el.offsetHeight,
            spTop: er.top + y + p.spacer.offsetTop, spH: p.spacer.offsetHeight,
            H: p.flow ? p.stage.offsetHeight : p.pin.offsetHeight,
            top: p.flow ? navH : 0
        };
    });
}

function measure() {
    const vh = innerHeight, y = scrollY;
    projects.forEach(p => {
        const g = p.G;
        if (!g) return;
        p.tp = clamp((g.top + g.H - (g.spTop - y)) / Math.max(1, g.spH));
        // posición real del bloque fijado (sticky): natural → fijo arriba → empujado por el final del artículo
        const pos = Math.min(Math.max(g.spTop - g.H - y, g.top), g.spTop + g.spH - g.H - y);
        p.te = clamp(1 - (pos - g.top) / (vh * 0.85));
        const aTop = g.A - y, aBot = aTop + g.Ah;
        const dist = aBot < 0 ? -aBot : aTop > vh ? aTop - vh : 0;
        if (dist < vh * 2.5) requestShots(p);
        else if (dist > vh * 4) releaseShots(p);
        const vis = pos + g.H > -40 && pos < vh + 40;
        if (vis && !p.visible) p.dirty = true;
        p.visible = vis;
    });
}

function frame(now) {
    measure();
    const ms = now - (frame.last || now);
    const dtf = Math.min(3, Math.max(.5, ms / 16.67)); frame.last = now;
    const theme = document.body.classList.contains('light-mode') ? 'light' : 'dark';
    const k = reduced ? 1 : 1 - Math.pow(0.86, dtf);   // mismo suavizado a 60, 120 o 144 Hz
    let active = false;
    if (uploads.length) {
        try { E.r.initTexture(uploads.shift()); } catch (e) { }
        active = true;
    }
    projects.forEach(p => {
        const dp = p.tp - p.p, de = p.te - p.enter, dx = p.tmx - p.mx, dy = p.tmy - p.my;
        const moving = Math.abs(p.vel || 0) > 1e-4 || Math.abs(dp) > 1e-4 || Math.abs(de) > 1e-4 || Math.abs(dx) > 1e-3 || Math.abs(dy) > 1e-3;
        if (moving) {
            if (reduced) p.p = p.tp;
            else {
                const dt = Math.min(50, ms || 16) / 1000, w = 9, d = p.p - p.tp, m = ((p.vel || 0) + w * d) * dt, ex = Math.exp(-w * dt);
                p.vel = ((p.vel || 0) - w * m) * ex; p.p = p.tp + (d + m) * ex;
            }
            p.enter = Math.abs(de) > 1e-4 ? p.enter + de * k : p.te;
            p.mx += dx * k; p.my += dy * k;
            active = true;
        }
        if (p.visible) {
            sizeCanvas(p);
            const sc = 1;   // siempre resolución completa, también mientras se hace scroll
            if (!reduced) active = true;
            if ((!reduced && performance.now() - (p.ult || 0) > 32) || moving || p.dirty || p.theme !== theme || p.sc !== sc) {
                p.dirty = false; p.theme = theme; p.sc = sc;
                renderProject(p, theme, sc);
            }
        }
        // UI: indicador de pasos + barra
        const step = p.p < 0.3 ? 0 : p.p < 0.62 ? 1 : 2;
        if (step !== p.step) { p.step = step; p.steps.forEach((s, i) => s.classList.toggle('is-active', i === step)); }
        const bar = Math.round(p.p * 1000) / 1000;
        if (bar !== p.lastBar) { p.lastBar = bar; p.el.style.setProperty('--p3d-p', bar); p.el.classList.toggle('is-moving', bar > 0.02); }
    });
    idle = active ? 0 : idle + 1;
    if (idle > 20) { running = false; frame.last = 0; return; }
    requestAnimationFrame(frame);
}

function kick() { idle = 0; if (!running) { running = true; requestAnimationFrame(frame); } }

function init() {
    if (!projects.length) return;
    if (!hasWebGL()) { useFallback(); return; }
    try { E = createEngine(); }
    catch (e) { console.warn('[proyectos3d] WebGL no disponible:', e); useFallback(); return; }

    projects.forEach(p => {
        p.canvas = document.createElement('canvas');
        p.canvas.className = 'p3d-canvas';
        p.canvas.setAttribute('aria-hidden', 'true');
        p.stage.insertBefore(p.canvas, p.stage.firstChild);
        p.ctx = p.canvas.getContext('2d'); p.ctx.imageSmoothingEnabled = true; p.ctx.imageSmoothingQuality = 'high';
    });
    const ro = new ResizeObserver(() => { projects.forEach(p => { p.dirty = true; }); kick(); });
    projects.forEach(p => ro.observe(p.stage));

    // Si cambia el alto de la tarjeta de información (p. ej. al traducir a inglés, con textos más largos)
    // se vuelve a ajustar: antes la tarjeta crecía y le quitaba espacio a la escena 3D, que quedaba diminuta
    let infoT;
    const roInfo = new ResizeObserver(() => { clearTimeout(infoT); infoT = setTimeout(() => { layout(true); kick(); }, 60); });
    projects.forEach(p => roInfo.observe(p.info));

    layout(true);
    const repintar = () => { projects.forEach(p => p.dirty = true); kick(); };
    addEventListener('escena-lista', repintar);
    fontsReady().then(repintar);
    const idleRun = window.requestIdleCallback || (f => setTimeout(f, 200));
    const cola = projects.map(p => p.el.dataset.title);
    const armar = () => { const n = cola.shift(); if (!n) return; prebuild(E.s.scene, n); idleRun(armar); };
    idleRun(armar);

    // Mientras la sección de proyectos está en pantalla se congela el fondo animado
    // (partículas, aurora, cuadrícula) para dejar toda la GPU al 3D
    const section = document.getElementById('proyectos');
    if (section && 'IntersectionObserver' in window) {
        new IntersectionObserver(es => es.forEach(e => document.body.classList.toggle('p3d-active', e.isIntersecting)))
            .observe(section);
    }
    // Si cambia el alto de la página (imágenes, fuentes, idioma) se recalcula la geometría
    let roT;
    new ResizeObserver(() => { clearTimeout(roT); roT = setTimeout(() => { layout(true); kick(); }, 120); }).observe(document.body);

    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', () => { layout(false); kick(); }, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layout(true); kick(); });
    addEventListener('load', () => { layout(true); kick(); });

    // Leve paralaje con el mouse (solo escritorio); no altera el progreso del scroll
    if (finePointer && !reduced) {
        projects.forEach(p => {
            p.el.addEventListener('pointermove', e => {
                const r = p.stage.getBoundingClientRect();
                p.tmx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1);
                p.tmy = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1) * -1;
                kick();
            });
            p.el.addEventListener('pointerleave', () => { p.tmx = p.tmy = 0; kick(); });
        });
    }
    // Cambio de tema claro/oscuro
    new MutationObserver(kick).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    kick();
}

init();
