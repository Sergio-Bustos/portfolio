// Año del pie de página: lo toma del reloj del navegador, no hay que editarlo cada año
try { var _anio = document.getElementById('anio'); if (_anio) _anio.textContent = new Date().getFullYear(); } catch (e) {}

// ============================================================
// SCRIPT PRINCIPAL — PORTAFOLIO PERSONAL
// Animaciones e interacciones. Todo es progresivo: si algo falla,
// el contenido sigue visible gracias al CSS.
// ============================================================

(function () {
    'use strict';

    const root = document.documentElement;
    const body = document.body;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const lerp = (a, b, t) => a + (b - a) * t;
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => [...c.querySelectorAll(s)];

    // Música de fondo en las demás páginas (en la principal ya se carga desde el HTML)
    if (!document.querySelector('script[src$="musica.js"]')) {
        const m = document.createElement('script'); m.src = 'musica.js'; document.head.appendChild(m);
    }

    // Idioma ES / EN (botón en la barra + traducción de la página)
    { const l = document.createElement('script'); l.src = 'idiomas.js'; document.head.appendChild(l); }


    // ── 1. Capas de fondo (aurora + cuadrícula, estáticas) ─────

    const fx = document.createElement('div');
    fx.className = 'bg-fx';
    fx.setAttribute('aria-hidden', 'true');
    fx.innerHTML = '<div class="aurora"><i></i><i></i><i></i></div><div class="bg-grid"></div>' +
                   '';
    body.prepend(fx);

    const progressBar = document.createElement('div');
    progressBar.className = 'scroll-progress';
    body.prepend(progressBar);

    const aurora = $('.aurora', fx);
    

    // ── 2. (Eliminado) red de figuras/partículas animadas ───────────────
    const net = { readColors() {} };


    // ── 3. Tema oscuro/claro con transición circular ────────────────────

    const themeToggle = $('#themeToggle');
    const themeIcon = $('#themeIcon');

    function paintThemeIcon() {
        if (!themeIcon) return;
        const light = body.classList.contains('light-mode');
        themeIcon.classList.toggle('bi-moon-fill', light);
        themeIcon.classList.toggle('bi-sun-fill', !light);
    }

    function setTheme(light) {
        body.classList.toggle('light-mode', light);
        try { localStorage.setItem('theme', light ? 'light' : 'dark'); } catch (e) { /* sin storage */ }
        paintThemeIcon();
        net.readColors();
    }

    try { if (localStorage.getItem('theme') === 'light') body.classList.add('light-mode'); } catch (e) { /* sin storage */ }
    paintThemeIcon();
    net.readColors();

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const next = !body.classList.contains('light-mode');
            themeToggle.classList.remove('spin'); void themeToggle.offsetWidth; themeToggle.classList.add('spin');
            if (!document.startViewTransition || reduced) { setTheme(next); return; }
            const r = themeToggle.getBoundingClientRect();
            const x = r.left + r.width / 2, y = r.top + r.height / 2;
            const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
            root.classList.add('switching');
            const vt = document.startViewTransition(() => setTheme(next));
            vt.ready.then(() => {
                root.animate(
                    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] },
                    { duration: 900, easing: 'cubic-bezier(.77,0,.18,1)', pseudoElement: '::view-transition-new(root)' }
                );
            }).catch(() => {});
            vt.finished.finally(() => root.classList.remove('switching'));
        });
    }


    // ── 4. Preloader ────────────────────────────────────────────────────

    // ── Sonido de click ─────────────────────────────────────────────────
    // · Es el click original (click.mp4) recortado: sin los ~300 ms de silencio del inicio ni el "roce" del final.
    //   Va incrustado (26 ms) y se reproduce con Web Audio, así que suena al instante.
    // · Mouse: suena al PRESIONAR. Táctil: al levantar el dedo (si el dedo se arrastra para hacer scroll no suena).
    //   Teclado (Enter / Espacio): suena con el click.
    // · Solo suena en botones, enlaces y controles reales; NO en imágenes, títulos ni texto.
    // · El estado (con / sin sonido) se guarda en localStorage: lo comparten todas las páginas y pestañas.
    const CLICK_KEY = 'pb-click';
    const CLICK_B64 = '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';
    const PBC = window.PBClick = window.PBClick || {};
    if (typeof PBC.on !== 'boolean') { let v = null; try { v = localStorage.getItem(CLICK_KEY); } catch (e) { /* nada */ } PBC.on = v !== '0'; }
    // Si en otra pestaña se enciende o apaga el sonido del mouse, esta se entera al momento
    window.addEventListener('storage', (e) => {
        if (e.key !== CLICK_KEY) return;
        PBC.on = e.newValue !== '0';
        if (PBC.paint) PBC.paint();
    });

    const clickSamples = (() => {
        const bin = atob(CLICK_B64), n = bin.length >> 1, f = new Float32Array(n);
        for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v & 0x8000) v -= 0x10000; f[i] = v / 32768; }
        return f;
    })();
    const AC = window.AudioContext || window.webkitAudioContext;
    let actx = null, abuf = null, again = null, lastPlay = 0, htmlPool = null, htmlIdx = 0;

    function ensureCtx() {
        if (actx || !AC) return actx;
        try {
            actx = new AC({ latencyHint: 'interactive' });
            abuf = actx.createBuffer(1, clickSamples.length, 44100);
            abuf.getChannelData(0).set(clickSamples);
            again = actx.createGain(); again.gain.value = .9; again.connect(actx.destination);
        } catch (e) { actx = null; }
        return actx;
    }
    // Respaldo si el navegador no tiene Web Audio: el mismo click como WAV en memoria
    function htmlClick() {
        try {
            if (!htmlPool) {
                const n = clickSamples.length, buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
                const str = (o, t) => { for (let i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); };
                str(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true);
                dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 44100, true); dv.setUint32(28, 88200, true);
                dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 2, true);
                for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, clickSamples[i])) * 32767, true);
                const url = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
                htmlPool = [0, 1, 2].map(() => { const a = new Audio(url); a.preload = 'auto'; a.volume = .8; return a; });
            }
            const a = htmlPool[htmlIdx++ % htmlPool.length];
            a.currentTime = 0; const r = a.play(); if (r && r.catch) r.catch(() => {});
        } catch (e) { /* sin audio */ }
    }
    const playClick = () => {
        if (!PBC.on) return;
        lastPlay = performance.now();
        const c = ensureCtx();
        if (!c) { htmlClick(); return; }
        const go = () => { try { const src = c.createBufferSource(); src.buffer = abuf; src.connect(again); src.start(0); } catch (e) { /* nada */ } };
        if (c.state === 'running') { go(); return; }
        // Si el navegador aún no desbloqueó el audio, se reintenta; pero un click viejo NUNCA suena tarde
        const t0 = performance.now();
        c.resume().then(() => { if (performance.now() - t0 < 250) go(); }).catch(() => {});
    };
    PBC.play = playClick;

    // Desbloquea el audio con el primer gesto (para que los siguientes clicks no tengan ningún retraso)
    const UNLOCK_EV = ['pointerdown', 'pointerup', 'touchend', 'mousedown', 'keydown', 'click'];
    const unlock = () => {
        const c = ensureCtx();
        if (!c) return;
        if (c.state === 'running') UNLOCK_EV.forEach((x) => window.removeEventListener(x, unlock, true));
        else c.resume().catch(() => {});
    };
    UNLOCK_EV.forEach((ev) => window.addEventListener(ev, unlock, true));
    // Al volver a la pestaña (p. ej. después de un enlace externo) el audio queda listo otra vez
    document.addEventListener('visibilitychange', () => { if (!document.hidden && actx && actx.state !== 'running') actx.resume().catch(() => {}); });

    const CLICABLE = 'a[href], button, input, select, textarea, label, summary, [role="button"], [data-bs-toggle], .btn';
    // Devuelve el control real que se presionó (o null si fue una imagen, un título o texto suelto)
    const clickTarget = (e) => {
        const t = e.target;
        if (!t || !t.closest) return null;
        const el = t.closest(CLICABLE);
        if (!el || el.closest('#clickToggle')) return null;   // el botón del mouse decide por sí mismo (musica.js)
        if (el.matches(':disabled, .disabled, [aria-disabled="true"]')) return null;
        return el;
    };
    let tap = null;
    document.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') {
            if (e.button === 0 && clickTarget(e)) playClick();        // mouse: suena al presionar
        } else if (e.isPrimary && clickTarget(e)) {
            tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
        }
    }, true);
    document.addEventListener('pointerup', (e) => {
        if (!tap || tap.id !== e.pointerId) return;
        const t = tap; tap = null;
        // Solo un toque corto y sin arrastre (si fue scroll, el navegador cancela el puntero y no llega aquí)
        if (e.pointerType !== 'mouse' && performance.now() - t.t < 700 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 12 && clickTarget(e)) playClick();
    }, true);
    document.addEventListener('pointercancel', () => { tap = null; }, true);
    // Red de seguridad: teclado (Enter/Espacio) y navegadores sin eventos de puntero
    document.addEventListener('click', (e) => {
        if (performance.now() - lastPlay < 400) return;               // ya sonó con el puntero
        if (clickTarget(e)) playClick();
    }, true);

    const pre = $('.preloader');
    if (pre) {
        const begin = () => {
            const t0 = performance.now();
            const finish = () => {
                setTimeout(() => {
                    pre.classList.add('done');
                    setTimeout(() => pre.remove(), 1400);
                }, Math.max(0, 1250 - (performance.now() - t0)));
            };
            if (document.readyState === 'complete') finish(); else window.addEventListener('load', finish);
        };
        if (window.PBGate && window.PBGate.open) document.addEventListener('pb-gate-done', begin, { once: true });
        else begin();
    }


    // ── 5. Texto del hero: letras, roles, scramble ──────────────────────

    const heroTitle = $('.hero-title');
    if (heroTitle) {
        heroTitle.setAttribute('aria-label', heroTitle.textContent.replace(/\s+/g, ' ').trim());
        const hl = heroTitle.querySelector(':scope > span');
        if (hl) hl.classList.add('hl');
        let ci = 0;
        (function split(node) {
            [...node.childNodes].forEach(n => {
                if (n.nodeType === 3) {
                    const word = document.createElement('span');
                    word.className = 'word'; word.setAttribute('aria-hidden', 'true');
                    [...n.textContent].forEach(c => {
                        const s = document.createElement('span');
                        s.className = 'char'; s.style.setProperty('--ci', ci++); s.textContent = c;
                        word.appendChild(s);
                    });
                    n.replaceWith(word);
                } else if (n.nodeType === 1 && n.tagName !== 'BR') split(n);
            });
        })(heroTitle);
    }

    // Máquina de escribir con los roles
    const roleEl = $('.role-text');
    if (roleEl && !reduced) {
        const getRoles = () => (window.PBI18n && window.PBI18n.roles[window.PBI18n.lang]) || [
            'Técnico en Programación de Software',
            'En la meta final del SENA',
            'Pronto Ingeniero Eléctrico',
            'Desarrollador Python & Flask'
        ];
        let ri = 0, ci = getRoles()[0].length, deleting = false;
        const tick = () => {
            const roles = getRoles(), word = roles[ri % roles.length];
            ci = Math.min(ci, word.length);
            roleEl.textContent = word.slice(0, ci);
            let delay = deleting ? 28 : 62;
            if (!deleting && ci === word.length) { deleting = true; delay = 1900; }
            else if (deleting && ci === 0) { deleting = false; ri = (ri + 1) % roles.length; delay = 350; }
            else ci += deleting ? -1 : 1;
            setTimeout(tick, delay);
        };
        setTimeout(tick, pre ? 4200 : 3000);
    }

    // Efecto "decodificar" en las etiquetas
    function scramble(el) {
        if (reduced || el.dataset.scrambled) return;
        el.dataset.scrambled = '1';
        const final = el.textContent, chars = '01<>/\\_{}[]#$%&*';
        let f = 0; const total = 22;
        const id = setInterval(() => {
            el.textContent = [...final].map((c, i) =>
                c === ' ' ? ' ' : (i < (f / total) * final.length ? c : chars[(Math.random() * chars.length) | 0])).join('');
            if (++f > total) { clearInterval(id); el.textContent = final; }
        }, 34);
    }
    const heroLabel = $('.hero-label');
    if (heroLabel) setTimeout(() => scramble(heroLabel), pre ? 1900 : 700);


    // ── 6. Scroll reveal con variantes ──────────────────────────────────

    const variants = ['rv-up', 'rv-zoom', 'rv-flip'];
    $$('.reveal').forEach(el => {
        const sibs = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
        const i = Math.max(0, sibs.indexOf(el));
        let v;
        if (el.classList.contains('exp-item')) v = 'rv-flip';
        else if (el.classList.contains('text-center') || el.classList.contains('contact-inner')) v = 'rv-up';
        else if (el.closest('.contact-section')) v = 'rv-zoom';
        else if (sibs.length === 2) v = i === 0 ? 'rv-left' : 'rv-right';
        else v = variants[i % variants.length];
        el.classList.add(v);
        el.style.setProperty('--rd', ((i % 3) * 0.13).toFixed(2) + 's');
    });

    function countUp(el) {
        const target = parseFloat(el.dataset.count), suf = el.dataset.suffix || '';
        if (isNaN(target) || reduced) return;
        const t0 = performance.now(), dur = 1800;
        (function step(t) {
            const p = clamp((t - t0) / dur, 0, 1), e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
            el.textContent = Math.round(target * e) + suf;
            if (p < 1) requestAnimationFrame(step);
        })(t0);
    }

    const revealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const el = entry.target;
            el.classList.add('visible');
            $$('.section-label', el).forEach(scramble);
            $$('[data-count]', el).forEach(countUp);
            revealObserver.unobserve(el);
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    $$('.reveal').forEach(el => revealObserver.observe(el));

    // Etiquetas fuera de .reveal (páginas de certificados)
    const labelObserver = new IntersectionObserver(entries => {
        entries.forEach(e => { if (e.isIntersecting) { scramble(e.target); labelObserver.unobserve(e.target); } });
    }, { threshold: 0.6 });
    $$('.section-label').forEach(l => { if (!l.closest('.reveal')) labelObserver.observe(l); });


    // Pausa las animaciones infinitas de las secciones que no se ven (ahorra batería y evita trabas)
    if ('IntersectionObserver' in window) {
        const offIO = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('offscreen', !e.isIntersecting)), { rootMargin: '120px 0px' });
        $$('.hero-section, .contact-section').forEach(el => offIO.observe(el));
    }


    // ── 7. Scroll: progreso, navbar, nav activo, timeline, parallax ─────

    const navbar = $('.navbar');
    const sections = $$('section[id]');
    const navLinks = $$('.nav-link');
    const timeline = $('.exp-timeline');
    const heroContent = $('.hero-content');
    let ticking = false;

    let lastY = -1, lastW = 0, geo = null;
    function cacheGeo() {
        const y = window.scrollY;
        geo = {
            max: root.scrollHeight - innerHeight,
            tops: sections.map(s => s.getBoundingClientRect().top + y),
            tl: timeline ? (r => ({ top: r.top + y, h: r.height }))(timeline.getBoundingClientRect()) : null
        };
    }
    function update() {
        ticking = false;
        const y = window.scrollY;
        if (y === lastY && innerWidth === lastW) return;
        if (innerWidth !== lastW) geo = null;
        lastY = y; lastW = innerWidth;
        // 1) lecturas (la geometría se mide solo cuando cambia el layout, no en cada scroll)
        if (!geo) cacheGeo();
        const max = geo.max;
        const tr = geo.tl ? { top: geo.tl.top - y, height: geo.tl.h } : null;
        let currentId = null;
        sections.forEach((s, i) => { if (geo.tops[i] - y <= innerHeight * 0.4) currentId = s.id; });
        // 2) escrituras
        progressBar.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);
        if (navbar) navbar.classList.toggle('scrolled', y > 30);
        // (sin parallax del hero al bajar: el contenido ya no se desplaza por debajo de la cinta de tecnologías)
        if (tr) timeline.style.setProperty('--tp', clamp((innerHeight * .62 - tr.top) / tr.height, 0, 1).toFixed(4));
        navLinks.forEach(l => l.classList.toggle('active', !!currentId && l.getAttribute('href') === '#' + currentId));
    }
    let scrollT;
    const onScroll = () => {
        // Mientras se hace scroll se congelan los fondos animados (vuelven al detenerse)
        body.classList.add('is-scrolling');
        clearTimeout(scrollT); scrollT = setTimeout(() => body.classList.remove('is-scrolling'), 160);
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    const refreshGeo = () => { geo = null; lastY = -1; onScroll(); };
    if ('ResizeObserver' in window) new ResizeObserver(refreshGeo).observe(document.body);
    window.addEventListener('load', refreshGeo);
    update();

    // Cierra el menú móvil al elegir una sección
    navLinks.forEach(l => l.addEventListener('click', () => {
        const c = $('#navbarNav');
        if (c && c.classList.contains('show') && window.bootstrap) bootstrap.Collapse.getOrCreateInstance(c).hide();
    }));


    // ── 8. Tilt 3D + foco de luz en cards ───────────────────────────────

    function bindCard(el) {
        const tilt = el.matches('.card-hover, .stat-card, .cert-image-wrapper') && finePointer && !reduced;
        el.addEventListener('pointermove', e => {
            if (e.pointerType === 'touch') return;
            const r = el.getBoundingClientRect();
            const x = e.clientX - r.left, y = e.clientY - r.top;
            el.style.setProperty('--mx', x + 'px');
            el.style.setProperty('--my', y + 'px');
            if (tilt) {
                const max = r.width > 560 ? 3.2 : 7;
                el.classList.add('tilting');
                el.style.setProperty('--rx', ((0.5 - y / r.height) * max * 2).toFixed(2) + 'deg');
                el.style.setProperty('--ry', ((x / r.width - 0.5) * max * 2).toFixed(2) + 'deg');
            }
        });
        el.addEventListener('pointerleave', () => {
            el.classList.remove('tilting');
            el.style.setProperty('--rx', '0deg');
            el.style.setProperty('--ry', '0deg');
        });
    }
    $$('.card, .stat-card, .cert-image-wrapper').forEach(bindCard);


    // ── 9. Botones: magnético + ripple ──────────────────────────────────

    if (finePointer && !reduced) {
        $$('.contact-btn, .btn-cv, .hero-section .btn-primary').forEach(b => {
            b.addEventListener('pointermove', e => {
                const r = b.getBoundingClientRect();
                b.style.setProperty('--bx', ((e.clientX - r.left - r.width / 2) * .28).toFixed(1) + 'px');
                b.style.setProperty('--by', ((e.clientY - r.top - r.height / 2) * .38).toFixed(1) + 'px');
            });
            b.addEventListener('pointerleave', () => { b.style.setProperty('--bx', '0px'); b.style.setProperty('--by', '0px'); });
        });
    }

    // ── 10. Parallax del hero (sin cursor personalizado, sin chispas, sin óvalo) ───

    const heroVisual = $('.hero-visual');
    if (finePointer && !reduced && heroVisual) {
        window.addEventListener('pointermove', e => {
            heroVisual.style.setProperty('--mx', ((e.clientX / innerWidth - .5) * 2).toFixed(3));
            heroVisual.style.setProperty('--my', ((e.clientY / innerHeight - .5) * 2).toFixed(3));
        }, { passive: true });
    }
})();
