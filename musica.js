/* ============================================================
   MÚSICA DE FONDO (song.mp4)
   - Al entrar por primera vez en la pestaña aparece la pantalla
     "con música / sin música" (el navegador exige un toque para
     reproducir audio, así la música sí suena).
   - Botón de ecualizador en la barra para activarla/silenciarla.
   - Al cambiar de página guarda estado y tiempo.
   ============================================================ */
(function () {
    'use strict';
    var VOL = 0.6, KEY = 'pb-music', fadeT;

    // ── Botón de la barra (si la página no lo trae, se crea) ───────────
    if (!document.querySelector('link[href$="musica.css"]')) {
        var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'musica.css'; document.head.appendChild(l);
    }
    var btn = document.getElementById('musicToggle');
    if (!btn) {
        var theme = document.getElementById('themeToggle');
        if (!theme || !theme.parentNode) return;
        btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'music-toggle'; btn.id = 'musicToggle';
        btn.setAttribute('aria-label', 'Activar o silenciar música'); btn.setAttribute('aria-pressed', 'false');
        btn.innerHTML = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
        theme.parentNode.insertBefore(btn, theme.nextSibling);
    }

    // ── Botón del sonido del mouse (click.mp4) ──────────────────────────
    var PBC = window.PBClick = window.PBClick || {};
    if (typeof PBC.on !== 'boolean') { var cv = null; try { cv = sessionStorage.getItem('pb-click'); } catch (e) {} PBC.on = cv !== '0'; }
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
    paintClick();
    if (cbtn) {
        cbtn.addEventListener('click', function () {
            PBC.on = !PBC.on; paintClick();
            try { sessionStorage.setItem('pb-click', PBC.on ? '1' : '0'); } catch (e) {}
            if (PBC.on && PBC.play) PBC.play();
        });
    }

    // ── Audio (song.mp4) ───────────────────────────────────────────────
    var audio = null;
    try {
        audio = new Audio(); audio.loop = true; audio.preload = 'metadata'; audio.volume = 0;
        var exts = ['mp4', 'mp3', 'm4a', 'ogg', 'wav'], i = 0;
        var next = function () { if (i < exts.length) { audio.src = 'song.' + exts[i++]; audio.load(); } };
        audio.addEventListener('error', next); next();
    } catch (e) { audio = null; }

    var wanted = true; // Por defecto entra con música
    function paint(on) { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on)); }

    function read() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { return null; } }
    function save() {
        try { sessionStorage.setItem(KEY, JSON.stringify({ on: wanted, t: audio ? audio.currentTime : 0, ts: Date.now() })); } catch (e) {}
    }
    var lastSave = 0;
    if (audio) audio.addEventListener('timeupdate', function () { var n = Date.now(); if (n - lastSave > 1000) { lastSave = n; save(); } });
    window.addEventListener('pagehide', save);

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

    function start(fadeMs) {
        wanted = true;
        if (!audio) { paint(false); return; }
        var r; try { r = audio.play(); } catch (e) { r = null; }
        paint(true);
        if (r && r.then) r.then(function () { fade(VOL, fadeMs || 1400); save(); }).catch(waitForTap);
        else fade(VOL, fadeMs || 1400);
        save();
    }

    function stop() {
        wanted = false; paint(false); save();
        if (audio) fade(0, 350, function () { try { audio.pause(); } catch (e) {} save(); });
    }

    function waitForTap() {
        var evs = ['pointerup', 'touchend', 'click', 'keydown'];
        var go = function () {
            evs.forEach(function (ev) { window.removeEventListener(ev, go, true); });
            if (!wanted || !audio) return;
            var r; try { r = audio.play(); } catch (e) { r = null; }
            if (r && r.then) r.then(function () { fade(VOL, 800); }).catch(function () { wanted = false; paint(false); save(); });
        };
        evs.forEach(function (ev) { window.addEventListener(ev, go, true); });
    }

    btn.addEventListener('click', function () { if (wanted) stop(); else start(); });

    document.addEventListener('visibilitychange', function () {
        if (!audio || !wanted) return;
        if (document.hidden) { save(); try { audio.pause(); } catch (e) {} }
        else { try { var r = audio.play(); if (r && r.catch) r.catch(waitForTap); } catch (e) {} }
    });

    window.addEventListener('pageshow', function (e) {
        if (!e.persisted) return;
        var s = read();
        if (s && s.on && audio && audio.paused) { wanted = true; paint(true); seek(s.t + (Date.now() - s.ts) / 1000); try { audio.play().catch(waitForTap); } catch (er) {} }
        else if (s && !s.on) { wanted = false; paint(false); }
    });

    // ── Pantalla de entrada: con música / sin música ───────────────────
    function openGate() {
        var en = window.PBI18n && window.PBI18n.lang === 'en';
        var T = en
            ? { title: 'Enter with music?', text: 'This site has background music. You can mute it any time from the button in the top bar.', yes: 'Enter with music', no: 'Enter without music', hint: 'Tap to continue' }
            : { title: '¿Entrar con música?', text: 'Este sitio tiene música de fondo. Puedes silenciarla cuando quieras con el botón de la barra superior.', yes: 'Entrar con música', no: 'Entrar sin música', hint: 'Toca para continuar' };

        var gate = document.createElement('div');
        gate.className = 'sound-gate';
        gate.setAttribute('role', 'dialog'); gate.setAttribute('aria-modal', 'true'); gate.setAttribute('aria-label', T.title);
        gate.innerHTML =
            '<div class="sg-inner">' +
            '<span class="sg-logo">SB</span>' +
            '<span class="sg-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
            '<h2 class="sg-title">' + T.title + '</h2>' +
            '<p class="sg-text">' + T.text + '</p>' +
            '<button type="button" class="sg-btn" data-m="1">' + T.yes + '</button>' +
            '<button type="button" class="sg-skip" data-m="0">' + T.no + '</button>' +
            '<p class="sg-hint">' + T.hint + '</p>' +
            '</div>';

        document.body.appendChild(gate);
        document.body.classList.add('gate-open');
        var first = gate.querySelector('.sg-btn'); if (first) try { first.focus({ preventScroll: true }); } catch (e) {}

        var done = false;
        function choose(withMusic) {
            if (done) return; done = true;
            // play() va dentro del gesto del usuario, así el navegador lo permite
            if (withMusic) start(1400); else { wanted = false; paint(false); save(); }
            gate.classList.add('out');
            document.body.classList.remove('gate-open');
            setTimeout(function () { if (gate.parentNode) gate.parentNode.removeChild(gate); }, 900);
            document.dispatchEvent(new CustomEvent('pb-gate-done'));
        }
        gate.addEventListener('click', function (e) {
            var b = e.target.closest ? e.target.closest('[data-m]') : null;
            if (b) choose(b.getAttribute('data-m') === '1');
        });
    }

    // Inicialización: si ya eligió en esta pestaña se respeta; si no, se muestra la pantalla de entrada
    var saved = read();
    if (saved !== null) {
        wanted = !!saved.on;
        if (wanted && audio) {
            paint(true);
            seek(saved.t + (Date.now() - saved.ts) / 1000);
            var r; try { r = audio.play(); } catch (e) { r = null; }
            if (r && r.then) r.then(function () { fade(VOL, 700); }).catch(waitForTap); else fade(VOL, 700);
        } else {
            paint(false);
        }
    } else {
        wanted = false; paint(false);
        window.PBGate = { open: true };   // script.js espera 'pb-gate-done' para abrir la cortina
        if (document.body) openGate(); else document.addEventListener('DOMContentLoaded', openGate);
    }
})();
