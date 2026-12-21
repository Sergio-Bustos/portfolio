/* ============================================================
   MÚSICA DE FONDO (song.m4a / song.mp4)
   - Por defecto la página entra SIN música (no se pregunta nada).
   - Botón con ícono de nota musical en la barra para activarla/silenciarla.
   - El estado (música y sonido del mouse) se guarda en localStorage: lo respetan
     todas las páginas y pestañas, y se sincroniza al instante entre pestañas abiertas.
   - Si la apagas, al volver a encenderla (aunque sea en otra página) sigue donde se había quedado.
   - Solo se oye la pestaña que se está viendo; las demás siguen en silencio y al cambiar de pestaña
     la música ya va en el punto exacto (sin esperas).
   ============================================================ */
(function () {
    'use strict';
    var scriptUrl = document.currentScript.src;
    var VOL = 0.6, KEY = 'pb-music', PKEY = 'pb-music-pref', CKEY = 'pb-click', ALIVE_MS = 60000, fadeT, tapWait = false;

    // ── Botón de la barra (si la página no lo trae, se crea) ───────────
    if (!document.querySelector('link[href$="musica.css"]')) {
        var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/musica.css', scriptUrl); document.head.appendChild(l);
    }
    var btn = document.getElementById('musicToggle');
    if (!btn) {
        var theme = document.getElementById('themeToggle');
        if (!theme || !theme.parentNode) return;
        btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'music-toggle'; btn.id = 'musicToggle';
        btn.setAttribute('aria-label', 'Activar o silenciar música'); btn.setAttribute('aria-pressed', 'false');
        btn.title = 'Música'; btn.innerHTML = '<svg class="mi" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle><path class="ms-slash" d="M3.5 3.5l17 17"></path></svg>';
        theme.parentNode.insertBefore(btn, theme.nextSibling);
    }

    // ── Botón del sonido del mouse (click.mp4) ──────────────────────────
    var PBC = window.PBClick = window.PBClick || {};
    if (typeof PBC.on !== 'boolean') { var cv = null; try { cv = localStorage.getItem(CKEY); } catch (e) {} PBC.on = cv !== '0'; }
    var cbtn = document.getElementById('clickToggle');
    if (!cbtn) {
        cbtn = document.getElementById('clickToggle');
        if (!cbtn && btn && btn.parentNode) {
            cbtn = document.createElement('button');
            cbtn.type = 'button'; cbtn.className = 'music-toggle click-toggle'; cbtn.id = 'clickToggle';
            cbtn.setAttribute('aria-label', 'Activar o silenciar sonido del mouse'); cbtn.setAttribute('aria-pressed', 'true');
            cbtn.innerHTML = '<svg class="cs-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="6"></rect><path d="M12 7v4"></path><path class="cs-slash" d="M3.5 3.5l17 17"></path></svg>';
            btn.parentNode.insertBefore(cbtn, btn.nextSibling);
        }
    }
    function paintClick() { if (cbtn) { cbtn.classList.toggle('on', PBC.on); cbtn.setAttribute('aria-pressed', String(PBC.on)); } }
    PBC.paint = paintClick;   // script.js lo usa cuando otra pestaña cambia el sonido del mouse
    paintClick();
    if (cbtn) {
        cbtn.addEventListener('click', function () {
            PBC.on = !PBC.on; paintClick();
            try { localStorage.setItem(CKEY, PBC.on ? '1' : '0'); } catch (e) {}
            if (PBC.on && PBC.play) PBC.play();
        });
    }

    // ── Audio (song.m4a — solo audio y con el índice al inicio, carga más rápido; si no existe usa song.mp4) ──
    var audio = null;
    try {
        audio = new Audio(); audio.loop = true; audio.preload = 'auto'; audio.volume = 0;
        var exts = ['m4a', 'mp4', 'mp3', 'ogg', 'wav'], i = 0;
        var next = function () { if (i < exts.length) { audio.src = new URL('../../resources/song.' + exts[i++], scriptUrl); audio.load(); } };
        audio.addEventListener('error', next); next();
    } catch (e) { audio = null; }

    var wanted = false; // Por defecto entra sin música
    // Preferencia explícita de la persona ('on' / 'off'). Se guarda en localStorage para que valga en
    // TODAS las páginas y pestañas (sessionStorage no se comparte al abrir un enlace en otra pestaña).
    function getPref() { try { return localStorage.getItem(PKEY); } catch (e) { return null; } }
    function setPref(v) { try { localStorage.setItem(PKEY, v); } catch (e) {} }
    function paint(on) { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on)); }

    // Estado compartido: { on, t (seg. de la canción), ts (cuándo se midió t), alive (última señal de vida) }
    //  · encendida: la posición real es t + (ahora - ts)  → todas las pestañas "suenan" sobre el mismo reloj
    //  · apagada:   t queda CONGELADO donde se detuvo → al volver a encenderla (en cualquier página) continúa ahí
    function read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
    function pos(s) { return (s.t || 0) + (Date.now() - (s.ts || Date.now())) / 1000; }
    function curPos() {
        if (audio && !audio.paused && audio.currentTime > 0) return audio.currentTime;
        var s = read();
        if (s) return s.on ? pos(s) : (s.t || 0);
        return audio ? audio.currentTime : 0;
    }
    function put(on, t) {
        try { var n = Date.now(); localStorage.setItem(KEY, JSON.stringify({ on: on, t: t || 0, ts: n, alive: n })); } catch (e) {}
    }
    function write() { put(wanted, curPos()); }
    function beat() {   // solo avisa "hay una página abierta"; no toca la posición
        if (!wanted) return;
        var s = read(); if (!s || !s.on) return;
        s.alive = Date.now();
        try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    }
    // La posición solo la escribe la pestaña que se está viendo y sonando (las demás no pueden dañar el reloj)
    function saveTime() { if (audio && !audio.paused && !document.hidden) write(); else beat(); }

    var lastSave = 0;
    if (audio) audio.addEventListener('timeupdate', function () { var n = Date.now(); if (n - lastSave > 1000) { lastSave = n; if (wanted) saveTime(); } });
    setInterval(function () { if (wanted) saveTime(); }, 4000);   // también las pestañas ocultas dan señal de vida
    window.addEventListener('pagehide', function () { if (wanted) saveTime(); });

    function seek(t) {
        if (!audio || !(t > 0)) return;
        var go = function () { var d = audio.duration; try { audio.currentTime = isFinite(d) && d > 0 ? t % d : t; } catch (e) {} };
        if (audio.readyState >= 1) go(); else audio.addEventListener('loadedmetadata', go, { once: true });
    }

    function fade(to, ms, done) {
        clearInterval(fadeT);
        if (!audio) return;
        var from = audio.volume, t0 = performance.now();
        fadeT = setInterval(function () {
            var p = Math.min(1, (performance.now() - t0) / ms);
            try { audio.volume = Math.max(0, Math.min(1, from + (to - from) * p)); } catch (e) {}
            if (p === 1) { clearInterval(fadeT); if (done) done(); }
        }, 40);
    }

    // Deja la música sonando en esta pestaña, alineada con el reloj compartido (solo si se está viendo)
    function resumeSynced(fadeMs) {
        if (!audio || !wanted || document.hidden) return;
        var s = read();
        var target = s ? (s.on ? pos(s) : (s.t || 0)) : 0;
        audio.muted = false;
        if (!audio.paused) {
            // Venía sonando en silencio en segundo plano: ya está casi en su punto, solo se corrige si se desfasó
            var d = audio.duration, tt = isFinite(d) && d > 0 ? target % d : target;
            if (Math.abs(audio.currentTime - tt) > 0.4) seek(target);
            fade(VOL, fadeMs || 200);
            write();
            return;
        }
        seek(target);
        var r; try { r = audio.play(); } catch (e) { r = null; }
        if (r && r.then) r.then(function () { fade(VOL, fadeMs || 600); write(); }).catch(waitForTap);
        else fade(VOL, fadeMs || 600);
    }

    function start(fadeMs) {
        setPref('on');
        wanted = true;
        if (!audio) { paint(false); return; }
        // Si estaba apagada, continúa donde se quedó (no reinicia); si ya sonaba en otra pestaña, se alinea con ella
        var s = read(), from = s ? (s.on ? pos(s) : (s.t || 0)) : 0;
        if (from > 0 && audio.paused) seek(from);
        audio.muted = false;
        var r; try { r = audio.play(); } catch (e) { r = null; }
        paint(true);
        if (r && r.then) r.then(function () { fade(VOL, fadeMs || 1400); write(); }).catch(waitForTap);
        else fade(VOL, fadeMs || 1400);
        write();
    }

    function stop() {
        setPref('off');   // la apagó la persona: ninguna otra página puede reencenderla sola
        var t = curPos();            // posición exacta donde se detuvo
        wanted = false; paint(false);
        put(false, t);               // queda guardada para cuando se vuelva a encender
        if (audio) fade(0, 350, function () { try { audio.pause(); } catch (e) {} });
    }

    // Si el navegador bloquea el audio automático (pasa al cambiar de página), se retoma en el primer toque
    function waitForTap() {
        if (tapWait) return; tapWait = true;
        var evs = ['pointerdown', 'pointerup', 'touchend', 'mouseup', 'click', 'keydown'];
        var go = function (ev) {
            if (ev && ev.target && btn.contains && btn.contains(ev.target)) return;   // el botón de música decide por sí mismo
            evs.forEach(function (e) { window.removeEventListener(e, go, true); });
            tapWait = false;
            if (wanted) resumeSynced(800);
        };
        evs.forEach(function (e) { window.addEventListener(e, go, true); });
    }

    btn.addEventListener('click', function () {
        // "Activa" pero bloqueada por el navegador: este toque la inicia (no la apaga)
        if (wanted && audio && audio.paused && !document.hidden) { resumeSynced(800); return; }
        if (wanted) stop(); else start();
    });

    // Cambio de pestaña: la que se deja sigue "sonando" en silencio (así no pierde el punto ni hay que volver a cargar nada)
    // y la que se abre solo sube el volumen en el punto exacto → sin esperas.
    document.addEventListener('visibilitychange', function () {
        if (!audio || !wanted) return;
        if (document.hidden) { if (!audio.paused) { write(); audio.muted = true; } }
        else {
            resumeSynced(250);
            setTimeout(function () { if (wanted && !document.hidden && audio.paused) resumeSynced(300); }, 300);   // por si el navegador la pausó
        }
    });

    // Si en otra pestaña se enciende, se apaga o avanza la música, esta se entera al instante
    window.addEventListener('storage', function (e) {
        if (e.key !== KEY) return;
        var s = null; try { s = JSON.parse(e.newValue); } catch (er) {}
        if (!s) return;
        if (s.on && !wanted) { wanted = true; paint(true); resumeSynced(600); }
        else if (!s.on && wanted) {
            wanted = false; paint(false);
            if (audio) fade(0, 300, function () { try { audio.pause(); } catch (er) {} });
        } else if (s.on && wanted && !document.hidden && audio) {
            if (audio.paused) resumeSynced(500);
            else if (Math.abs(audio.currentTime - (pos(s) % (audio.duration || 1e9))) > 1.2) seek(pos(s));   // corrige desfase
        }
    });

    window.addEventListener('pageshow', function (e) {
        if (!e.persisted) return;
        var s = read();
        if (s && s.on) { wanted = true; paint(true); resumeSynced(600); }
        else { wanted = false; paint(false); if (audio) try { audio.pause(); } catch (er) {} }
    });

    // Arranque con el primer toque, clic o scroll (si el navegador no lo permite aún, se reintenta en el siguiente)
    var autoEvs = ['scroll', 'wheel', 'pointerup', 'touchend', 'click', 'keydown'], trying = false;
    function autoStart(ev) {
        var off = getPref() === 'off';
        if (!audio || wanted || off) { if (wanted || off) unhook(); return; }
        if (trying || (ev.target && ev.target.nodeType === 1 && btn.contains(ev.target))) return;
        trying = true;
        var r = audio.play();
        if (!r || !r.then) return;
        r.then(function () { trying = false; unhook(); wanted = true; audio.muted = false; paint(true); fade(VOL, 1400); write(); })
         .catch(function () { trying = false; });
    }
    function unhook() { autoEvs.forEach(function (e) { window.removeEventListener(e, autoStart, true); }); }
    autoEvs.forEach(function (e) { window.addEventListener(e, autoStart, { capture: true, passive: true }); });

    // Inicialización: si estaba activa (y hay una página del sitio abierta hace poco) continúa; si no, en silencio
    var saved = read();
    if (saved && saved.on && audio && (Date.now() - (saved.alive || saved.ts || 0)) < ALIVE_MS) {
        wanted = true; paint(true);
        resumeSynced(700);
    } else {
        wanted = false; paint(false);
        if (saved && saved.on) put(false, saved.t || 0);   // venció: queda apagada, recordando dónde iba
    }
})();
