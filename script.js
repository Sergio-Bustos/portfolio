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
    // · Es el click original (click.mp4) COMPLETO (77 ms: el golpe y su rebote), solo sin los ~300 ms de silencio
    //   que traía al inicio. Va incrustado y se reproduce con Web Audio, así que suena al instante.
    // · Mouse: suena al PRESIONAR. Táctil: al levantar el dedo (si el dedo se arrastra para hacer scroll no suena).
    //   Teclado (Enter / Espacio): suena con el click.
    // · Solo suena en botones, enlaces y controles reales; NO en imágenes, títulos ni texto.
    // · El estado (con / sin sonido) se guarda en localStorage: lo comparten todas las páginas y pestañas.
    const CLICK_KEY = 'pb-click';
    const CLICK_B64 = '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qP/H//n/9v/j/+3//P8AAP//AgAfAEoASAAZAPj/6//h/+n/EwBIAF0ANwDz/9T/7/8TAC8APgAqAAAA6P/e/9//+P8PABcAIAATANn/wP8AADQAEwDs/+j/4//n/wAACwD6/9v/tv+k/8r///8IAP7/8v/e/+f/FgARALP/cv+h//H/CQABAAkAHwAbAPb/2//3/ycAKgANAA0AGQAVACIAPgAvAA0AFQAnABUABwAaACoAIQAIAPX/+/8LABAAEAAHAOL/yP/c//D/+P8OABsA///a/8v/x//F/8L/zP/5/ysALAADAOj/3//q/woAGwAAAO3/BQAlACIAEgASABUADAAMABYADgD7//v/EAAuADkAIwAFAPT/5f/g//P/AQD7//L/+P8CAAoABgD1/+n/8f/w/9b/wf/L/+r/BAAFAOn/0f/i/wAAAQDu/+n/+P8GAAYA//8AAAQA9f/o//v/FAAdABsAFwASAA8ADAAGAAEACAAaACQAFwAGAAkAEwATAAkA/P/x//H/7//o/+X/7P/3/wAABAAKAA8ACAD1/+r/7//2//r/+//+/wAAAAD+/wAACAAHAAAA/P/9//3//v////7/AAAHAAoAAwD+/////v/3//P/+/8EAAQAAAD///r/9f/6/wAABAADAAAA/v/+/wMABAD9//f/+f/7//3/AAAAAP3/+v/7/wAABgAGAAIAAAD+//b/9f8AAAoACQAFAAUAAQD7//n/+v/9/wEABwAHAAIA/v/9/wAAAQABAAEABAAEAAIAAQAAAP///f/5//b/9//6//v/+f/5//v///8CAAAA/P/6////AAAAAAAAAAD//wAABQAGAAIA///8//3/AAAAAPz/+f/8/wEABQABAP//AAD///j/+f8EAAwACwAJAAgAAAD1//P/+f8AAAYABgACAP///v8AAAIAAAD8//r//f8BAAUAAQAAAAIAAAD2//D/9P/6////AwADAP3/9f/1//r/AAADAAAA+P/3/wAADAAPAAwACQAHAAMA/P/z//H/+P8AAAYACgAMABAAEAAIAPn/8f/3/wAAAAD+//3/AAADAAMAAwAEAAUAAAD6//b/+P/9/////f/6//v//v8AAP7//f/9//3///8BAAMAAgAAAP7/+//5//n/+/8BAAkACQACAP7//P/+/wAAAAD8//r//P/+/wAAAwAGAAYABAAEAAYABgACAP7//f///wEABAAEAAQAAwD+//b/9P/7/wAAAAD+//z/+v/6//7/AAABAAAA/P/7////AwAEAAYACQAGAAAA/v8AAAIAAQAAAAEAAgACAAQACAAJAAcAAQD7//f/9v/5//3/AAABAAEAAQABAP///f/6//n/+//8//z//f///wEAAgABAAAA/f/9//v/+f/8/wIABgAEAAAAAAD///7///8AAAAAAAABAAIAAgACAAQABAABAP7//f/+//3//P/+/wEABgAIAAYAAAD9//3//f/9//7/AQAEAAMAAAD//wAAAQABAAAA/f/+/wAAAQD///7/AAABAAEAAAD/////AAAAAAAAAAACAAMAAQAAAP////////7//v///wAAAQABAAEAAQABAAIAAgAAAP7//f/+////AAACAAEAAQAAAAAAAAABAAEAAAD+//7///8AAAAAAAAAAAAA///+//7/AAABAAEAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';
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
                }, Math.max(0, 2000 - (performance.now() - t0)));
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
