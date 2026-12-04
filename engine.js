/* Hyrule Chronicles TCG — motor de reglas (Manual v2.0).
   El estado es JSON puro. Dos funciones mandan:  E.legal(s) → jugadas posibles,  E.apply(s, jugada).
   Funciona igual en el navegador y en Node (sim.js). */
var HC = globalThis.HC = globalThis.HC || {};
(function () {
  const E = HC.E = {};
  let DB = {};
  E.DB = DB;

  E.setDB = function (cards) {
    DB = {};
    for (const c of cards) DB[c.id] = c;
    for (const k in HC.COLORS) DB['rupia_' + k] = { id: 'rupia_' + k, name: 'Rupia ' + HC.COLORS[k].name, type: 'rupia', colors: [k] };
    E.DB = DB;
  };

  /* ---------- utilidades ---------- */
  const arr = x => (x == null ? [] : Array.isArray(x) ? x : [x]);
  function rand(s) {
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = s.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(s, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  }
  function log(s, p, msg) { if (s.logOn) s.log.push({ t: s.turn, p, msg }); }
  E.clone = function (s) {
    const log = s.log; s.log = null;
    const c = JSON.parse(JSON.stringify(s));
    s.log = log; c.log = []; c.logOn = false;
    return c;
  };
  E.cloneFull = s => JSON.parse(JSON.stringify(s));

  const def = (s, uid) => DB[s.cards[uid].id];
  E.def = def;
  E.isLeader = (s, uid) => s.cards[uid].zone === 'leader';
  E.leaderFace = function (s, p) {
    const P = s.players[p];
    const d = DB[s.cards[P.leader].id];
    // la cara Despierta ya no "tiene" otra cara Despierta: así la pantalla sabe qué lado mostrar
    return P.awake && d.awake ? Object.assign({}, d, d.awake, { awake: undefined, isAwake: true }) : d;
  };
  E.name = function (s, uid) {
    if (!uid || !s.cards[uid]) return '?';
    const c = s.cards[uid];
    if (c.zone === 'leader') return E.leaderFace(s, c.owner).name;
    return DB[c.id] ? DB[c.id].name : c.id;
  };
  const faceOf = (s, uid) => (E.isLeader(s, uid) ? E.leaderFace(s, s.cards[uid].owner) : def(s, uid));
  const colorOfRupee = (s, uid) => s.cards[uid].id.slice(6);

  /* ---------- estadísticas de personajes ---------- */
  const auraOk = (a, c) => !a.cond || (a.cond === 'equipped' && c.att.length > 0) || (a.cond === 'undamaged' && c.dmg === 0);
  E.atk = function (s, uid) {
    const c = s.cards[uid];
    const f = faceOf(s, uid);
    let v = f.atk || 0;
    if (c.zone !== 'leader') {
      const lf = E.leaderFace(s, c.owner);
      if (lf.aura && lf.aura.allyAtk && auraOk(lf.aura, c)) v += lf.aura.allyAtk;
    }
    for (const a of c.att) v += DB[s.cards[a].id].bonusAtk || 0;
    v += c.tA;
    return Math.max(0, v);
  };
  E.vit = function (s, uid) {
    const c = s.cards[uid];
    if (c.zone === 'leader') return 0;
    let v = def(s, uid).vit || 0;
    const lf = E.leaderFace(s, c.owner);
    if (lf.aura && lf.aura.allyVit && auraOk(lf.aura, c)) v += lf.aura.allyVit;
    for (const a of c.att) v += DB[s.cards[a].id].bonusVit || 0;
    v += c.tV;
    return Math.max(0, v);
  };
  E.hasKw = function (s, uid, k) {
    const c = s.cards[uid];
    if ((faceOf(s, uid).kw || []).includes(k)) return true;
    return c.att.some(a => ((DB[s.cards[a].id].grants || {}).kw || []).includes(k));
  };
  E.impact = function (s, uid) {
    const c = s.cards[uid];
    let v = faceOf(s, uid).impacto || 1;
    for (const a of c.att) v = Math.max(v, (DB[s.cards[a].id].grants || {}).impacto || 1);
    return v;
  };
  E.cardPips = d => d.pips || (d.cost > 0 && d.colors && d.colors.length ? [d.colors.join('|')] : []);

  /* ---------- creación de partida ---------- */
  function mk(s, id, owner, zone) {
    const uid = 'c' + s.nextUid++;
    s.cards[uid] = { uid, id, owner, zone, ex: false, dmg: 0, tA: 0, tV: 0, att: [], on: null, ctr: 0, entered: -1 };
    return uid;
  }

  E.newGame = function (o) {
    const rules = Object.assign({}, HC.DEFAULT_RULES, o.rules || {});
    const s = {
      seed: (o.seed >>> 0) || 1, rules, turn: 0, active: 0, first: 0, phase: 'mulligan', winner: null, reason: '',
      players: [], cards: {}, nextUid: 1, battle: null, pending: [], log: [], logOn: o.log !== false,
      mull: [false, false], stats: { played: [{}, {}], combos: [0, 0], abil: [0, 0] }, actionsThisTurn: 0,
    };
    [o.deckA, o.deckB].forEach((deck, i) => {
      const ld = DB[deck.leader];
      const P = { name: ld ? ld.name : '?', deckName: deck.name, leader: null, lives: 0, awake: false,
        deck: [], hand: [], field: [], hidden: [], rupees: [], rupeeDeck: [], abyss: [], combo: [], sanct: [], turns: 0 };
      s.players.push(P);
      P.leader = mk(s, deck.leader, i, 'leader');
      P.lives = (ld && ld.lives) || (ld && ld.colors.length > 1 ? rules.livesBi : rules.livesMono);
      for (const id in deck.cards) { if (!DB[id]) continue; for (let k = 0; k < deck.cards[id]; k++) P.deck.push(mk(s, id, i, 'deck')); }
      for (const col in deck.rupees) for (let k = 0; k < deck.rupees[col]; k++) P.rupeeDeck.push(mk(s, 'rupia_' + col, i, 'rupeeDeck'));
      shuffle(s, P.deck); shuffle(s, P.rupeeDeck);
    });
    s.first = o.first === 0 || o.first === 1 ? o.first : (rand(s) < 0.5 ? 0 : 1);
    s.active = s.first;
    log(s, null, `Empieza ${s.players[s.first].name} (Primer Jugador).`);
    for (const p of [0, 1]) drawN(s, p, rules.startHand);
    if (!rules.mulligan) startGame(s);
    return s;
  };

  function startGame(s) {
    const second = 1 - s.first;
    for (let k = 0; k < s.rules.secondPlayerBonusRupee; k++) addRupee(s, second, true);
    if (s.rules.secondPlayerBonusRupee) log(s, second, `recibe ${s.rules.secondPlayerBonusRupee} Rupia extra por ser Segundo Jugador.`);
    beginTurn(s, s.first);
  }

  /* ---------- movimiento entre zonas ---------- */
  const ZONES = ['deck', 'hand', 'field', 'hidden', 'rupees', 'rupeeDeck', 'abyss', 'combo', 'sanct'];
  function moveTo(s, uid, zone) {
    const c = s.cards[uid];
    const P = s.players[c.owner];
    if (ZONES.includes(c.zone)) { const i = P[c.zone].indexOf(uid); if (i >= 0) P[c.zone].splice(i, 1); }
    if (c.zone === 'attached' && c.on) { const h = s.cards[c.on]; h.att = h.att.filter(x => x !== uid); c.on = null; }
    c.zone = zone;
    if (ZONES.includes(zone)) P[zone].push(uid);
  }
  function leaveField(s, uid, dest) {
    const c = s.cards[uid];
    for (const a of c.att.slice()) moveTo(s, a, 'abyss');
    c.att = []; c.dmg = 0; c.tA = 0; c.tV = 0; c.ex = false;
    moveTo(s, uid, dest);
  }
  function attach(s, uid, host) {
    moveTo(s, uid, 'attached');
    s.cards[uid].on = host;
    s.cards[host].att.push(uid);
  }
  function drawN(s, p, n) {
    const P = s.players[p];
    for (let i = 0; i < n; i++) {
      if (!P.deck.length) { lose(s, p, 'mazo vacío'); return; }
      moveTo(s, P.deck[P.deck.length - 1], 'hand');
    }
  }
  function addRupee(s, p, active) {
    const P = s.players[p];
    if (!P.rupeeDeck.length || P.rupees.length >= s.rules.maxRupees) return;
    const u = P.rupeeDeck[P.rupeeDeck.length - 1];
    moveTo(s, u, 'rupees');
    s.cards[u].ex = !active;
  }
  function lose(s, p, reason) {
    if (s.phase === 'over') return;
    s.phase = 'over'; s.winner = 1 - p; s.reason = reason; s.battle = null; s.pending = [];
    log(s, null, `🏆 Gana ${s.players[1 - p].name} (${reason}).`);
  }

  /* ---------- turnos ---------- */
  function beginTurn(s, p) {
    const P = s.players[p];
    s.active = p; s.turn++; P.turns++; s.actionsThisTurn = 0; s.phase = 'main';
    if (s.turn > s.rules.maxTurns) { s.phase = 'over'; s.winner = null; s.reason = 'límite de turnos'; log(s, null, 'Empate por límite de turnos.'); return; }
    log(s, p, `— Turno ${s.turn}: ${P.name} —`);
    s.cards[P.leader].ex = false;
    for (const u of P.field) s.cards[u].ex = false;
    for (const u of P.rupees) s.cards[u].ex = false;
    if (!(s.rules.firstPlayerSkipsDraw && p === s.first && P.turns === 1)) drawN(s, p, 1);
    if (s.phase === 'over') return;
    addRupee(s, p, true);
  }
  function doEndTurn(s) {
    const p = s.active;
    log(s, p, 'termina su turno.');
    for (const u in s.cards) { const c = s.cards[u]; c.tA = 0; c.tV = 0; }
    stateCheck(s);
    if (s.phase === 'over') return;
    beginTurn(s, 1 - p);
  }

  /* ---------- pago de Rupias ---------- */
  E.payPlan = function (s, p, cost, pips) {
    const P = s.players[p];
    const avail = P.rupees.filter(u => !s.cards[u].ex);
    if (avail.length < cost) return null;
    pips = (pips || []).slice(0, cost);
    const used = [];
    const assign = i => {
      if (i === pips.length) return true;
      const ok = pips[i].split('|');
      for (const u of avail) {
        if (used.includes(u) || !ok.includes(colorOfRupee(s, u))) continue;
        used.push(u);
        if (assign(i + 1)) return true;
        used.pop();
      }
      return false;
    };
    if (!assign(0)) return null;
    const rest = avail.filter(u => !used.includes(u));
    const cnt = {};
    for (const u of rest) cnt[colorOfRupee(s, u)] = (cnt[colorOfRupee(s, u)] || 0) + 1;
    rest.sort((a, b) => cnt[colorOfRupee(s, b)] - cnt[colorOfRupee(s, a)]);
    return used.concat(rest.slice(0, cost - used.length));
  };
  function pay(s, plan) { for (const u of plan || []) s.cards[u].ex = true; }

  /* ---------- quién decide ---------- */
  E.decider = function (s) {
    if (s.phase === 'over') return null;
    if (s.pending.length) return s.pending[0].player;
    if (s.phase === 'mulligan') return !s.mull[s.first] ? s.first : (!s.mull[1 - s.first] ? 1 - s.first : null);
    if (s.battle) { const st = s.battle.step; return (st === 'block' || st === 'respDef' || st === 'comboDef') ? s.battle.dp : s.battle.ap; }
    return s.active;
  };

  function canAttack(s, uid) {
    const c = s.cards[uid];
    if (c.ex) return false;
    if (c.zone === 'leader') return true;
    if (s.rules.summoningSickness && c.entered === s.turn && !E.hasKw(s, uid, 'embestida')) return false;
    return true;
  }
  E.canAttack = canAttack;

  /* ---------- objetivos ---------- */
  const CHOICE = new Set(['ownAlly', 'ownAllyEquipped', 'ownChar', 'enemyAlly', 'enemyAllyExhausted', 'enemyAllyActive']);
  function targetOptions(s, p, e) {
    const P = s.players[p], O = s.players[1 - p];
    let list;
    switch (e.target) {
      case 'ownAlly': list = P.field; break;
      case 'ownAllyEquipped': list = P.field.filter(u => s.cards[u].att.length); break;
      case 'ownChar': list = [P.leader].concat(P.field); break;
      case 'enemyAlly': list = O.field; break;
      case 'enemyAllyExhausted': list = O.field.filter(u => s.cards[u].ex); break;
      case 'enemyAllyActive': list = O.field.filter(u => !s.cards[u].ex); break;
      default: list = [];
    }
    return filterT(s, list, e.filter);
  }
  function filterT(s, list, f) {
    f = f || {};
    return list.filter(u => (f.maxAtk == null || E.atk(s, u) <= f.maxAtk)
      && (f.maxVit == null || E.vit(s, u) - s.cards[u].dmg <= f.maxVit)
      && (!f.damaged || s.cards[u].dmg > 0));
  }
  function autoTargets(s, p, e, ctx) {
    const P = s.players[p], O = s.players[1 - p], b = s.battle;
    switch (e.target) {
      case 'self': return ctx.self && ['field', 'leader'].includes(s.cards[ctx.self].zone) ? [ctx.self] : [];
      case 'allOwnAllies': return filterT(s, P.field.slice(), e.filter);
      case 'allEnemyAllies': return filterT(s, O.field.slice(), e.filter);
      case 'battleAttacker': return b ? [b.a] : [];
      case 'battleDefender': return b ? [b.t] : [];
      default: return [];
    }
  }
  function effectsUsable(s, p, effs) {
    effs = arr(effs);
    if (!effs.length) return true;
    return effs.some(e => e.do === 'if' || !CHOICE.has(e.target) || targetOptions(s, p, e).length > 0);
  }
  function checkCond(s, p, cond, ctx) {
    const P = s.players[p];
    switch (cond) {
      case 'hasHidden': return P.hidden.length > 0;
      case 'controlsEquip': return [P.leader].concat(P.field).some(u => s.cards[u].att.length);
      case 'selfEquipped': return !!(ctx.self && s.cards[ctx.self].att.length);
      default: return false;
    }
  }

  /* ---------- efectos ---------- */
  function runEffects(s, p, effs, ctx) {
    let q = arr(effs).slice();
    while (q.length) {
      if (s.phase === 'over') return;
      const e = q.shift();
      if (!e) continue;
      if (e.do === 'if') {
        if (checkCond(s, p, e.cond, ctx)) q = arr(e.then).concat(q);
        else if (e.else) q = arr(e.else).concat(q);
        continue;
      }
      if (CHOICE.has(e.target)) {
        const opts = targetOptions(s, p, e);
        if (!opts.length) { log(s, p, `· ${HC.effectText(e)}: no hay objetivo válido.`); continue; }
        if (opts.length === 1) { execOp(s, p, e, opts, ctx); q = arr(e.then).concat(q); continue; }
        s.pending.unshift({ player: p, eff: e, ctx, rest: q, options: opts, src: ctx.src });
        return;
      }
      execOp(s, p, e, autoTargets(s, p, e, ctx), ctx);
      q = arr(e.then).concat(q);
    }
  }
  function heal(s, p, t, e) {
    const c = s.cards[t];
    if (c.zone !== 'field') return;
    const before = c.dmg;
    const h = Math.min(e.n, before);
    c.dmg -= h;
    log(s, p, `· [Curar ${e.n}] a ${E.name(s, t)}: retira ${h} daño.`);
    if (s.rules.vigor && (before === 0 || e.n > before)) { c.tA += s.rules.vigorAtk; log(s, p, `· [Vigor] ${E.name(s, t)} +${s.rules.vigorAtk} ATQ este turno.`); }
    if (e.vitTurn) c.tV += e.vitTurn;
    if (e.atkIfAttacking && s.battle && s.battle.a === t) s.battle.atkB += e.atkIfAttacking;
  }
  function execOp(s, p, e, targets, ctx) {
    const P = s.players[p], b = s.battle;
    switch (e.do) {
      case 'draw': drawN(s, p, e.n || 1); log(s, p, `· roba ${e.n || 1}.`); break;
      case 'heal': for (const t of targets) heal(s, p, t, e); break;
      case 'damage': for (const t of targets) { if (s.cards[t].zone !== 'field') continue; s.cards[t].dmg += e.n; log(s, p, `· ${e.n} de daño a ${E.name(s, t)}.`); } break;
      case 'destroy': for (const t of targets) if (s.cards[t].zone === 'field') destroy(s, t); break;
      case 'exhaust': for (const t of targets) if (s.cards[t].zone === 'field') { s.cards[t].ex = true; log(s, p, `· agota a ${E.name(s, t)}.`); } break;
      case 'bounce': for (const t of targets) if (s.cards[t].zone === 'field') { log(s, p, `· ${E.name(s, t)} vuelve a la mano.`); leaveField(s, t, 'hand'); } break;
      case 'buffAtk': for (const t of targets) { s.cards[t].tA += e.n; log(s, p, `· ${E.name(s, t)} +${e.n} ATQ.`); } break;
      case 'buffVit': for (const t of targets) { s.cards[t].tV += e.n; log(s, p, `· ${E.name(s, t)} +${e.n} VIT.`); } break;
      case 'battleAtk': if (b && b.ap === p) { b.atkB += e.n; log(s, p, `· +${e.n} ATQ en esta batalla.`); } break;
      case 'shield': if (b && b.dp === p) { b.sh += e.n; log(s, p, `· +${e.n} VIT de escudo.`); } break;
      case 'battleImpact': if (b && b.ap === p) { b.imp = Math.max(b.imp, e.n); log(s, p, `· el ataque gana [Impacto ${e.n}].`); } break;
      case 'gainLives': P.lives = Math.min(s.rules.maxLives, P.lives + e.n); log(s, p, `· recupera ${e.n} Vidas (${P.lives}).`); break;
      case 'readyRupee': {
        let k = e.n || 1;
        for (const u of P.rupees) if (k > 0 && s.cards[u].ex && (!e.color || colorOfRupee(s, u) === e.color)) { s.cards[u].ex = false; k--; }
        log(s, p, '· endereza Rupias.'); break;
      }
      case 'rampRupee': for (let i = 0; i < (e.n || 1); i++) addRupee(s, p, false); break;
    }
  }
  function destroy(s, uid) {
    const c = s.cards[uid], d = def(s, uid);
    log(s, c.owner, `✖ ${d.name} es destruido.`);
    leaveField(s, uid, 'abyss');
    if (d.onDestroyed) runEffects(s, c.owner, d.onDestroyed, { src: uid });
  }
  function fairySave(s, p) {
    const P = s.players[p];
    const u = P.hidden.find(h => def(s, h).disparo === 'wouldDie');
    if (!u) return false;
    moveTo(s, u, 'abyss');
    log(s, p, `✨ revela ${def(s, u).name} (Disparo).`);
    return true;
  }

  /* ---------- comprobaciones de estado ---------- */
  function stateCheck(s) {
    let changed = false;
    for (const p of [0, 1]) {
      const P = s.players[p];
      for (const u of P.field.slice()) {
        if (s.cards[u].zone !== 'field') continue;
        const v = E.vit(s, u);
        if (s.cards[u].dmg >= v) {
          if (fairySave(s, p)) { s.cards[u].dmg = Math.min(1, Math.max(0, v - 1)); log(s, p, `· ${E.name(s, u)} se salva con 1 daño.`); }
          else destroy(s, u);
          changed = true;
        }
      }
    }
    for (const p of [0, 1]) {
      const P = s.players[p];
      if (P.lives <= 0) {
        if (fairySave(s, p)) { P.lives = 2; log(s, p, '· el Líder se salva y queda con 2 Vidas.'); changed = true; }
        else { lose(s, p, 'Vidas a 0'); return true; }
      }
    }
    for (const p of [0, 1]) {
      const P = s.players[p];
      const d = DB[s.cards[P.leader].id];
      if (s.rules.autoAwaken && !P.awake && d.awake && P.lives <= s.rules.awakenAt) {
        P.awake = true; changed = true;
        log(s, p, `🌟 [Despertar] ${d.name} se voltea: ${d.awake.name}.`);
      }
    }
    if (s.rules.collapseRule) for (const p of [0, 1]) {
      const P = s.players[p];
      if (!P.field.length && P.hidden.length) {
        for (const u of P.hidden.slice()) moveTo(s, u, 'abyss');
        log(s, p, '💥 Colapso: sin Aliados, la Zona Oculta se destruye.');
        changed = true;
      }
    }
    if (s.battle) {
      const b = s.battle;
      const ok = u => ['field', 'leader'].includes(s.cards[u].zone);
      if (!ok(b.a) || !ok(b.t)) { log(s, null, '· La batalla se cancela.'); endBattle(s); changed = true; }
    }
    return changed;
  }
  function settle(s) {
    for (let g = 0; g < 400; g++) {
      if (s.phase === 'over') return;
      if (stateCheck(s)) continue;
      if (s.phase === 'over') return;
      if (!s.pending.length && s.battle) {
        const acts = E.legal(s);
        if (acts.length === 1 && acts[0].type === 'pass') { applyRaw(s, acts[0]); continue; }
      }
      break;
    }
  }

  /* ---------- combate ---------- */
  const STEPS = ['block', 'respAtt', 'respDef', 'comboAtt', 'comboDef'];
  function declareAttack(s, p, uid, target) {
    const c = s.cards[uid];
    c.ex = true;
    s.battle = { a: uid, t: target, ap: p, dp: 1 - p, step: 'block', atkB: 0, sh: 0, imp: 0, blocked: false, comboN: [0, 0] };
    log(s, p, `⚔ ${E.name(s, uid)} (ATQ ${E.atk(s, uid)}) ataca a ${E.name(s, target)}.`);
    const f = faceOf(s, uid);
    if (f.onAttack) runEffects(s, p, f.onAttack, { src: uid, self: uid });
    for (const a of c.att.slice()) { const g = DB[s.cards[a].id].grants; if (g && g.onAttack) runEffects(s, p, g.onAttack, { src: a, self: uid }); }
  }
  function nextStep(s) {
    const b = s.battle;
    const i = STEPS.indexOf(b.step);
    if (i === STEPS.length - 1) resolveBattle(s);
    else b.step = STEPS[i + 1];
  }
  function resolveBattle(s) {
    const b = s.battle, R = s.rules;
    const atk = E.atk(s, b.a) + b.atkB;
    if (E.isLeader(s, b.t)) {
      const df = R.leaderBaseDefense + b.sh;
      if (atk >= df) {
        const imp = b.imp || E.impact(s, b.a);
        s.players[b.dp].lives -= imp;
        log(s, b.ap, `💔 ATQ ${atk} ≥ ${df}: ${E.name(s, b.t)} pierde ${imp} Vida${imp > 1 ? 's' : ''} (${s.players[b.dp].lives}).`);
      } else log(s, b.dp, `🛡 ATQ ${atk} < ${df}: el ataque no conecta.`);
    } else {
      const T = s.cards[b.t];
      const dmg = Math.max(0, atk - b.sh);
      T.dmg += dmg;
      log(s, b.ap, `· ${E.name(s, b.t)} recibe ${dmg} de daño${b.sh ? ` (escudo ${b.sh})` : ''} → ${T.dmg}/${E.vit(s, b.t)}.`);
      if (!E.isLeader(s, b.a)) {
        const back = E.atk(s, b.t);
        s.cards[b.a].dmg += back;
        log(s, b.dp, `· contraataque: ${E.name(s, b.a)} recibe ${back} → ${s.cards[b.a].dmg}/${E.vit(s, b.a)}.`);
      }
    }
    endBattle(s);
  }
  function endBattle(s) {
    for (const p of [0, 1]) for (const u of s.players[p].combo.slice()) moveTo(s, u, 'abyss');
    s.battle = null;
  }

  /* ---------- jugadas legales ---------- */
  E.legal = function (s) {
    const p = E.decider(s);
    if (p == null) return [];
    const P = s.players[p], O = s.players[1 - p], R = s.rules, acts = [];
    if (s.pending.length) { for (const t of s.pending[0].options) acts.push({ type: 'choose', target: t }); return acts; }
    if (s.phase === 'mulligan') return [{ type: 'keep' }, { type: 'mulligan' }];
    const b = s.battle;
    if (b) {
      if (b.step === 'block') {
        for (const u of P.field) if (!s.cards[u].ex && u !== b.t && E.hasKw(s, u, 'bloqueador')) acts.push({ type: 'block', uid: u });
      } else if (b.step === 'respAtt' || b.step === 'respDef') {
        for (const u of P.hand) {
          const d = def(s, u);
          if (d.type !== 'evento' || d.speed !== 'respuesta') continue;
          if (d.when === 'attacking' && p !== b.ap) continue;
          if (d.when === 'defending' && p !== b.dp) continue;
          if (!E.payPlan(s, p, d.cost, E.cardPips(d)) || !effectsUsable(s, p, d.effect)) continue;
          acts.push({ type: 'play', uid: u });
        }
        const tLeader = E.isLeader(s, b.t);
        const disp = { enemyAttack: p === b.dp, enemyAllyAttack: p === b.dp && !E.isLeader(s, b.a), leaderAttacked: p === b.dp && tLeader, allyAttacked: p === b.dp && !tLeader, myAttack: p === b.ap };
        for (const u of P.hidden) if (disp[def(s, u).disparo]) acts.push({ type: 'reveal', uid: u });
      } else {
        for (const u of P.hand) if ((def(s, u).combo || 0) > 0) acts.push({ type: 'combo', uid: u });
        if (R.comboFromField) for (const u of P.field) if (!s.cards[u].ex && u !== b.a && u !== b.t && (def(s, u).combo || 0) > 0) acts.push({ type: 'combo', uid: u });
      }
      acts.push({ type: 'pass' });
      return acts;
    }
    /* Fase Principal */
    for (const u of P.hand) {
      const d = def(s, u);
      const plan = E.payPlan(s, p, d.cost || 0, E.cardPips(d));
      if (plan) {
        if (d.type === 'aliado') {
          if (P.field.length < R.maxAllies) acts.push({ type: 'play', uid: u });
          else for (const f of P.field) acts.push({ type: 'play', uid: u, replace: f });
        } else if (d.type === 'equipo') {
          for (const t of [P.leader].concat(P.field)) {
            if (d.equipTo === 'ally' && t === P.leader) continue;
            if (d.equipTo === 'leader' && t !== P.leader) continue;
            acts.push({ type: 'play', uid: u, target: t });
          }
        } else if (d.type === 'evento') {
          if (d.speed === 'principal' && effectsUsable(s, p, d.effect)) acts.push({ type: 'play', uid: u });
        } else if (d.type === 'santuario') acts.push({ type: 'play', uid: u });
      }
      if (d.oculto != null && P.hidden.length < R.hiddenSlots && E.payPlan(s, p, d.oculto, [])) acts.push({ type: 'hide', uid: u });
    }
    const lf = E.leaderFace(s, p);
    const abilityReady = R.leaderAbilityExhausts ? !s.cards[P.leader].ex : P.abilityTurn !== s.turn;
    if (lf.activate && abilityReady && E.payPlan(s, p, lf.activate.rupees || 0, []) && effectsUsable(s, p, lf.activate.effect)) acts.push({ type: 'activate', uid: P.leader });
    for (const u of P.sanct) { const d = def(s, u); if (s.cards[u].ctr > 0 && d.activate && effectsUsable(s, p, d.activate.effect)) acts.push({ type: 'activate', uid: u }); }
    const targets = [O.leader].concat(O.field.filter(u => !R.targetOnlyExhausted || s.cards[u].ex));
    const firstTurnLock = R.noAttackFirstTurn && P.turns === 1;
    for (const a of firstTurnLock ? [] : [P.leader].concat(P.field)) {
      if (!canAttack(s, a)) continue;
      for (const t of targets) {
        if (a === P.leader && t !== O.leader && !R.leaderCanAttackAllies) continue;
        acts.push({ type: 'attack', uid: a, target: t });
      }
    }
    if (!R.autoAwaken && !P.awake && P.lives <= R.awakenAt && DB[s.cards[P.leader].id].awake) acts.push({ type: 'awaken' });
    acts.push({ type: 'endTurn' });
    return acts;
  };

  /* ---------- aplicar jugadas ---------- */
  function applyRaw(s, a) {
    const p = E.decider(s);
    if (p == null) return;
    const P = s.players[p];
    const R = s.rules;
    switch (a.type) {
      case 'keep': s.mull[p] = true; log(s, p, 'mantiene su mano.'); if (s.mull[0] && s.mull[1]) startGame(s); break;
      case 'mulligan':
        for (const u of P.hand.slice()) moveTo(s, u, 'deck');
        shuffle(s, P.deck); drawN(s, p, R.startHand);
        s.mull[p] = true; log(s, p, 'hace Mulligan.');
        if (s.mull[0] && s.mull[1]) startGame(s);
        break;
      case 'play': {
        const c = s.cards[a.uid], d = def(s, a.uid);
        pay(s, E.payPlan(s, p, d.cost || 0, E.cardPips(d)));
        s.stats.played[p][d.id] = (s.stats.played[p][d.id] || 0) + 1;
        if (!s.battle) s.actionsThisTurn++;
        if (d.type === 'aliado') {
          if (a.replace) { log(s, p, `envía ${E.name(s, a.replace)} al Abismo para hacer sitio.`); leaveField(s, a.replace, 'abyss'); }
          moveTo(s, a.uid, 'field'); c.entered = s.turn; c.ex = false;
          log(s, p, `juega ${d.name} (${d.atk}/${d.vit}).`);
          if (d.onPlay) runEffects(s, p, d.onPlay, { src: a.uid, self: a.uid });
        } else if (d.type === 'equipo') {
          attach(s, a.uid, a.target);
          log(s, p, `equipa ${d.name} a ${E.name(s, a.target)}.`);
        } else if (d.type === 'evento') {
          moveTo(s, a.uid, 'abyss');
          log(s, p, `juega ${d.name}.`);
          runEffects(s, p, d.effect, { src: a.uid });
        } else if (d.type === 'santuario') {
          moveTo(s, a.uid, 'sanct'); c.ctr = d.counters || 0;
          log(s, p, `juega el Santuario ${d.name} (${c.ctr} contadores).`);
        }
        break;
      }
      case 'hide': {
        const d = def(s, a.uid);
        pay(s, E.payPlan(s, p, d.oculto, []));
        moveTo(s, a.uid, 'hidden');
        s.actionsThisTurn++;
        log(s, p, `coloca una carta boca abajo en su Zona Oculta (Oculto ${d.oculto}).`);
        break;
      }
      case 'activate': {
        s.actionsThisTurn++;
        if (a.uid === P.leader) {
          const lf = E.leaderFace(s, p);
          if (R.leaderAbilityExhausts) s.cards[P.leader].ex = true;
          P.abilityTurn = s.turn; s.stats.abil[p]++;
          pay(s, E.payPlan(s, p, lf.activate.rupees || 0, []));
          log(s, p, `activa la habilidad de ${lf.name}.`);
          runEffects(s, p, lf.activate.effect, { src: P.leader, self: P.leader });
        } else {
          const c = s.cards[a.uid], d = def(s, a.uid);
          c.ctr--;
          log(s, p, `usa ${d.name} (quedan ${c.ctr}).`);
          if (c.ctr <= 0 && R.emptySanctuaryToAbyss) moveTo(s, a.uid, 'abyss');
          runEffects(s, p, d.activate.effect, { src: a.uid });
        }
        break;
      }
      case 'attack': s.actionsThisTurn++; declareAttack(s, p, a.uid, a.target); break;
      case 'block': {
        const b = s.battle;
        s.cards[a.uid].ex = true; b.t = a.uid; b.blocked = true; b.step = 'respAtt';
        log(s, p, `🛡 ${E.name(s, a.uid)} bloquea el ataque.`);
        break;
      }
      case 'pass': nextStep(s); break;
      case 'reveal': {
        const d = def(s, a.uid);
        moveTo(s, a.uid, 'abyss');
        s.stats.played[p][d.id] = (s.stats.played[p][d.id] || 0) + 1;
        log(s, p, `✨ revela ${d.name} (Disparo).`);
        runEffects(s, p, d.effect, { src: a.uid });
        break;
      }
      case 'combo': {
        const b = s.battle, c = s.cards[a.uid], d = def(s, a.uid);
        if (c.zone === 'field') leaveField(s, a.uid, 'combo'); else moveTo(s, a.uid, 'combo');
        if (p === b.ap) b.atkB += d.combo; else b.sh += d.combo;
        b.comboN[p]++; s.stats.combos[p]++;
        log(s, p, `Combo: ${d.name} (+${d.combo} ${p === b.ap ? 'ATQ' : 'VIT'}).`);
        break;
      }
      case 'choose': {
        const pd = s.pending.shift();
        const t = a.target;
        if (t && pd.options.includes(t)) execOp(s, pd.player, pd.eff, [t], pd.ctx);
        runEffects(s, pd.player, arr(pd.eff.then).concat(pd.rest), pd.ctx);
        break;
      }
      case 'awaken': P.awake = true; log(s, p, `🌟 [Despertar] ${E.leaderFace(s, p).name}.`); break;
      case 'endTurn': doEndTurn(s); break;
    }
  }
  E.apply = function (s, a) { applyRaw(s, a); settle(s); return s; };

  /* ---------- etiquetas para la interfaz ---------- */
  E.describe = function (s, a) {
    const n = u => E.name(s, u);
    switch (a.type) {
      case 'keep': return 'Mantener mano';
      case 'mulligan': return 'Mulligan (robar 5 nuevas)';
      case 'play': {
        const d = def(s, a.uid);
        if (a.replace) return `Jugar ${d.name} (reemplaza a ${n(a.replace)})`;
        if (a.target) return `Equipar ${d.name} → ${n(a.target)}`;
        return `Jugar ${d.name}`;
      }
      case 'hide': return `Ocultar boca abajo (paga ${def(s, a.uid).oculto})`;
      case 'activate': return a.uid === s.players[s.cards[a.uid].owner].leader ? 'Activar habilidad del Líder' : `Usar ${n(a.uid)}`;
      case 'attack': return `Atacar con ${n(a.uid)} → ${n(a.target)}`;
      case 'block': return `Bloquear con ${n(a.uid)}`;
      case 'reveal': return `Revelar ${n(a.uid)}`;
      case 'combo': return `Combo: ${n(a.uid)} (+${def(s, a.uid).combo})`;
      case 'choose': return `Elegir: ${n(a.target)}`;
      case 'awaken': return 'Despertar Líder';
      case 'endTurn': return 'Terminar turno';
      case 'pass': {
        const st = s.battle && s.battle.step;
        return st === 'block' ? 'No bloquear' : st === 'respAtt' || st === 'respDef' ? 'Sin respuesta' : 'Terminar Combo';
      }
    }
    return a.type;
  };
  E.STEP_NAMES = { block: 'Bloqueo', respAtt: 'Respuesta del atacante', respDef: 'Respuesta del defensor', comboAtt: 'Combo del atacante', comboDef: 'Combo del defensor' };
})();
