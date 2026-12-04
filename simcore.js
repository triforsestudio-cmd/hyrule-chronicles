/* Simulación masiva IA vs IA: tasas de victoria, ventaja del primer jugador, duración y rendimiento por carta. */
var HC = globalThis.HC = globalThis.HC || {};
(function () {
  const E = HC.E, AI = HC.AI;
  const Sim = HC.Sim = {};

  Sim.match = function (deckA, deckB, rules, seed, first) {
    const s = E.newGame({ deckA, deckB, rules, seed, first, log: false });
    let steps = 0;
    while (s.phase !== 'over' && steps++ < 20000) {
      const a = AI.choose(s);
      if (!a) break;
      E.apply(s, a);
    }
    return {
      winner: s.phase === 'over' ? s.winner : null, turns: s.turn, first: s.first, reason: s.reason || 'sin terminar',
      lives: [s.players[0].lives, s.players[1].lives], played: s.stats.played, combos: s.stats.combos, abil: s.stats.abil,
    };
  };

  /* jobs: [{a: deck, b: deck}], games por enfrentamiento. Alterna quién empieza para medir la ventaja de ir primero. */
  Sim.plan = function (decks, mode, games, aId, bId) {
    const jobs = [];
    const byId = id => decks.find(d => d.id === id);
    if (mode === 'pair') jobs.push({ a: byId(aId), b: byId(bId) });
    else for (let i = 0; i < decks.length; i++) for (let j = i + 1; j < decks.length; j++) jobs.push({ a: decks[i], b: decks[j] });
    const tasks = [];
    jobs.forEach((j, ji) => { for (let g = 0; g < games; g++) tasks.push({ ji, g }); });
    return { jobs, tasks };
  };

  Sim.newStats = function (plan) {
    return {
      pairs: plan.jobs.map(j => ({ a: j.a.id, b: j.b.id, aName: j.a.name, bName: j.b.name, winsA: 0, winsB: 0, draws: 0, firstWins: 0, decided: 0, turns: 0, games: 0 })),
      decks: {}, cards: {}, reasons: {}, turnHist: {}, games: 0, firstWins: 0, decided: 0, turns: 0, combos: 0,
    };
  };

  Sim.record = function (st, plan, task, r) {
    const job = plan.jobs[task.ji], pr = st.pairs[task.ji];
    pr.games++; st.games++;
    pr.turns += r.turns; st.turns += r.turns;
    st.combos += r.combos[0] + r.combos[1];
    st.reasons[r.reason] = (st.reasons[r.reason] || 0) + 1;
    const tb = Math.min(40, Math.ceil(r.turns / 2));
    st.turnHist[tb] = (st.turnHist[tb] || 0) + 1;
    const ids = [job.a.id, job.b.id];
    for (const i of [0, 1]) {
      const d = st.decks[ids[i]] || (st.decks[ids[i]] = { games: 0, wins: 0, name: i ? job.b.name : job.a.name });
      d.games++;
      if (r.winner === i) d.wins++;
    }
    if (r.winner == null) pr.draws++;
    else {
      if (r.winner === 0) pr.winsA++; else pr.winsB++;
      pr.decided++; st.decided++;
      if (r.winner === r.first) { pr.firstWins++; st.firstWins++; }
    }
    for (const i of [0, 1]) for (const id in r.played[i]) {
      const c = st.cards[id] || (st.cards[id] = { games: 0, wins: 0, copies: 0 });
      c.games++; c.copies += r.played[i][id];
      if (r.winner === i) c.wins++;
    }
  };

  Sim.runTask = function (plan, task, rules, baseSeed) {
    const job = plan.jobs[task.ji];
    const seed = (baseSeed + task.ji * 100003 + task.g * 7919) >>> 0;
    return Sim.match(job.a, job.b, rules, seed, task.g % 2);
  };
})();
