/* IA heurística: mira una jugada hacia delante y simula el combate hasta el final antes de decidir.
   No es perfecta (ve la mano rival dentro de sus simulaciones), pero juega de forma consistente,
   que es lo que importa para comparar mazos y reglas. */
var HC = globalThis.HC = globalThis.HC || {};
(function () {
  const E = HC.E;
  const AI = HC.AI = {};

  AI.W = { life: 10, lowLife: 6, atk: 1.6, vit: 1.0, hand: 2.2, rupee: 1.2, hidden: 3, blocker: 1.5, impact: 2.5, threat: 0.55 };

  function lifeVal(l) { return l * AI.W.life + Math.max(0, 5 - l) * AI.W.lowLife; }

  function maxThreat(s, p, onlyReady) {
    const P = s.players[p];
    let m = 0;
    for (const u of [P.leader].concat(P.field)) {
      if (onlyReady && !E.canAttack(s, u)) continue;
      m = Math.max(m, E.atk(s, u));
    }
    return m;
  }
  function allyValue(s, u) {
    const c = s.cards[u];
    const rem = Math.max(0, E.vit(s, u) - c.dmg);
    // Los bonos temporales (Vigor, +ATQ este turno) solo valen si este Aliado aún puede atacar este turno.
    const tempAtk = c.tA > 0 && s.active === c.owner && E.canAttack(s, u) ? c.tA * 0.8 : 0;
    let v = AI.W.atk * (E.atk(s, u) - c.tA) + tempAtk + AI.W.vit * rem;
    if (E.hasKw(s, u, 'bloqueador')) v += AI.W.blocker;
    if (E.impact(s, u) > 1) v += AI.W.impact;
    return v;
  }
  AI.allyValue = allyValue;

  function boardVal(s, p) {
    const P = s.players[p];
    let v = 0;
    const opThreat = s.active === p ? maxThreat(s, 1 - p, false) : maxThreat(s, 1 - p, true);
    for (const u of P.field) {
      let a = allyValue(s, u);
      const c = s.cards[u];
      if (c.ex && opThreat >= E.vit(s, u) - c.dmg) a *= AI.W.threat;
      v += a;
    }
    v += E.atk(s, P.leader) * 0.6 + (E.impact(s, P.leader) - 1) * 6;
    for (const u of P.sanct) v += s.cards[u].ctr * 2;
    return v;
  }

  AI.evaluate = function (s, p) {
    if (s.phase === 'over') return s.winner === p ? 1e5 : s.winner == null ? 0 : -1e5;
    const me = s.players[p], op = s.players[1 - p];
    let v = lifeVal(me.lives) - lifeVal(op.lives);
    v += boardVal(s, p) - boardVal(s, 1 - p);
    v += AI.W.hand * (Math.min(me.hand.length, 8) - Math.min(op.hand.length, 8));
    v += AI.W.rupee * (me.rupees.length - op.rupees.length);
    v += AI.W.hidden * (me.hidden.length - op.hidden.length);
    if (me.deck.length < 4) v -= (4 - me.deck.length) * 6;
    return v;
  };

  function rollout(s, depth) {
    let g = 0;
    while (s.phase !== 'over' && (s.pending.length || s.battle || s.phase === 'mulligan') && g++ < 300) {
      const a = decide(s, depth);
      if (!a) break;
      E.apply(s, a);
    }
  }

  function scoreAfter(s, a, p, depth) {
    const c = E.clone(s);
    E.apply(c, a);
    rollout(c, depth);
    return AI.evaluate(c, p);
  }

  function compare(s, acts, p, depth, margin) {
    const pass = acts.find(a => a.type === 'pass');
    let best = pass, bestV = pass ? scoreAfter(s, pass, p, depth + 1) + margin : -Infinity;
    for (const a of acts) {
      if (a === pass) continue;
      const v = scoreAfter(s, a, p, depth + 1);
      if (v > bestV) { bestV = v; best = a; }
    }
    return best;
  }

  function comboDecision(s, p, acts) {
    const b = s.battle, R = s.rules, P = s.players[p];
    const pass = acts.find(a => a.type === 'pass');
    const combos = acts.filter(a => a.type === 'combo');
    if (!combos.length) return pass;
    const atkNow = E.atk(s, b.a) + b.atkB;
    const leaderT = E.isLeader(s, b.t);
    let need = 0, budget = 0, lethal = false;
    if (p === b.dp) {
      if (leaderT) {
        const df = R.leaderBaseDefense + b.sh;
        if (atkNow < df) return pass;
        need = atkNow + 1 - df;
        const imp = b.imp || E.impact(s, b.a);
        const L = P.lives;
        lethal = L - imp <= 0;
        budget = lethal ? 99 : L <= 2 ? 3 : L <= 5 ? 2 : 1;
        if (imp >= 2 && !lethal) budget++;
        if (budget === 1 && need > 2) return pass;
      } else {
        const rem = E.vit(s, b.t) - s.cards[b.t].dmg;
        const inc = atkNow - b.sh;
        if (inc < rem) return pass;
        need = inc - rem + 1;
        budget = Math.floor(allyValue(s, b.t) / 4);
      }
    } else {
      if (leaderT) return pass;
      const rem = E.vit(s, b.t) - s.cards[b.t].dmg;
      need = rem - atkNow;
      if (need <= 0) return pass;
      budget = Math.floor(allyValue(s, b.t) / 4);
    }
    budget -= b.comboN[p];
    if (budget <= 0) return pass;
    const cv = a => E.def(s, a.uid).combo || 0;
    const keep = a => { const d = E.def(s, a.uid); return d.type === 'aliado' ? (d.atk + d.vit) / 2 + d.cost * 0.3 : 1.5 + (d.cost || 0) * 0.3; };
    const hand = combos.filter(a => s.cards[a.uid].zone === 'hand').sort((x, y) => cv(y) - cv(x) || keep(x) - keep(y));
    const tryList = list => {
      let sum = 0, n = 0;
      for (const a of list) { if (sum >= need || n >= budget) break; sum += cv(a); n++; }
      return sum >= need ? list[0] : null;
    };
    const h = tryList(hand);
    if (h) return h;
    if (lethal && R.comboFromField) {
      const field = combos.filter(a => s.cards[a.uid].zone === 'field').sort((x, y) => allyValue(s, x.uid) - allyValue(s, y.uid));
      const f = tryList(hand.concat(field));
      if (f) return f;
    }
    return pass;
  }

  function decide(s, depth) {
    const p = E.decider(s);
    if (p == null) return null;
    const acts = E.legal(s);
    if (!acts.length) return null;
    if (acts.length === 1) return acts[0];
    if (s.pending.length) {
      let best = acts[0], bv = -Infinity;
      for (const a of acts) { const c = E.clone(s); E.apply(c, a); const v = AI.evaluate(c, p); if (v > bv) { bv = v; best = a; } }
      return best;
    }
    if (s.phase === 'mulligan') {
      const P = s.players[p];
      const ok = P.hand.some(u => { const d = E.def(s, u); return d.type === 'aliado' && d.cost <= 2; });
      return acts.find(a => a.type === (ok ? 'keep' : 'mulligan'));
    }
    if (s.battle) {
      const st = s.battle.step;
      if (st === 'comboAtt' || st === 'comboDef') return comboDecision(s, p, acts);
      if (depth > 0) {
        const rev = acts.find(a => a.type === 'reveal');
        return rev || acts.find(a => a.type === 'pass');
      }
      return compare(s, acts, p, depth, 0.75);
    }
    if (depth > 0) return { type: 'endTurn' };
    // Fase Principal: la mejor jugada que mejore la posición; si ninguna, terminar turno.
    if (s.actionsThisTurn > 40) return { type: 'endTurn' };
    const base = AI.evaluate(s, p);
    let best = null, bv = base + 0.3;
    for (const a of acts) {
      if (a.type === 'endTurn') continue;
      const v = scoreAfter(s, a, p, 1);
      if (v > bv) { bv = v; best = a; }
    }
    return best || { type: 'endTurn' };
  }

  AI.choose = s => decide(s, 0);
})();
