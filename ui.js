/* Interfaz del simulador. Todo lo que el jugador puede hacer sale de HC.E.legal(), así la pantalla nunca permite
   una jugada que las reglas no permitan. */
(function () {
  const E = HC.E;
  const $ = (q, r = document) => r.querySelector(q);
  const $$ = (q, r = document) => Array.from(r.querySelectorAll(q));
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('hc.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('hc.' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
  };

  const app = {
    cards: store.get('cards', null) || clone(HC.DEFAULT_CARDS),
    decks: store.get('decks', null) || clone(HC.DEFAULT_DECKS),
    rules: Object.assign({}, HC.RULE_PRESETS[HC.CURRENT_PRESET], store.get('rules', {})),
  };
  const G = { flipAt: [null, null], flipTimer: [], s: null, mode: 'ai', seats: ['human', 'ai'], hist: [], timer: null, paused: false, speed: 550, reveal: false, legal: [], lastSetup: null };
  E.setDB(app.cards);
  const saveCards = () => { store.set('cards', app.cards); E.setDB(app.cards); refreshArt(); };
  const saveDecks = () => { store.set('decks', app.decks); fillDeckSelects(); };
  const saveRules = () => store.set('rules', app.rules);

  /* ================= cartas ================= */
  function frameVars(cols) {
    const c = (cols || []).map(k => (HC.COLORS[k] || {}).hex || '#777');
    if (!c.length) c.push('#777');
    const fr = c.length > 1 ? `linear-gradient(135deg, ${c[0]} 0 50%, ${c[1]} 50% 100%)` : c[0];
    return `--frame:${fr};--c1:${c[0]};--artbg:linear-gradient(90deg, ${c[0]}, ${c[1] || c[0]})`;
  }
  function cardHTML(d, o = {}) {
    if (o.back) return `<div class="card back ${o.cls || ''}" ${o.uid ? `data-uid="${esc(o.uid)}"` : ''}><div class="in"></div></div>`;
    if (!d) return '';
    const img = artFor(d);
    if (img) return imgCardHTML(d, img, o);
    let atk = d.atk, vit = d.vit, dmg = 0, ctr = null, att = '', atkUp = false, vitUp = false;
    const s = o.s, u = o.uid;
    if (s && u) {
      const c = s.cards[u];
      if (d.type === 'aliado' || c.zone === 'leader') {
        const A = E.atk(s, u); atkUp = A > (d.atk || 0); atk = A;
        if (d.type === 'aliado') { const V = E.vit(s, u); vitUp = V > d.vit; vit = V; dmg = c.dmg; }
      }
      if (c.att.length) att = '<div class="att">' + c.att.map(a => `<span data-pv="u:${a}">${esc(E.DB[s.cards[a].id].name)}</span>`).join('') + '</div>';
      if (d.type === 'santuario') ctr = c.ctr;
    }
    const tLabel = (HC.TYPE_NAMES[d.type] || d.type) + ((d.tags || []).includes('consumible') ? ' · Cons.' : '');
    let stats = '';
    if (d.type === 'aliado') stats = `<span class="stat"><span class="a ${atkUp ? 'up' : ''}">⚔${atk}</span><span class="v ${vitUp ? 'up' : ''}">🛡${vit}</span></span>`;
    else if (d.type === 'lider') stats = `<span class="stat"><span class="a ${atkUp ? 'up' : ''}">⚔${atk}</span></span>`;
    else if (d.type === 'equipo') stats = `<span class="stat">${d.bonusAtk ? `<span class="a">+${d.bonusAtk}⚔</span>` : ''}${d.bonusVit ? `<span class="v">+${d.bonusVit}🛡</span>` : ''}</span>`;
    const pips = d.type !== 'lider' && d.pips && d.pips.length > 1 ? ' ' + '•'.repeat(d.pips.length) : '';
    const cost = d.type === 'lider' ? '★' : (d.cost != null ? d.cost : '');
    const combo = d.type === 'lider' ? `<span class="combo">${d.colors.length > 1 ? app.rules.livesBi : app.rules.livesMono}♥</span>` : `<span class="combo">+${d.combo || 0}</span>`;
    const pv = o.nopv ? '' : (u ? `data-pv="u:${esc(u)}"` : `data-pv="d:${esc(d.id)}"`);
    return `<div class="card ${o.cls || ''}" style="${frameVars(d.colors)}" ${u ? `data-uid="${esc(u)}"` : ''} ${o.defattr ? `data-def="${esc(d.id)}"` : ''} ${pv}>
      <div class="in"><div class="cost">${cost}</div><div class="nm">${esc(d.name)}</div>
      <div class="art"><span>${esc(tLabel)}${pips}</span><i>${esc((d.name || '?')[0])}</i></div>
      <div class="tx">${esc(HC.cardText(d))}</div>
      <div class="ft">${combo}${stats}</div></div>
      ${dmg ? `<div class="dmg">${dmg}</div>` : ''}${ctr != null ? `<div class="ctr">${ctr}</div>` : ''}${att}</div>`;
  }
  /* Cartas con ilustración final (arte/arte.js, generado por importar-arte.js). La imagen lleva impresos los valores
     de la carta tal como venía en el set; si la editas en el simulador deja de coincidir y se vuelve a la carta de texto. */
  const ART = HC.ART || {};
  let artOK = new Set();
  function refreshArt() {
    const def = Object.fromEntries(HC.DEFAULT_CARDS.map(c => [c.id, JSON.stringify(c)]));
    artOK = new Set(app.cards.filter(c => def[c.id] === JSON.stringify(c)).map(c => c.id));
  }
  function artFor(d) {
    if (!d || !artOK.has(d.id)) return null;
    const awakeFace = d.type === 'lider' && d.awake === undefined && (E.DB[d.id] || {}).awake;
    return ART[awakeFace ? d.id + '_d' : d.id] || null;
  }
  function imgCardHTML(d, img, o) {
    const s = o.s, u = o.uid;
    let ov = '', dmg = 0, ctr = null, att = '';
    if (s && u) {
      const c = s.cards[u];
      if (d.type === 'aliado' || c.zone === 'leader') {
        const A = E.atk(s, u);
        if (A !== (d.atk || 0)) ov += `<b class="ov a ${A > d.atk ? 'up' : 'down'}">${A}</b>`;
        if (d.type === 'aliado') {
          const V = E.vit(s, u); dmg = c.dmg;
          if (V !== d.vit) ov += `<b class="ov v ${V > d.vit ? 'up' : 'down'}">${V}</b>`;
        }
      }
      if (c.att.length) att = '<div class="att">' + c.att.map(a => `<span data-pv="u:${a}">${esc(E.DB[s.cards[a].id].name)}</span>`).join('') + '</div>';
      if (d.type === 'santuario') ctr = c.ctr;
    }
    const pv = o.nopv ? '' : (u ? `data-pv="u:${esc(u)}"` : `data-pv="d:${esc(d.id)}"`);
    return `<div class="card img ${o.cls || ''}" style="background-image:url('${esc(img)}')" title="${esc(d.name)}" ${u ? `data-uid="${esc(u)}"` : ''} ${o.defattr ? `data-def="${esc(d.id)}"` : ''} ${pv}>
      <div class="in"></div>${ov}${dmg ? `<div class="dmg">${dmg}</div>` : ''}${ctr != null ? `<div class="ctr">${ctr}</div>` : ''}${att}</div>`;
  }
  refreshArt();
  const rupeeHTML = (s, u) => `<div class="rupee ${s.cards[u].ex ? 'ex' : ''}" style="background:${HC.COLORS[s.cards[u].id.slice(6)].hex}" title="${esc(E.DB[s.cards[u].id].name)}${s.cards[u].ex ? ' (agotada)' : ''}"></div>`;

  /* ================= pestañas ================= */
  $$('.tabs button').forEach(b => b.onclick = () => {
    $$('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    $$('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
    if (b.dataset.tab === 'cards') { renderGrid(); renderDeckEditor(); }
    if (b.dataset.tab === 'rules') renderRules();
  });

  function fillDeckSelects() {
    const opts = app.decks.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('');
    for (const id of ['deckA', 'deckB', 'simA', 'simB', 'deckSel']) {
      const el = $('#' + id); const v = el.value; el.innerHTML = opts;
      if (app.decks.some(d => d.id === v)) el.value = v;
    }
    if (!$('#deckB').dataset.init && app.decks[2]) { $('#deckB').value = app.decks[2].id; $('#simB').value = app.decks[1].id; $('#deckB').dataset.init = 1; }
  }

  /* ================= JUGAR ================= */
  const visible = p => G.mode === 'hot' || (G.mode === 'online' ? p === G.me : (G.reveal || (G.mode === 'ai' && p === 0)));
  const isHuman = p => p != null && G.seats[p] === 'human';
  const isRemote = p => p != null && G.seats[p] === 'remote';   // el amigo conectado por internet

  function startGame(setup) {
    clearTimeout(G.timer);
    if (HC.Net.role) leaveRoom();
    E.setDB(app.cards);   // por si la partida anterior fue online con las cartas del anfitrión
    setup = setup || {
      a: $('#deckA').value, b: $('#deckB').value, mode: $('#mode').value,
      first: $('#firstSel').value === 'r' ? null : +$('#firstSel').value,
      seed: $('#seed').value ? +$('#seed').value : (Math.random() * 1e9) | 0,
    };
    G.lastSetup = setup; G.flipAt = [0, 0];
    const da = app.decks.find(d => d.id === setup.a), db = app.decks.find(d => d.id === setup.b);
    const problems = [deckProblems(da), deckProblems(db)].flat();
    if (problems.length) $('#log').innerHTML = `<div class="l warn">Aviso: ${esc(problems.join(' · '))}</div>`;
    G.mode = setup.mode;
    G.seats = setup.mode === 'ai' ? ['human', 'ai'] : setup.mode === 'hot' ? ['human', 'human'] : ['ai', 'ai'];
    G.s = E.newGame({ deckA: da, deckB: db, rules: app.rules, seed: setup.seed, first: setup.first });
    G.s.log.unshift({ t: 0, p: null, msg: `Semilla ${setup.seed} · ${da.name} vs ${db.name}` });
    G.hist = []; G.paused = false; if (HC.Sound) HC.Sound.reset(G.s);
    $('#btnPause').textContent = '⏸';
    render(); loopAI();
  }

  function act(a) {
    hideMenu();
    $('#preview').classList.remove('on');
    const s = G.s;
    if (!s) return;
    if (G.mode === 'online') {
      // online: se aplica aquí y se manda solo el número de la jugada; el otro computador la repite en su copia
      const i = G.legal.indexOf(a);
      if (i < 0) return;
      E.apply(s, a); G.n++;
      HC.Net.send({ t: 'act', i, n: G.n, h: stateHash(s) });
      render(); return;
    }
    G.hist.push(E.cloneFull(s));
    if (G.hist.length > 300) G.hist.shift();
    E.apply(s, a);
    render(); loopAI();
  }

  function loopAI() {
    clearTimeout(G.timer);
    const s = G.s;
    if (!s || s.phase === 'over' || G.paused) return;
    const p = E.decider(s);
    if (p == null || isHuman(p) || isRemote(p)) return;
    G.timer = setTimeout(aiStep, G.speed);
  }
  function aiStep() {
    const s = G.s;
    if (!s || s.phase === 'over') return;
    const p = E.decider(s);
    if (isHuman(p) || isRemote(p)) return;
    const a = HC.AI.choose(s);
    if (a) E.apply(s, a);
    render(); loopAI();
  }

  function render() { renderBoard(); renderLog(); if (HC.Sound) HC.Sound.onState(G.s, G.mode === 'ai' ? 0 : G.mode === 'online' ? G.me : null); }

  function renderLog() {
    const s = G.s; if (!s) return;
    const box = $('#log');
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    box.innerHTML = s.log.map(l => {
      const turn = /^— Turno/.test(l.msg);
      return `<div class="l ${l.p != null ? 'p' + l.p : ''} ${turn ? 'turn' : ''}">${turn ? '' : `<span class="t">T${l.t}</span>`}${esc(l.msg)}</div>`;
    }).join('');
    if (atBottom) box.scrollTop = box.scrollHeight;
  }

  function promptText(s, p) {
    if (s.phase === 'over') return '';
    const who = G.mode === 'hot' ? `<span class="tag p${p}">Jugador ${p + 1}</span>` : '';
    if (isRemote(p)) return `Esperando a <b>${esc(G.oppName)}</b>…`;
    if (!isHuman(p)) return `${who}La IA (${esc(s.players[p].name)}) está pensando…`;
    if (s.pending.length) return `${who}Elige objetivo: <b>${esc(HC.effectText(s.pending[0].eff))}</b> (las cartas rojas son válidas).`;
    if (s.phase === 'mulligan') return `${who}¿Mantienes tu mano inicial o haces Mulligan?`;
    if (s.battle) {
      const st = s.battle.step;
      if (st === 'block') return `${who}Te atacan. ¿Bloqueas con un Aliado con [Bloqueador]?`;
      if (st === 'respAtt' || st === 'respDef') return `${who}Ventana de Respuesta: juega una [Respuesta] o revela una carta oculta (brillan).`;
      return `${who}Paso de Combo: envía cartas brillantes para sumar <b>${p === s.battle.ap ? '+ATQ' : '+VIT de escudo'}</b>.`;
    }
    return `${who}Fase Principal: haz clic en una carta que brille para ver qué puedes hacer.`;
  }

  function battleHTML(s) {
    const b = s.battle; if (!b) return '';
    const atk = E.atk(s, b.a) + b.atkB;
    let def;
    if (E.isLeader(s, b.t)) def = `Defensa ${s.rules.leaderBaseDefense + b.sh} <small class="muted">(base ${s.rules.leaderBaseDefense} + combo ${b.sh})</small>`;
    else def = `VIT restante ${E.vit(s, b.t) - s.cards[b.t].dmg}${b.sh ? ` + escudo ${b.sh}` : ''} · ATQ ${E.atk(s, b.t)}`;
    return `<div class="battle"><span>⚔ <b>${esc(E.name(s, b.a))}</b> ATQ ${atk}${b.atkB ? ` <small class="muted">(+${b.atkB})</small>` : ''}${b.imp ? ` · Impacto ${b.imp}` : ''}</span>
      <span class="vs">→</span><span><b>${esc(E.name(s, b.t))}</b> ${def}</span><span class="tag">${E.STEP_NAMES[b.step]}</span></div>`;
  }

  function sideHTML(s, p, marks, pos) {   // pos: 'bot' = tu lado (abajo), 'top' = el rival
    const P = s.players[p], vis = visible(p), R = s.rules;
    const face = E.leaderFace(s, p);
    const cls = u => (marks.can.has(u) ? ' can' : '') + (marks.tgt.has(u) ? ' tgt' : '') + (marks.bat.has(u) ? ' inbattle' : '') + (s.cards[u].ex ? ' ex' : '');
    // Volteo al Despertar: la carta gira y muestra su otra cara. El tablero se redibuja a menudo, así que la animación
    // se retoma con un retraso negativo (= tiempo ya transcurrido) y no vuelve a empezar en cada redibujado.
    const FLIP = 1400;
    if (!P.awake) G.flipAt[p] = 0;
    else if (G.flipAt[p] === 0) G.flipAt[p] = Date.now();
    const el = P.awake && G.flipAt[p] ? Date.now() - G.flipAt[p] : FLIP;
    let lcard = cardHTML(face, { s, uid: P.leader, cls: 'leader' + cls(P.leader) });
    if (el < FLIP) {
      lcard = `<div class="flipwrap" style="--fd:-${el}ms"><div class="fnew">${lcard}</div><div class="fold">${cardHTML(E.DB[s.cards[P.leader].id], { cls: 'leader', nopv: true })}</div></div>`;
      clearTimeout(G.flipTimer[p]); G.flipTimer[p] = setTimeout(() => G.s && renderBoard(), FLIP - el + 30);
    }
    const leader = `<div class="zone"><label>Líder ${P.awake ? '· Despierto' : ''}</label><div class="leaderwrap">
      ${lcard}
      <div class="lives ${P.awake ? 'awake' : ''}"><b>${P.lives}</b><span>Vidas</span></div></div></div>`;
    const act = P.rupees.filter(u => !s.cards[u].ex).length;
    const rup = `<div class="zone"><label>Rupias <span>${act}/${P.rupees.length}</span></label><div class="rupees">${P.rupees.map(u => rupeeHTML(s, u)).join('') || '<span class="muted">—</span>'}</div>
</div>`;
    // mazos en la mesa: pila con grosor según las cartas que quedan + Abismo con su última carta boca arriba
    const pile = (n, max, kind, label) => {
      const layers = n ? Math.max(1, Math.ceil(5 * n / max)) : 0;
      let h = '';
      for (let i = layers - 1; i >= 0; i--) h += `<i class="pl ${kind}" style="--o:${i}"></i>`;
      return `<div class="pile" title="${label}: ${n}">${h || '<i class="pl empty"></i>'}<b class="cnt">${n}</b><span>${label}</span></div>`;
    };
    const topAb = P.abyss[P.abyss.length - 1];
    const abyss = `<div class="pile ab" data-abyss="${p}" title="Abismo: ${P.abyss.length} (clic para ver)">${topAb ? cardHTML(E.def(s, topAb), { cls: 'mini', nopv: false, uid: null }) : '<i class="pl empty"></i>'}<b class="cnt">${P.abyss.length}</b><span>Abismo</span></div>`;
    const piles = `<div class="zone"><label>Mazos</label><div class="piles3">${pile(P.deck.length, R.deckSize, 'main', 'Mazo')}${pile(P.rupeeDeck.length, R.rupeeDeckSize, 'rup', 'Rupias')}${abyss}</div></div>`;
    const hid = [];
    for (let i = 0; i < R.hiddenSlots; i++) {
      const u = P.hidden[i];
      if (!u) hid.push(`<div class="card mini" style="opacity:.25;border:1px dashed #557;background:none"></div>`);
      else if (vis) hid.push(cardHTML(E.def(s, u), { s, uid: u, cls: 'mini facedown-own' + cls(u) }));
      else hid.push(cardHTML(null, { back: true, cls: 'mini' + cls(u), uid: u }));
    }
    const hidden = `<div class="zone"><label>Zona Oculta</label><div class="cards">${hid.join('')}</div></div>`;
    const sanct = P.sanct.length ? `<div class="zone"><label>Santuarios</label><div class="cards">${P.sanct.map(u => cardHTML(E.def(s, u), { s, uid: u, cls: 'mini' + cls(u) })).join('')}</div></div>` : '';
    const handCards = P.hand.map(u => vis ? cardHTML(E.def(s, u), { s, uid: u, cls: (pos === 'bot' ? '' : 'mini') + cls(u) }) : cardHTML(null, { back: true, cls: 'mini' })).join('');
    const handRow = `<div class="handrow ${pos === 'bot' ? 'me' : 'opp'}"><label>Mano · ${P.hand.length}</label><div class="cards">${handCards || '<span class="muted">vacía</span>'}</div></div>`;
    const slots = [];
    for (let i = 0; i < R.maxAllies; i++) {
      const u = P.field[i];
      slots.push(`<div class="slot">${u ? cardHTML(E.def(s, u), { s, uid: u, cls: cls(u).trim() }) : ''}</div>`);
    }
    const field = `<div class="field">${slots.join('')}</div>`;
    const grid = `<div class="sidegrid">${leader}${field}<div class="colr">${piles}${rup}${hidden}${sanct}</div></div>`;
    const turn = s.active === p && s.phase !== 'over' ? ' turn' : '';
    if (pos === 'top') return `<div class="side p1${turn}">${handRow}${grid}</div>`;
    return `<div class="side p0${turn}">${grid}${handRow}</div>`;
  }

  function renderBoard() {
    const s = G.s, board = $('#board');
    if (!s) return;
    const p = E.decider(s);
    G.legal = isHuman(p) ? E.legal(s) : [];
    const marks = { can: new Set(), tgt: new Set(), bat: new Set() };
    for (const a of G.legal) {
      if (a.type === 'choose') marks.tgt.add(a.target);
      else if (a.uid) marks.can.add(a.uid);
    }
    if (s.battle) { marks.bat.add(s.battle.a); marks.bat.add(s.battle.t); }
    const globals = G.legal.filter(a => !a.uid && a.type !== 'choose');
    const chooses = G.legal.filter(a => a.type === 'choose');
    const btns = chooses.map(a => `<button class="go" data-ai="${G.legal.indexOf(a)}">${esc(E.describe(s, a))}</button>`)
      .concat(globals.map(a => `<button class="${a.type === 'endTurn' || a.type === 'keep' ? 'primary' : 'go'}" data-ai="${G.legal.indexOf(a)}">${esc(E.describe(s, a))}</button>`)).join('');
    const phase = s.phase === 'mulligan' ? 'Preparación · Mulligan' : s.phase === 'over' ? 'Partida terminada' : `Turno ${s.turn} · ${esc(s.players[s.active].name)}`;
    const mid = `<div class="mid"><div class="info"><div class="phase">${phase}</div><div class="prompt">${promptText(s, p)}</div>${battleHTML(s)}</div><div class="acts">${btns}</div></div>`;
    let over = '';
    if (s.phase === 'over') {
      const w = s.winner;
      if (G.mode === 'online') {
        const title = w == null ? 'Empate' : w === G.me ? '¡Ganaste!' : `Gana ${esc(G.net.nicks[w])}`;
        const btn = HC.Net.role === 'host' ? 'Revancha' : 'Pedir revancha';
        over = `<div class="over-banner"><div><h2>${title}</h2>
          <p class="muted">${esc(s.reason)} · ${s.turn} turnos</p>
          <div class="btns" style="justify-content:center"><button class="primary" id="btnNetRematch">${btn}</button><button id="btnCloseOver">Ver tablero</button></div></div></div>`;
      } else {
        over = `<div class="over-banner"><div><h2>${w == null ? 'Empate' : `Gana ${esc(s.players[w].name)}`}</h2>
        <p class="muted">${esc(s.reason)} · ${s.turn} turnos</p>
        <div class="btns" style="justify-content:center"><button class="primary" id="btnRematch">Revancha (otra semilla)</button><button id="btnSame">Repetir misma semilla</button><button id="btnCloseOver">Ver tablero</button></div></div></div>`;
      }
    }
    const bot = G.mode === 'online' ? G.me : 0;   // online cada uno se ve abajo
    board.innerHTML = sideHTML(s, 1 - bot, marks, 'top') + mid + sideHTML(s, bot, marks, 'bot') + over;
    const nr = $('#btnNetRematch');
    if (nr) {
      nr.onclick = () => askRematch();
      $('#btnCloseOver').onclick = () => $('.over-banner').remove();
    }
    const rm = $('#btnRematch');
    if (rm) {
      rm.onclick = () => startGame(Object.assign({}, G.lastSetup, { seed: (Math.random() * 1e9) | 0 }));
      $('#btnSame').onclick = () => startGame(G.lastSetup);
      $('#btnCloseOver').onclick = () => $('.over-banner').remove();
    }
  }

  /* clics en el tablero */
  $('#board').addEventListener('click', ev => {
    const btn = ev.target.closest('[data-ai]');
    if (btn) { act(G.legal[+btn.dataset.ai]); return; }
    const ab = ev.target.closest('[data-abyss]');
    if (ab) { showAbyss(+ab.dataset.abyss); return; }
    const el = ev.target.closest('[data-uid]');
    if (!el || !G.s) { hideMenu(); return; }
    const uid = el.dataset.uid;
    const acts = G.legal.filter(a => a.uid === uid || a.target === uid);
    if (!acts.length) { hideMenu(); return; }
    if (acts.length === 1 && (acts[0].type === 'choose' || acts[0].type === 'combo' || acts[0].type === 'block')) { act(acts[0]); return; }
    showMenu(ev.clientX, ev.clientY, E.name(G.s, uid), acts);
  });
  function showMenu(x, y, title, acts) {
    const m = $('#menu');
    m.innerHTML = `<h4>${esc(title)}</h4>` + acts.map(a => `<button data-mi="${G.legal.indexOf(a)}">${esc(E.describe(G.s, a))}</button>`).join('');
    m.classList.add('on');
    const w = 260, h = 40 + acts.length * 36;
    m.style.left = Math.min(x, innerWidth - w - 10) + 'px';
    m.style.top = Math.min(y, innerHeight - h - 10) + 'px';
  }
  function hideMenu() { $('#menu').classList.remove('on'); }
  $('#menu').addEventListener('click', ev => { const b = ev.target.closest('[data-mi]'); if (b) act(G.legal[+b.dataset.mi]); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { hideMenu(); closeModal(); } });
  document.addEventListener('click', ev => { if (!ev.target.closest('#menu') && !ev.target.closest('#board')) hideMenu(); });

  function showAbyss(p) {
    const s = G.s, P = s.players[p];
    openModal(`<div class="row-between"><h2>Abismo de ${esc(P.name)} (${P.abyss.length})</h2><button data-close>Cerrar</button></div>
      <div class="grid">${P.abyss.map(u => cardHTML(E.def(s, u), { s, uid: u, cls: 'mini' })).join('') || '<p class="muted">Vacío.</p>'}</div>`);
  }

  $('#btnStart').onclick = () => startGame();
  $('#reveal').onchange = e => { G.reveal = e.target.checked; render(); };
  $('#speed').oninput = e => { G.speed = 1500 - +e.target.value; };
  G.speed = 1500 - +$('#speed').value;
  $('#btnPause').onclick = () => { G.paused = !G.paused; $('#btnPause').textContent = G.paused ? '▶' : '⏸'; if (!G.paused) loopAI(); else clearTimeout(G.timer); };
  $('#btnStep').onclick = () => { clearTimeout(G.timer); aiStep(); if (G.paused) clearTimeout(G.timer); };
  $('#btnUndo').onclick = () => { if (G.mode === 'online' || !G.hist.length) return; clearTimeout(G.timer); G.s = G.hist.pop(); render(); };


  /* ================= ONLINE (net.js) =================
     Las dos pantallas corren el mismo motor con la misma semilla, mazos, cartas y reglas (los manda el anfitrión).
     Después solo viaja «la jugada número i de E.legal()» y una huella del estado para detectar desincronías;
     si aparece una, el anfitrión manda su estado completo y el invitado lo adopta. */
  const PROTO = 1;
  G.me = 0; G.n = 0; G.net = null; G.oppName = ''; G.guest = null;
  function stateHash(s) {
    const l = s.log; s.log = null;
    const j = JSON.stringify(s);
    s.log = l;
    let h = 2166136261;
    for (let i = 0; i < j.length; i++) { h ^= j.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  const netStatus = (html, kind) => { const el = $('#netStatus'); el.innerHTML = html; el.className = 'netstatus ' + (kind || ''); };
  const myNick = () => ($('#nick').value.trim() || 'Jugador').slice(0, 16);
  const deckIds = d => new Set([d.leader, ...Object.keys(d.cards)]);
  function myDeck() {
    const d = clone(app.decks.find(x => x.id === $('#deckA').value) || app.decks[0]);
    return { nick: myNick(), deck: d, cards: clone(app.cards) };
  }
  function roomUI(inRoom) {
    $('#btnHost').hidden = inRoom; $('#btnJoin').hidden = inRoom; $('#btnLeave').hidden = !inRoom;
    $('#joinCode').closest('label').style.display = inRoom ? 'none' : '';
    $('#orJoin').hidden = inRoom;
  }

  function startOnline(setup, me, state, n) {
    clearTimeout(G.timer); hideMenu();
    E.setDB(setup.cards);
    G.mode = 'online'; G.me = me; G.seats = me === 0 ? ['human', 'remote'] : ['remote', 'human'];
    G.net = setup; G.oppName = setup.nicks[1 - me]; G.n = n || 0; G.flipAt = [0, 0]; G.hist = []; G.paused = false;
    if (state) G.s = state;
    else {
      G.s = E.newGame({ deckA: setup.deckA, deckB: setup.deckB, rules: setup.rules, seed: setup.seed, first: setup.first });
      G.s.log.unshift({ t: 0, p: null, msg: `Online · ${setup.nicks[0]} (${setup.deckA.name}) vs ${setup.nicks[1]} (${setup.deckB.name})` });
    }
    if (HC.Sound) HC.Sound.reset(G.s);
    netStatus(`Jugando contra <b>${esc(G.oppName)}</b> · sala ${esc(HC.Net.code)}`, 'ok');
    render();
  }

  function hostStart() {
    const g = G.guest;
    if (!g || !HC.Net.connected) return netStatus('Tu amigo no está conectado.', 'bad');
    const mine = myDeck();
    // cartas: las tuyas, más las de tu amigo que no tengas; si él editó una carta de su mazo, se usa su versión
    const cards = new Map(mine.cards.map(c => [c.id, c]));
    const hostIds = deckIds(mine.deck), guestIds = deckIds(g.deck);
    for (const c of g.cards || []) if (!cards.has(c.id) || (guestIds.has(c.id) && !hostIds.has(c.id))) cards.set(c.id, c);
    const fs = $('#firstSel').value;
    // se limpia igual que lo recibe el invitado, para que las dos copias de la partida sean idénticas
    const setup = cleanPeer({
      seed: (Math.random() * 1e9) | 0, first: fs === 'r' ? null : +fs,
      deckA: mine.deck, deckB: g.deck, rules: clone(app.rules), cards: [...cards.values()], nicks: [mine.nick, g.nick],
    });
    HC.Net.send({ t: 'start', v: PROTO, setup });
    startOnline(setup, 0);
  }

  function askRematch() {
    if (HC.Net.role === 'host') return hostStart();
    if (!HC.Net.send(Object.assign({ t: 'rematch' }, myDeck()))) return netStatus('Se cortó la conexión con el anfitrión.', 'bad');
    netStatus('Revancha pedida. Esperando al anfitrión…', 'wait');
  }

  function sendSync() {
    if (!G.net || !G.s) return;
    const s = E.cloneFull(G.s);
    s.log = s.log.slice(-200);   // el registro no afecta a las reglas; se manda solo lo reciente
    HC.Net.send({ t: 'sync', setup: G.net, s, n: G.n });
  }
  function desync() {
    if (HC.Net.role === 'host') sendSync(); else HC.Net.send({ t: 'sync?' });
  }

  function onRemoteAct(m) {
    const s = G.s;
    if (G.mode !== 'online' || !s) return;
    if (m.n !== G.n + 1 || !isRemote(E.decider(s))) return desync();
    const a = E.legal(s)[m.i];
    if (!a) return desync();
    hideMenu();
    E.apply(s, a); G.n++;
    if (m.h !== stateHash(s)) return desync();
    render();
  }

  // Todo lo que llega del otro jugador (cartas, mazos, estado) se limpia antes de usarlo: la pantalla arma HTML
  // con esos textos, así que se quitan los caracteres que permitirían colar etiquetas o atributos.
  function cleanPeer(x, depth = 0) {
    if (depth > 40) return null;
    if (typeof x === 'string') return x.slice(0, 2000).replace(/[<>"`\\]/g, '').replace(/'/g, '’');
    if (typeof x === 'number') return Number.isFinite(x) ? x : 0;
    if (typeof x === 'boolean' || x == null) return x;
    if (Array.isArray(x)) return x.slice(0, 5000).map(v => cleanPeer(v, depth + 1));
    if (typeof x === 'object') {
      const o = {};
      for (const k of Object.keys(x)) {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        o[cleanPeer(k, depth + 1)] = cleanPeer(x[k], depth + 1);
      }
      return o;
    }
    return null;
  }

  function onMsg(m) {
    if (!m || typeof m !== 'object') return;
    m = cleanPeer(m);
    if (m.v && m.v !== PROTO) return netStatus('Tu amigo tiene otra versión del simulador. Usen la misma.', 'bad');
    switch (m.t) {
      case 'act': return onRemoteAct(m);
      case 'hello':   // invitado → anfitrión
        if (HC.Net.role !== 'host') return;
        G.guest = m;
        // si hay una partida a medias (se cortó o recargó la página) se le devuelve tal cual
        if (G.mode === 'online' && G.s && G.s.phase !== 'over') { sendSync(); netStatus(`<b>${esc(m.nick)}</b> volvió a la partida.`, 'ok'); }
        else hostStart();
        return;
      case 'rematch':
        if (HC.Net.role !== 'host') return;
        G.guest = Object.assign(G.guest || {}, m);
        return hostStart();
      // solo el anfitrión reparte o manda el estado completo; si un invitado lo intenta, se ignora
      case 'start': if (HC.Net.role === 'guest') startOnline(m.setup, 1); return;
      case 'sync': if (HC.Net.role === 'guest') startOnline(m.setup, 1, m.s, m.n); return;
      case 'sync?': if (HC.Net.role === 'host') sendSync(); return;
      case 'bye': netStatus(`${esc(G.oppName || 'Tu amigo')} salió de la sala.`, 'bad'); return;
    }
  }

  function netEvent(ev) {
    const Net = HC.Net;
    if (ev.type === 'open') {
      netStatus(`Sala <b class="code">${ev.code}</b> <button id="btnCopy" title="Copiar código">Copiar</button> pásale este código a tu amigo. Esperando…`, 'wait');
      const cp = $('#btnCopy');
      if (cp) cp.onclick = () => { try { navigator.clipboard.writeText(ev.code); cp.textContent = '¡Copiado!'; } catch (e) { /* sin portapapeles */ } };
    } else if (ev.type === 'conn') {
      if (Net.role === 'guest') {
        const resume = G.mode === 'online' && G.s && G.s.phase !== 'over';
        Net.send(Object.assign({ t: 'hello', v: PROTO, resume }, myDeck()));
        netStatus('Conectado. Esperando que el anfitrión reparta…', 'wait');
      } else netStatus('Tu amigo se conectó. Repartiendo…', 'ok');
    } else if (ev.type === 'close') {
      if (Net.role === 'guest') {
        netStatus('Se cortó la conexión. <button id="btnRe">Reconectar</button>', 'bad');
        const code = Net.code;
        $('#btnRe').onclick = () => { netStatus('Reconectando…', 'wait'); Net.join(code, netEvent); };
      } else netStatus(`${esc(G.oppName || 'Tu amigo')} se desconectó. La sala sigue abierta: puede volver con el mismo código.`, 'bad');
    } else if (ev.type === 'error') {
      netStatus(Net.errorText(ev.err), 'bad');
      if (Net.role === 'guest' && !Net.connected) roomUI(false);
    } else if (ev.type === 'msg') onMsg(ev.data);
  }

  function leaveRoom() {
    HC.Net.send({ t: 'bye' });
    HC.Net.close();
    G.guest = null; roomUI(false); netStatus('');
    if (G.mode === 'online') {
      clearTimeout(G.timer); G.s = null; G.mode = 'ai'; E.setDB(app.cards);
      $('#board').innerHTML = '<div class="empty-board">Saliste de la sala. Crea otra o únete con un código.</div>';
    }
  }

  function syncModeUI() {
    const on = $('#mode').value === 'online';
    $('#onlineBar').hidden = !on;
    for (const id of ['btnStart', 'btnPause', 'btnStep', 'btnUndo']) $('#' + id).style.display = on ? 'none' : '';
    for (const id of ['deckB', 'seed', 'reveal', 'speed']) $('#' + id).closest('label').style.display = on ? 'none' : '';
    $('#deckA').closest('label').firstChild.textContent = on ? 'Tu mazo' : 'Jugador 1 (abajo)';
  }
  $('#mode').addEventListener('change', syncModeUI);
  $('#nick').value = store.get('nick', '');
  $('#nick').onchange = () => store.set('nick', $('#nick').value.trim());
  $('#btnHost').onclick = () => { roomUI(true); netStatus('Creando sala…', 'wait'); HC.Net.host(netEvent); };
  $('#btnJoin').onclick = () => {
    const code = $('#joinCode').value.trim();
    if (code.length < 5) return netStatus('Escribe el código de 5 letras que te pasó tu amigo.', 'bad');
    roomUI(true); netStatus('Conectando…', 'wait'); HC.Net.join(code, netEvent);
  };
  $('#joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnJoin').click(); });
  $('#btnLeave').onclick = () => leaveRoom();
  window.addEventListener('beforeunload', () => { if (HC.Net.role) HC.Net.send({ t: 'bye' }); });
  syncModeUI();
  HC.debug = { G, act, stateHash };   // para pruebas automáticas (escenarios/online-test.mjs)

  /* vista previa grande al pasar el ratón */
  document.addEventListener('mouseover', ev => {
    const el = ev.target.closest('[data-pv]');
    const pv = $('#preview');
    if (!el) { pv.classList.remove('on'); return; }
    const [k, v] = el.dataset.pv.split(':');
    let html = '';
    if (k === 'd') html = cardHTML(E.DB[v] || app.cards.find(c => c.id === v), { nopv: true });
    else if (G.s && G.s.cards[v]) {
      const s = G.s, c = s.cards[v];
      const d = c.zone === 'leader' ? E.leaderFace(s, c.owner) : E.def(s, v);
      html = cardHTML(d, { s, uid: v, nopv: true });
      const extra = [];
      if (c.zone === 'leader' && d.awake === undefined && E.DB[c.id].awake) extra.push(`<b>Despierto:</b> ${esc(E.DB[c.id].awake.name)}`);
      if (c.zone === 'leader' && !s.players[c.owner].awake && E.DB[c.id].awake) extra.push(`<b>Al Despertar:</b> ${esc(E.DB[c.id].awake.name)} — ⚔${E.DB[c.id].awake.atk}. ${esc(HC.cardText(Object.assign({}, E.DB[c.id], E.DB[c.id].awake)))}`);
      if (c.dmg) extra.push(`Daño acumulado: <b>${c.dmg}</b> / ${E.vit(s, v)}`);
      if (c.zone === 'field' && c.entered === s.turn && !E.hasKw(s, v, 'embestida') && s.rules.summoningSickness) extra.push('Recién jugado: no puede atacar este turno.');
      if (extra.length) html += `<div class="extra">${extra.join('<br>')}</div>`;
    }
    pv.innerHTML = html;
    pv.classList.toggle('on', !!html);
  });

  /* ================= SIMULACIÓN ================= */
  const SIM = { run: false };
  $('#btnSim').onclick = () => {
    if (SIM.run) return;
    const mode = $('#simMode').value, n = Math.max(2, +$('#simN').value || 40);
    if (mode === 'pair' && $('#simA').value === $('#simB').value) { /* espejo permitido */ }
    const plan = HC.Sim.plan(app.decks, mode, n, $('#simA').value, $('#simB').value);
    const st = HC.Sim.newStats(plan);
    const seed = (Math.random() * 1e9) | 0;
    let i = 0, lastDraw = 0;
    SIM.run = true;
    const t0 = performance.now();
    const rules = Object.assign({}, app.rules);
    const tick = () => {
      const t = performance.now();
      while (i < plan.tasks.length && performance.now() - t < 45) { HC.Sim.record(st, plan, plan.tasks[i], HC.Sim.runTask(plan, plan.tasks[i], rules, seed)); i++; }
      $('#simBar').style.width = (100 * i / plan.tasks.length) + '%';
      const el = (performance.now() - t0) / 1000;
      $('#simInfo').textContent = `${i} / ${plan.tasks.length} partidas · ${el.toFixed(1)} s · faltan ~${Math.ceil(el / Math.max(1, i) * (plan.tasks.length - i))} s`;
      if (performance.now() - lastDraw > 1200 || i >= plan.tasks.length || !SIM.run) { renderSim(st, plan, rules); lastDraw = performance.now(); }
      if (i < plan.tasks.length && SIM.run) setTimeout(tick, 0);
      else { SIM.run = false; $('#simInfo').textContent += ' · terminado.'; }
    };
    tick();
  };
  $('#btnSimStop').onclick = () => { SIM.run = false; };

  const pct = (a, b) => (b ? Math.round(100 * a / b) : 0);
  const heat = v => { const x = Math.max(0, Math.min(1, (v - 20) / 60)); return `hsl(${Math.round(x * 120)}, 55%, 58%)`; };

  function renderSim(st, plan, rules) {
    const out = $('#simOut');
    if (!st.games) { out.innerHTML = ''; return; }
    const changed = Object.keys(HC.DEFAULT_RULES).filter(k => rules[k] !== HC.DEFAULT_RULES[k]);
    const rounds = st.turns / st.games / 2;
    const fw = pct(st.firstWins, st.decided);
    const deckout = (st.reasons['mazo vacío'] || 0) / st.games * 100;
    const kpis = `<div class="kpis">
      <div class="kpi"><b>${st.games}</b><span>partidas simuladas</span></div>
      <div class="kpi"><b>${fw}%</b><span>victorias del Primer Jugador</span></div>
      <div class="kpi"><b>${rounds.toFixed(1)}</b><span>rondas por partida (turnos de cada jugador)</span></div>
      <div class="kpi"><b>${(st.combos / st.games).toFixed(1)}</b><span>cartas enviadas a Combo por partida</span></div>
      <div class="kpi"><b>${deckout.toFixed(1)}%</b><span>terminan por mazo vacío</span></div></div>`;
    // hallazgos automáticos
    const f = [];
    if (fw >= 56) f.push(`<span class="warn">Ir primero da ventaja (${fw}%).</span> Prueba quitar el robo del Segundo Jugador o subir sus Rupias extra.`);
    else if (fw <= 44) f.push(`<span class="warn">Ir segundo da ventaja (el Primer Jugador gana ${fw}%).</span> Prueba bajar "Rupias extra del Segundo Jugador" a 0 o dejar que el Primer Jugador robe.`);
    else f.push(`<span class="good">Primer/segundo jugador equilibrado (${fw}%).</span>`);
    if (rounds < 7) f.push(`<span class="warn">Partidas muy cortas (${rounds.toFixed(1)} rondas):</span> con 10 Rupias como techo, las cartas de coste 5-6 casi no llegan a jugarse.`);
    if (rounds > 15) f.push(`<span class="warn">Partidas largas (${rounds.toFixed(1)} rondas).</span>`);
    if (deckout > 5) f.push(`<span class="warn">${deckout.toFixed(0)}% de partidas acaban por mazo vacío.</span>`);
    const decks = Object.entries(st.decks).map(([id, d]) => ({ id, ...d, wr: pct(d.wins, d.games) })).sort((a, b) => b.wr - a.wr);
    for (const d of decks) {
      if (d.games >= 20 && d.wr >= 60) f.push(`<span class="warn">${esc(d.name)} domina (${d.wr}%).</span>`);
      if (d.games >= 20 && d.wr <= 40) f.push(`<span class="warn">${esc(d.name)} va por detrás (${d.wr}%).</span>`);
    }
    let matrix = '';
    if (plan.jobs.length > 1) {
      const ids = decks.map(d => d.id);
      const cell = (a, b) => {
        if (a === b) return '<td class="muted" style="text-align:center">—</td>';
        const pr = st.pairs.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a));
        if (!pr || !pr.games) return '<td></td>';
        const w = pr.a === a ? pr.winsA : pr.winsB;
        const v = pct(w, pr.games);
        return `<td class="cell" style="background:${heat(v)}" title="${pr.games} partidas">${v}%</td>`;
      };
      matrix = `<div class="panel"><h3>Matriz de enfrentamientos</h3><p class="muted">% de victorias del mazo de la fila contra el de la columna. Verde = favorable.</p>
        <table class="matrix"><tr><th></th>${ids.map(i => `<th>${esc(st.decks[i].name.split('·')[0])}</th>`).join('')}<th>Total</th></tr>
        ${ids.map(a => `<tr><th>${esc(st.decks[a].name)}</th>${ids.map(b => cell(a, b)).join('')}<td class="cell" style="background:${heat(pct(st.decks[a].wins, st.decks[a].games))}">${pct(st.decks[a].wins, st.decks[a].games)}%</td></tr>`).join('')}</table></div>`;
    } else {
      const pr = st.pairs[0];
      matrix = `<div class="panel"><h3>${esc(pr.aName)} vs ${esc(pr.bName)}</h3><table>
        <tr><th>Mazo</th><th class="num">Victorias</th><th class="num">%</th></tr>
        <tr><td>${esc(pr.aName)}</td><td class="num">${pr.winsA}</td><td class="num">${pct(pr.winsA, pr.games)}%</td></tr>
        <tr><td>${esc(pr.bName)}</td><td class="num">${pr.winsB}</td><td class="num">${pct(pr.winsB, pr.games)}%</td></tr>
        <tr><td>Empates</td><td class="num">${pr.draws}</td><td class="num">${pct(pr.draws, pr.games)}%</td></tr></table></div>`;
    }
    const hk = Object.keys(st.turnHist).map(Number).sort((a, b) => a - b);
    const hmax = Math.max(...Object.values(st.turnHist));
    const hist = hk.length ? `<div class="panel"><h3>Duración (rondas)</h3><div class="hist">${hk.map(k => `<div style="height:${100 * st.turnHist[k] / hmax}%" title="${st.turnHist[k]} partidas"><span>${k}</span></div>`).join('')}</div><div style="height:16px"></div></div>` : '';
    const minG = Math.max(5, Math.round(st.games / 30));
    const cards = Object.entries(st.cards).filter(([, c]) => c.games >= minG)
      .map(([id, c]) => ({ id, d: E.DB[id] || { name: id, colors: [] }, g: c.games, wr: pct(c.wins, c.games), cp: c.copies / c.games }));
    const sortKey = SIM.sort || 'wr';
    cards.sort((a, b) => (sortKey === 'name' ? a.d.name.localeCompare(b.d.name) : b[sortKey] - a[sortKey]));
    const ctab = `<div class="panel"><h3>Rendimiento por carta</h3><p class="muted">Cartas jugadas en al menos ${minG} partidas. "% victoria" = cuántas partidas ganó quien la jugó (cuidado: las cartas caras salen más en partidas que ya iban bien).</p>
      <table id="cardTable"><tr><th data-sort="name">Carta</th><th>Tipo</th><th class="num" data-sort="g">Partidas</th><th class="num" data-sort="cp">Copias/partida</th><th class="num" data-sort="wr">% victoria</th><th></th></tr>
      ${cards.map(c => `<tr data-pv="d:${esc(c.id)}"><td><span class="tag" style="color:${(HC.COLORS[c.d.colors[0]] || {}).hex}">${esc((HC.COLORS[c.d.colors[0]] || {}).name || '')}</span>${esc(c.d.name)}</td><td>${esc(HC.TYPE_NAMES[c.d.type] || '')}</td><td class="num">${c.g}</td><td class="num">${c.cp.toFixed(2)}</td><td class="num">${c.wr}%</td><td><span class="bar" style="width:${c.wr}px;background:${heat(c.wr)}"></span></td></tr>`).join('')}</table></div>`;
    out.innerHTML = `<div class="panel"><h2>Resultados</h2><p class="muted">Reglas: ${changed.length ? changed.map(k => `<b>${k}</b> = ${rules[k]}`).join(', ') : 'Manual v2.0 sin cambios'}</p>${kpis}
      <h3>Hallazgos automáticos</h3><ul>${f.map(x => `<li>${x}</li>`).join('')}</ul></div>${matrix}${hist}${ctab}`;
    $$('#cardTable th[data-sort]').forEach(th => th.onclick = () => { SIM.sort = th.dataset.sort; renderSim(st, plan, rules); });
  }

  /* ================= CARTAS ================= */
  const CF = { q: '', type: '', colors: new Set() };
  $('#cardType').innerHTML += Object.entries(HC.TYPE_NAMES).filter(([k]) => k !== 'rupia').map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('#colorChips').innerHTML = Object.entries(HC.COLORS).map(([k, c]) => `<span class="chip" data-col="${k}" style="color:${c.hex}">${c.name}</span>`).join('');
  $('#colorChips').onclick = e => { const c = e.target.closest('[data-col]'); if (!c) return; CF.colors.has(c.dataset.col) ? CF.colors.delete(c.dataset.col) : CF.colors.add(c.dataset.col); c.classList.toggle('on'); renderGrid(); };
  $('#cardSearch').oninput = e => { CF.q = e.target.value.toLowerCase(); renderGrid(); };
  $('#cardType').onchange = e => { CF.type = e.target.value; renderGrid(); };

  const TYPE_ORDER = { lider: 0, aliado: 1, equipo: 2, evento: 3, santuario: 4 };
  function renderGrid() {
    const list = app.cards.filter(d => (!CF.type || d.type === CF.type)
      && (!CF.colors.size || (d.colors || []).some(c => CF.colors.has(c)))
      && (!CF.q || (d.name + ' ' + HC.cardText(d)).toLowerCase().includes(CF.q)))
      .sort((a, b) => (TYPE_ORDER[a.type] - TYPE_ORDER[b.type]) || ((a.colors || [])[0] || '').localeCompare((b.colors || [])[0] || '') || (a.cost || 0) - (b.cost || 0));
    $('#cardGrid').innerHTML = list.map(d => cardHTML(d, { defattr: true })).join('') || '<p class="muted">Ninguna carta coincide.</p>';
  }
  $('#cardGrid').onclick = e => { const c = e.target.closest('[data-def]'); if (c) openEditor(c.dataset.def); };

  const DSL_REF = `<details><summary><b>Referencia rápida del formato</b></summary><div class="ref">
    <p><b>Tipos</b>: <code>lider</code> <code>aliado</code> <code>equipo</code> <code>evento</code> <code>santuario</code> · <b>colores</b>: ${Object.keys(HC.COLORS).map(c => `<code>${c}</code>`).join(' ')}</p>
    <p><b>Aliado</b>: <code>cost atk vit combo kw:["embestida","bloqueador"] impacto:2 pips:["rojo","rojo"]</code> y disparadores <code>onPlay onAttack onDestroyed</code>.</p>
    <p><b>Equipo</b>: <code>bonusAtk bonusVit equipTo:"any|ally|leader" grants:{kw:[], impacto:2, onAttack:{…}}</code></p>
    <p><b>Evento</b>: <code>speed:"principal|respuesta" when:"attacking|defending" effect:{…}</code> · oculto: <code>oculto:1 disparo:"enemyAttack|enemyAllyAttack|leaderAttacked|allyAttacked|myAttack|wouldDie"</code></p>
    <p><b>Santuario</b>: <code>counters:2 activate:{effect:{…}}</code> · <b>Líder</b>: <code>atk lives activate:{rupees:1, effect} onAttack aura:{allyAtk:1, cond:"equipped"} awake:{name, atk, …}</code></p>
    <p><b>Efecto</b> <code>{do, n, target, filter, then}</code>. <code>do</code>: <code>draw heal damage destroy exhaust bounce buffAtk buffVit battleAtk shield battleImpact gainLives readyRupee rampRupee if</code>.
    <code>heal</code> admite <code>vitTurn</code> y <code>atkIfAttacking</code>. <code>if</code>: <code>{do:"if", cond:"hasHidden|controlsEquip|selfEquipped", then:{…}}</code>.</p>
    <p><b>target</b>: <code>self ownAlly ownAllyEquipped ownChar enemyAlly enemyAllyExhausted enemyAllyActive allOwnAllies allEnemyAllies battleAttacker battleDefender</code> · <b>filter</b>: <code>{maxAtk, maxVit, damaged}</code>.
    Varios efectos = lista <code>[{…},{…}]</code>. <code>text</code> reemplaza el texto automático (solo visual).</p></div></details>`;

  function openEditor(id, draft) {
    const d = draft || app.cards.find(c => c.id === id);
    const isNew = !!draft;
    openModal(`<div class="row-between"><h2>${isNew ? 'Nueva carta' : 'Editar carta'}</h2><button data-close>Cerrar</button></div>
      <div class="editor"><div><textarea id="edJson" spellcheck="false">${esc(JSON.stringify(d, null, 2))}</textarea><div class="err" id="edErr"></div>
        <div class="btns"><button class="primary" id="edSave">Guardar</button>${isNew ? '' : '<button id="edDup">Duplicar</button><button class="danger" id="edDel">Eliminar</button>'}</div>
        ${DSL_REF}</div><div id="edPrev" class="bigcard"></div></div>`);
    const upd = () => {
      try { const x = JSON.parse($('#edJson').value); $('#edPrev').innerHTML = cardHTML(x, { nopv: true }); $('#edErr').textContent = ''; }
      catch (e) { $('#edErr').textContent = 'JSON no válido: ' + e.message; }
    };
    $('#edJson').oninput = upd; upd();
    $('#edSave').onclick = () => {
      let x;
      try { x = JSON.parse($('#edJson').value); } catch (e) { $('#edErr').textContent = 'JSON no válido: ' + e.message; return; }
      if (!x.id || !x.name || !TYPE_ORDER.hasOwnProperty(x.type)) { $('#edErr').textContent = 'Faltan id, name o un type válido.'; return; }
      if (!Array.isArray(x.colors) || !x.colors.every(c => HC.COLORS[c])) { $('#edErr').textContent = 'colors debe ser una lista de colores válidos.'; return; }
      const clash = app.cards.find(c => c.id === x.id && c.id !== (isNew ? null : id));
      if (clash) { $('#edErr').textContent = `Ya existe una carta con id "${x.id}".`; return; }
      if (isNew) app.cards.push(x);
      else {
        app.cards[app.cards.findIndex(c => c.id === id)] = x;
        if (x.id !== id) for (const dk of app.decks) { if (dk.cards[id]) { dk.cards[x.id] = dk.cards[id]; delete dk.cards[id]; } if (dk.leader === id) dk.leader = x.id; }
        saveDecks();
      }
      saveCards(); closeModal(); renderGrid(); renderDeckEditor();
    };
    if (!isNew) {
      $('#edDup').onclick = () => { const x = clone(d); x.id = d.id + '_copia'; x.name = d.name + ' (copia)'; openEditor(null, x); };
      $('#edDel').onclick = () => {
        const used = app.decks.filter(dk => dk.cards[id] || dk.leader === id).map(dk => dk.name);
        if (!confirm(`¿Eliminar "${d.name}"?${used.length ? '\nSe quitará de: ' + used.join(', ') : ''}`)) return;
        app.cards = app.cards.filter(c => c.id !== id);
        for (const dk of app.decks) delete dk.cards[id];
        saveCards(); saveDecks(); closeModal(); renderGrid(); renderDeckEditor();
      };
    }
  }
  $('#btnNewCard').onclick = () => openEditor(null, { id: 'nueva_' + Date.now().toString(36), name: 'Nueva carta', type: 'aliado', colors: ['verde'], cost: 2, atk: 2, vit: 2, combo: 1, kw: [], onPlay: { do: 'draw', n: 1 } });
  $('#btnExport').onclick = () => {
    const blob = new Blob([JSON.stringify({ format: 'hyrule-chronicles-sim', version: 1, cards: app.cards, decks: app.decks, rules: app.rules }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'hyrule-chronicles-set.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('#fileImport').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const x = JSON.parse(r.result);
        const cards = Array.isArray(x) ? x : x.cards;
        if (!Array.isArray(cards) || !cards.every(c => c.id && c.type)) throw new Error('no contiene una lista "cards" válida');
        app.cards = cards; saveCards();
        if (Array.isArray(x.decks)) { app.decks = x.decks; saveDecks(); }
        if (x.rules) { app.rules = Object.assign({}, HC.DEFAULT_RULES, x.rules); saveRules(); }
        renderGrid(); renderDeckEditor(); alert(`Importadas ${cards.length} cartas${x.decks ? ` y ${x.decks.length} mazos` : ''}.`);
      } catch (err) { alert('No se pudo importar: ' + err.message); }
      e.target.value = '';
    };
    r.readAsText(f);
  };
  $('#btnResetCards').onclick = () => {
    if (!confirm('¿Restaurar las cartas y mazos del set de prueba? Perderás tus cambios (exporta antes si quieres guardarlos).')) return;
    app.cards = clone(HC.DEFAULT_CARDS); app.decks = clone(HC.DEFAULT_DECKS); saveCards(); saveDecks(); renderGrid(); renderDeckEditor();
  };

  /* ================= MAZOS ================= */
  function deckProblems(dk) {
    if (!dk) return ['mazo inexistente'];
    const R = app.rules, out = [];
    const ld = app.cards.find(c => c.id === dk.leader);
    if (!ld || ld.type !== 'lider') { out.push(`${dk.name}: Líder no válido`); return out; }
    const total = Object.values(dk.cards).reduce((a, b) => a + b, 0);
    if (total !== R.deckSize) out.push(`${dk.name}: ${total}/${R.deckSize} cartas`);
    const rt = Object.values(dk.rupees).reduce((a, b) => a + b, 0);
    if (rt !== R.rupeeDeckSize) out.push(`${dk.name}: ${rt}/${R.rupeeDeckSize} Rupias`);
    for (const id in dk.cards) {
      const d = app.cards.find(c => c.id === id);
      if (!d) { out.push(`${dk.name}: falta la carta "${id}"`); continue; }
      if (dk.cards[id] > R.maxCopies) out.push(`${d.name} ×${dk.cards[id]} (máx. ${R.maxCopies})`);
      if (!(d.colors || []).some(c => ld.colors.includes(c))) out.push(`${d.name} no comparte color con el Líder`);
    }
    for (const c in dk.rupees) if (dk.rupees[c] && !ld.colors.includes(c)) out.push(`Rupias ${c} no permitidas`);
    return out;
  }
  function currentDeck() { return app.decks.find(d => d.id === $('#deckSel').value) || app.decks[0]; }
  function renderDeckEditor() {
    const dk = currentDeck(), box = $('#deckEditor');
    if (!dk) { box.innerHTML = '<p class="muted">No hay mazos.</p>'; return; }
    const leaders = app.cards.filter(c => c.type === 'lider');
    const ld = app.cards.find(c => c.id === dk.leader) || leaders[0];
    const total = Object.values(dk.cards).reduce((a, b) => a + b, 0);
    const probs = deckProblems(dk);
    const pool = app.cards.filter(c => c.type !== 'lider' && ld && (c.colors || []).some(x => ld.colors.includes(x)))
      .sort((a, b) => (TYPE_ORDER[a.type] - TYPE_ORDER[b.type]) || (a.cost || 0) - (b.cost || 0) || a.name.localeCompare(b.name));
    const stray = Object.keys(dk.cards).filter(id => !pool.some(c => c.id === id));
    const curve = {};
    for (const id in dk.cards) { const d = app.cards.find(c => c.id === id); if (d) curve[Math.min(6, d.cost || 0)] = (curve[Math.min(6, d.cost || 0)] || 0) + dk.cards[id]; }
    box.innerHTML = `<div class="deckmeta">
        <label>Nombre<input id="dkName" value="${esc(dk.name)}"></label>
        <label>Líder<select id="dkLeader">${leaders.map(l => `<option value="${l.id}" ${l.id === dk.leader ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>
        ${ld ? ld.colors.map(c => `<label>Rupias ${HC.COLORS[c].name}<input type="number" min="0" max="15" data-rup="${c}" value="${dk.rupees[c] || 0}"></label>`).join('') : ''}
        <div class="muted" style="padding-bottom:6px">Curva: ${[0, 1, 2, 3, 4, 5, 6].map(k => `${k === 6 ? '6+' : k}:<b>${curve[k] || 0}</b>`).join(' · ')}</div>
      </div>
      <div class="valid">${probs.length ? `<span class="warn">⚠ ${esc(probs.join(' · '))}</span>` : `<span class="good">✓ Mazo válido · ${total} cartas</span>`}</div>
      <div class="decklist">${pool.map(c => row(c, dk.cards[c.id] || 0)).join('')}${stray.map(id => row(app.cards.find(c => c.id === id) || { id, name: id + ' (no existe)', colors: [] }, dk.cards[id], true)).join('')}</div>`;
    function row(c, q, bad) {
      return `<div class="dl ${q ? '' : 'zero'}" data-pv="d:${esc(c.id)}"><span class="sw" style="background:${(HC.COLORS[(c.colors || [])[0]] || {}).hex || '#555'}"></span>
        <span class="n">${esc(c.name)}${bad ? ' <span class="warn">✕ color</span>' : ''}<small>${esc(HC.TYPE_NAMES[c.type] || '')} · coste ${c.cost != null ? c.cost : '-'} · combo +${c.combo || 0}</small></span>
        <button data-dq="${esc(c.id)}" data-d="-1">−</button><span class="q">${q}</span><button data-dq="${esc(c.id)}" data-d="1">+</button></div>`;
    }
    $('#dkName').onchange = e => { dk.name = e.target.value || dk.name; saveDecks(); };
    $('#dkLeader').onchange = e => { dk.leader = e.target.value; const l = app.cards.find(c => c.id === dk.leader); const r = {}; const per = Math.floor(app.rules.rupeeDeckSize / l.colors.length); l.colors.forEach((c, i) => r[c] = per + (i === 0 ? app.rules.rupeeDeckSize - per * l.colors.length : 0)); dk.rupees = r; saveDecks(); renderDeckEditor(); };
    $$('[data-rup]', box).forEach(inp => inp.onchange = () => { dk.rupees[inp.dataset.rup] = Math.max(0, +inp.value || 0); saveDecks(); renderDeckEditor(); });
  }
  $('#deckEditor').onclick = e => {
    const b = e.target.closest('[data-dq]'); if (!b) return;
    const dk = currentDeck(), id = b.dataset.dq;
    const q = Math.max(0, (dk.cards[id] || 0) + +b.dataset.d);
    if (q) dk.cards[id] = q; else delete dk.cards[id];
    saveDecks(); renderDeckEditor();
  };
  $('#deckSel').onchange = renderDeckEditor;
  $('#btnNewDeck').onclick = () => {
    const l = app.cards.find(c => c.type === 'lider');
    const dk = { id: 'd_' + Date.now().toString(36), name: 'Mazo nuevo', leader: l.id, rupees: { [l.colors[0]]: app.rules.rupeeDeckSize }, cards: {} };
    app.decks.push(dk); saveDecks(); $('#deckSel').value = dk.id; renderDeckEditor();
  };
  $('#btnDupDeck').onclick = () => { const dk = clone(currentDeck()); dk.id = 'd_' + Date.now().toString(36); dk.name += ' (copia)'; app.decks.push(dk); saveDecks(); $('#deckSel').value = dk.id; renderDeckEditor(); };
  $('#btnDelDeck').onclick = () => { if (app.decks.length < 3) return alert('Necesitas al menos 2 mazos.'); const dk = currentDeck(); if (!confirm(`¿Eliminar el mazo "${dk.name}"?`)) return; app.decks = app.decks.filter(d => d !== dk); saveDecks(); renderDeckEditor(); };

  /* ================= REGLAS ================= */
  function renderRules() {
    $('#presetName').textContent = presetName();
    const groups = {};
    for (const r of HC.RULE_INFO) (groups[r.group] = groups[r.group] || []).push(r);
    $('#rulesForm').innerHTML = Object.entries(groups).map(([g, rs]) => `<div class="rulegroup"><h3>${g}</h3>${rs.map(r => {
      const v = app.rules[r.key], ch = v !== HC.DEFAULT_RULES[r.key];
      const input = r.type === 'bool' ? `<input type="checkbox" data-rule="${r.key}" ${v ? 'checked' : ''}>` : `<input type="number" data-rule="${r.key}" value="${v}" min="${r.min}" max="${r.max}">`;
      return `<div class="rule ${ch ? 'changed' : ''}"><div>${esc(r.label)}${ch ? ` <small>Manual: ${HC.DEFAULT_RULES[r.key] === true ? 'sí' : HC.DEFAULT_RULES[r.key] === false ? 'no' : HC.DEFAULT_RULES[r.key]}</small>` : ''}${r.desc ? `<small>${esc(r.desc)}</small>` : ''}</div>${input}</div>`;
    }).join('')}</div>`).join('');
    $$('[data-rule]').forEach(inp => inp.onchange = () => {
      const k = inp.dataset.rule;
      app.rules[k] = inp.type === 'checkbox' ? inp.checked : +inp.value;
      saveRules(); renderRules();
    });
    $('#notes').innerHTML = `<h2>Análisis del Manual v2.0</h2><p class="muted">Ambigüedades y puntos de equilibrio detectados al programar las reglas y simular miles de partidas. Pulsa "Probar" para aplicar el cambio y simular.</p>` +
      HC.DESIGN_NOTES.map((n, i) => `<div class="note"><b>${esc(n.title)}</b><div>${n.html}</div>${n.try ? `<div class="apply"><button data-try="${i}">Probar: ${esc(n.tryLabel)}</button></div>` : ''}</div>`).join('');
    $$('[data-try]').forEach(b => b.onclick = () => {
      Object.assign(app.rules, HC.DESIGN_NOTES[+b.dataset.try].try); saveRules(); renderRules();
      $('.tabs [data-tab=sim]').click(); $('#simMode').value = 'all'; $('#btnSim').click();
    });
  }
  $('#btnResetRules').onclick = () => { app.rules = Object.assign({}, HC.RULE_PRESETS['Manual v2.0']); saveRules(); renderRules(); };
  $('#btnPresetV21').onclick = () => { app.rules = Object.assign({}, HC.RULE_PRESETS['v2.1']); saveRules(); renderRules(); };
  function presetName() {
    const hit = Object.entries(HC.RULE_PRESETS).find(([, r]) => Object.keys(r).every(k => r[k] === app.rules[k]));
    return hit ? '· ' + hit[0] : '· personalizadas';
  }
  $('#journal').value = store.get('notes', '');
  $('#journal').oninput = e => store.set('notes', e.target.value);

  /* ================= modal ================= */
  function openModal(html) { $('#modalBox').innerHTML = html; $('#modal').classList.add('on'); }
  function closeModal() { $('#modal').classList.remove('on'); }
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });

  /* ================= inicio ================= */
  $('#ver').textContent = HC.VERSION;
  fillDeckSelects();
  $('#simMode').onchange = e => { $('#simA').disabled = $('#simB').disabled = e.target.value === 'all'; };
  $('#simMode').onchange({ target: $('#simMode') });
  HC.UI = { app, G, startGame };
})();
