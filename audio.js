/* Sonido del simulador: música de fondo en loop + efectos ligados a lo que pasa en la partida.
   Los efectos se deducen del registro del motor (cada línea nueva) y de los mazos (robar / Rupia),
   así el motor no necesita saber nada de audio. */
(function () {
  const store = {
    get(k, d) { try { const v = localStorage.getItem('hc.snd.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('hc.snd.' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
  };
  const cfg = { music: store.get('music', true), sfx: store.get('sfx', true), vol: store.get('vol', 0.7) };
  const NAMES = ['robar', 'jugar', 'rupia', 'ataque', 'golpe', 'golpe_lider', 'bloqueo', 'fallo', 'destruir', 'curar', 'combo', 'ocultar', 'revelar', 'despertar', 'turno', 'victoria', 'derrota'];
  // volumen relativo de cada efecto (los sintéticos salen todos al máximo)
  const LEVEL = { robar: .55, jugar: .8, rupia: .45, ataque: .7, golpe: .95, golpe_lider: 1, bloqueo: .65, fallo: .6, destruir: .85, curar: .6, combo: .65, ocultar: .6, revelar: .7, despertar: .9, turno: .4, victoria: .85, derrota: .8 };

  let ctx = null, master = null;
  const buf = {};
  const music = new Audio('audio/musica-gerudo.ogg');
  music.loop = true; music.preload = 'auto';
  // respaldo por si el navegador no repite solo: vuelve al inicio al terminar
  music.addEventListener('ended', () => { music.currentTime = 0; if (cfg.music) music.play().catch(() => {}); });

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = cfg.vol; master.connect(ctx.destination);
    for (const n of NAMES) fetch(`audio/sfx/${n}.wav`).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(b => { buf[n] = b; }).catch(() => {});
  }
  function applyMusic() {
    music.volume = Math.min(1, cfg.vol * 0.45);
    if (cfg.music && unlocked) music.play().catch(() => {}); else music.pause();
  }
  // los navegadores no dejan sonar nada hasta el primer clic o tecla
  let unlocked = false;
  const unlock = () => {
    if (unlocked) return; unlocked = true;
    ensure(); if (ctx && ctx.state === 'suspended') ctx.resume();
    applyMusic();
  };
  addEventListener('pointerdown', unlock, { capture: true });
  addEventListener('keydown', unlock, { capture: true });

  let lastAt = 0;
  function play(n, delay = 0) {
    if (!cfg.sfx || !ctx || !buf[n]) return;
    const src = ctx.createBufferSource(); src.buffer = buf[n];
    const g = ctx.createGain(); g.gain.value = LEVEL[n] || .7;
    src.connect(g); g.connect(master);
    src.start(ctx.currentTime + delay);
  }

  /* ---- de eventos de la partida a sonidos ---- */
  const RULES = [
    [/^🏆 Gana/, 'fin'],
    [/\[Despertar\]/, 'despertar'],
    [/pierde \d+ Vida/, 'golpe_lider'],
    [/es destruido/, 'destruir'],
    [/bloquea el ataque/, 'bloqueo'],
    [/no conecta/, 'fallo'],
    [/recibe \d+ de daño|de daño a |contraataque/, 'golpe'],
    [/^⚔/, 'ataque'],
    [/^✨ revela/, 'revelar'],
    [/^Combo:/, 'combo'],
    [/\[Curar|recupera \d+ Vidas|se salva/, 'curar'],
    [/boca abajo/, 'ocultar'],
    [/^(juega|equipa|usa|activa)/, 'jugar'],
    [/^— Turno/, 'turno'],
  ];
  let seen = { log: 0, deck: [0, 0], rup: [0, 0] };
  function reset(s) {
    seen = { log: s ? s.log.length : 0, deck: s ? s.players.map(P => P.deck.length) : [0, 0], rup: s ? s.players.map(P => P.rupees.length) : [0, 0] };
  }
  // human: índice del jugador humano para elegir victoria / derrota (null = da igual)
  function onState(s, human) {
    if (!s || !s.log) return;
    if (s.log.length < seen.log) { reset(s); return; }   // deshacer o partida nueva: sin sonidos
    const queue = [];
    for (const l of s.log.slice(seen.log)) {
      const r = RULES.find(([re]) => re.test(l.msg));
      if (!r) continue;
      let n = r[1];
      if (n === 'fin') n = human == null || !/Gana/.test(l.msg) || l.msg.includes(s.players[human].name) ? 'victoria' : 'derrota';
      if (!queue.includes(n)) queue.push(n);
    }
    s.players.forEach((P, p) => {
      if (P.deck.length < seen.deck[p] && !queue.includes('robar')) queue.unshift('robar');
      if (P.rupees.length > seen.rup[p] && !queue.includes('rupia')) queue.push('rupia');
    });
    reset(s);
    // un golpe "tapa" al tajo y al golpe normal: se oyen en secuencia con pequeños desfases
    const now = performance.now(), base = Math.max(0, (lastAt - now) / 1000);
    queue.slice(0, 4).forEach((n, i) => play(n, base + i * 0.09));
    lastAt = now + Math.min(4, queue.length) * 90;
  }

  /* ---- controles ---- */
  function set(k, v) { cfg[k] = v; store.set(k, v); if (master) master.gain.value = cfg.vol; applyMusic(); paint(); }
  function paint() {
    const m = document.getElementById('sndMusic'), f = document.getElementById('sndSfx'), v = document.getElementById('sndVol');
    if (m) { m.classList.toggle('off', !cfg.music); m.title = cfg.music ? 'Música: activada' : 'Música: apagada'; }
    if (f) { f.classList.toggle('off', !cfg.sfx); f.title = cfg.sfx ? 'Efectos: activados' : 'Efectos: apagados'; }
    if (v) v.value = cfg.vol;
  }
  function bind() {
    const m = document.getElementById('sndMusic'), f = document.getElementById('sndSfx'), v = document.getElementById('sndVol');
    if (m) m.onclick = () => { unlock(); set('music', !cfg.music); };
    if (f) f.onclick = () => { unlock(); set('sfx', !cfg.sfx); if (cfg.sfx) play('rupia'); };
    if (v) v.oninput = () => set('vol', +v.value);
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();

  window.HC = window.HC || {};
  HC.Sound = { play, onState, reset, cfg, music };
})();
