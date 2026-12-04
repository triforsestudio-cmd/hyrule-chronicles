/* Hyrule Chronicles TCG — datos: reglas, cartas de prueba y mazos por defecto.
   Todo lo de este archivo se puede editar desde la pestaña "Cartas y mazos" / "Reglas". */
var HC = globalThis.HC = globalThis.HC || {};

HC.VERSION = 'Simulador 0.1 · Reglas v2.0';

HC.COLORS = {
  verde:    { name: 'Verde',    hex: '#3f9f5a' },
  azul:     { name: 'Azul',     hex: '#3b7fc4' },
  rojo:     { name: 'Rojo',     hex: '#c9443a' },
  amarillo: { name: 'Amarillo', hex: '#d9a92e' },
  morado:   { name: 'Morado',   hex: '#8457c2' },
};

/* ---------- Reglas (valores del Manual v2.0) ---------- */
HC.DEFAULT_RULES = {
  deckSize: 50, maxCopies: 4, rupeeDeckSize: 10, maxRupees: 10,
  startHand: 5, mulligan: true,
  livesMono: 10, livesBi: 9, maxLives: 12, awakenAt: 5, autoAwaken: true,
  maxAllies: 5, hiddenSlots: 2,
  summoningSickness: true,
  leaderBaseDefense: 0,
  secondPlayerBonusRupee: 1,
  firstPlayerSkipsDraw: true,
  comboFromField: true,
  vigor: true, vigorAtk: 1,
  collapseRule: true,
  emptySanctuaryToAbyss: true,
  leaderCanAttackAllies: true,
  leaderAbilityExhausts: true,
  noAttackFirstTurn: false,
  targetOnlyExhausted: true,
  maxTurns: 80,
};

/* Presets: el Manual v2.0 queda como referencia; v2.1 son las reglas decididas el 2026-12-01. */
HC.RULE_PRESETS = {
  'Manual v2.0': Object.assign({}, HC.DEFAULT_RULES),
  'v2.1': Object.assign({}, HC.DEFAULT_RULES, {
    leaderBaseDefense: 3,
    firstPlayerSkipsDraw: false,
    secondPlayerBonusRupee: 1,
    noAttackFirstTurn: true,
    summoningSickness: true,
    leaderAbilityExhausts: true,
  }),
};
HC.CURRENT_PRESET = 'v2.1';

HC.RULE_INFO = [
  { group: 'Mazo', key: 'deckSize', label: 'Cartas en el Mazo Principal', type: 'number', min: 20, max: 80 },
  { group: 'Mazo', key: 'maxCopies', label: 'Copias máximas por nombre', type: 'number', min: 1, max: 10 },
  { group: 'Mazo', key: 'rupeeDeckSize', label: 'Cartas en el Mazo de Rupias', type: 'number', min: 5, max: 15 },
  { group: 'Mazo', key: 'startHand', label: 'Mano inicial', type: 'number', min: 3, max: 8 },
  { group: 'Mazo', key: 'mulligan', label: 'Permitir 1 Mulligan', type: 'bool' },
  { group: 'Vidas', key: 'livesMono', label: 'Vidas Líder monocolor', type: 'number', min: 3, max: 20 },
  { group: 'Vidas', key: 'livesBi', label: 'Vidas Líder bicolor', type: 'number', min: 3, max: 20 },
  { group: 'Vidas', key: 'maxLives', label: 'Tope de Vidas al curar', type: 'number', min: 5, max: 25 },
  { group: 'Vidas', key: 'awakenAt', label: 'Despertar con Vidas ≤', type: 'number', min: 0, max: 15 },
  { group: 'Vidas', key: 'autoAwaken', label: 'Despertar automático (si no, es una acción)', type: 'bool' },
  { group: 'Tablero', key: 'maxAllies', label: 'Aliados máximos en Zona de Combate', type: 'number', min: 1, max: 10 },
  { group: 'Tablero', key: 'hiddenSlots', label: 'Espacios de Zona Oculta', type: 'number', min: 0, max: 5 },
  { group: 'Tablero', key: 'maxRupees', label: 'Rupias máximas en zona', type: 'number', min: 3, max: 15 },
  { group: 'Tablero', key: 'collapseRule', label: 'Regla de Colapso (0 Aliados → se destruye la Zona Oculta)', type: 'bool' },
  { group: 'Tablero', key: 'emptySanctuaryToAbyss', label: 'Santuario sin contadores va al Abismo', type: 'bool' },
  { group: 'Turno', key: 'firstPlayerSkipsDraw', label: 'El Primer Jugador no roba en su primer turno', type: 'bool' },
  { group: 'Turno', key: 'secondPlayerBonusRupee', label: 'Rupias extra del Segundo Jugador al empezar', type: 'number', min: 0, max: 3 },
  { group: 'Turno', key: 'noAttackFirstTurn', label: 'Nadie puede atacar en su primer turno', type: 'bool',
    desc: 'Durante el primer turno de cada jugador, ningún Líder ni Aliado puede atacar (aunque tenga [Embestida]). El primer ataque llega en el 2º turno del Primer Jugador. Añadida en v2.1.' },
  { group: 'Turno', key: 'maxTurns', label: 'Límite de turnos (empate)', type: 'number', min: 10, max: 200 },
  { group: 'Combate', key: 'summoningSickness', label: 'Los Aliados recién jugados NO atacan sin [Embestida]', type: 'bool',
    desc: 'El manual se contradice: la sección 4 dice que pueden atacar y el glosario define [Embestida]. Activado = hace falta Embestida.' },
  { group: 'Combate', key: 'leaderBaseDefense', label: 'VIT defensiva base del Líder', type: 'number', min: 0, max: 10,
    desc: 'Manual: 0. Con 0, cualquier ataque al Líder conecta salvo que el defensor use Combo.' },
  { group: 'Combate', key: 'leaderAbilityExhausts', label: 'La habilidad del Líder lo agota', type: 'bool',
    desc: 'Manual: sí (elige entre atacar o usar la habilidad). Desactivado = no agota, pero solo 1 vez por turno.' },
  { group: 'Combate', key: 'targetOnlyExhausted', label: 'Solo se puede atacar a Aliados agotados', type: 'bool' },
  { group: 'Combate', key: 'leaderCanAttackAllies', label: 'El Líder puede atacar Aliados', type: 'bool' },
  { group: 'Combate', key: 'comboFromField', label: 'Se pueden enviar Aliados activos del campo al Combo', type: 'bool' },
  { group: 'Curación', key: 'vigor', label: 'Regla de [Vigor]', type: 'bool' },
  { group: 'Curación', key: 'vigorAtk', label: 'ATQ que otorga [Vigor]', type: 'number', min: 0, max: 5 },
];

/* ---------- Constructores cortos ---------- */
function _cols(c) { return [].concat(c); }
function A(id, name, colors, cost, atk, vit, combo, x) { return Object.assign({ id, name, type: 'aliado', colors: _cols(colors), cost, atk, vit, combo }, x || {}); }
function EQ(id, name, colors, cost, combo, x) { return Object.assign({ id, name, type: 'equipo', colors: _cols(colors), cost, combo }, x || {}); }
function EV(id, name, colors, cost, combo, x) { return Object.assign({ id, name, type: 'evento', colors: _cols(colors), cost, combo }, x || {}); }
function SA(id, name, colors, cost, combo, x) { return Object.assign({ id, name, type: 'santuario', colors: _cols(colors), cost, combo }, x || {}); }
function LD(id, name, colors, atk, x) { return Object.assign({ id, name, type: 'lider', colors: _cols(colors), atk }, x || {}); }

HC.DEFAULT_CARDS = [
  /* ===== LÍDERES ===== */
  LD('l_link', 'Link, Héroe de Hyrule', 'verde', 4, {
    activate: { rupees: 0, effect: { do: 'buffAtk', n: 2, target: 'ownAllyEquipped' } },
    aura: { allyAtk: 1, cond: 'equipped' },
    awake: { name: 'Link, Héroe del Tiempo', atk: 5, aura: { allyAtk: 2, allyVit: 1, cond: 'equipped' } } }),
  LD('l_zelda', 'Zelda, Princesa de la Sabiduría', 'amarillo', 4, {
    activate: { rupees: 1, effect: { do: 'heal', n: 2, target: 'ownAlly' } },
    aura: { allyAtk: 1, cond: 'undamaged' },
    awake: { name: 'Zelda, Portadora de la Sabiduría', atk: 5, aura: { allyAtk: 2, cond: 'undamaged' }, activate: { rupees: 1, effect: [{ do: 'heal', n: 3, target: 'ownAlly' }, { do: 'draw', n: 1 }] } } }),
  LD('l_ganondorf', 'Ganondorf, Rey Gerudo', 'rojo', 4, {
    activate: { rupees: 3, effect: { do: 'damage', n: 2, target: 'enemyAlly' } },
    awake: { name: 'Ganon, Bestia de la Calamidad', atk: 6 } }),
  LD('l_mipha', 'Mipha, Campeona Zora', 'azul', 4, {
    activate: { rupees: 1, effect: { do: 'exhaust', target: 'enemyAllyActive', filter: { maxAtk: 4 } } },
    aura: { allyVit: 1 },
    awake: { name: 'Mipha, Gracia Zora', atk: 5, activate: { rupees: 1, effect: [{ do: 'exhaust', target: 'enemyAllyActive' }, { do: 'heal', n: 2, target: 'ownAlly' }] } } }),
  LD('l_midna', 'Midna, Princesa del Crepúsculo', 'morado', 4, {
    activate: { rupees: 1, effect: { do: 'draw', n: 1 } },
    awake: { name: 'Midna, Forma Verdadera', atk: 6 } }),
  LD('l_sheik', 'Sheik, Sombra Sheikah', ['amarillo', 'morado'], 4, {
    onAttack: { do: 'if', cond: 'hasHidden', then: { do: 'battleImpact', n: 2 } },
    awake: { name: 'Sheik, Último Sheikah', atk: 5, activate: { rupees: 1, effect: { do: 'draw', n: 1 } } } }),

  /* ===== CONSUMIBLES (Manual v2.0, sección 8) ===== */
  EV('c_corazon', 'Corazón de Recuperación', ['amarillo', 'verde'], 1, 2, { speed: 'respuesta', tags: ['consumible'], effect: { do: 'heal', n: 2, target: 'ownAlly' } }),
  SA('c_leche', 'Leche Lon Lon', 'amarillo', 2, 1, { counters: 2, tags: ['consumible'], activate: { effect: { do: 'heal', n: 2, vitTurn: 1, target: 'ownAlly' } } }),
  EV('c_hada', 'Hada en Botella', ['amarillo', 'azul'], 2, 1, { oculto: 1, disparo: 'wouldDie', tags: ['consumible'],
    text: '[Oculto 1] [Disparo] Cuando un Aliado tuyo vaya a ser destruido o tu Líder caiga a 0 Vidas: evita la derrota; el Aliado queda con 1 daño (o tu Líder en 2 Vidas).' }),
  EV('c_pocion_roja', 'Poción Roja', 'rojo', 1, 1, { speed: 'respuesta', tags: ['consumible'], effect: { do: 'heal', n: 3, atkIfAttacking: 1, target: 'ownAlly' } }),
  EV('c_pocion_verde', 'Poción Verde', 'verde', 1, 1, { speed: 'principal', tags: ['consumible'], effect: [{ do: 'heal', n: 2, target: 'ownAllyEquipped' }, { do: 'readyRupee', n: 1, color: 'verde' }] }),
  EV('c_pocion_azul', 'Poción Azul', ['azul', 'amarillo'], 3, 0, { speed: 'principal', tags: ['consumible'], effect: [{ do: 'heal', n: 5, target: 'ownAlly' }, { do: 'gainLives', n: 2 }, { do: 'draw', n: 1 }] }),

  /* ===== VERDE — héroes, equipamiento, Embestida ===== */
  A('v_kokiri', 'Niño Kokiri', 'verde', 1, 2, 1, 1),
  A('v_deku', 'Lanzanueces Deku', 'verde', 1, 1, 2, 2, { kw: ['bloqueador'] }),
  A('v_soldado', 'Soldado de Hyrule', 'verde', 2, 2, 3, 1, { kw: ['bloqueador'] }),
  A('v_mido', 'Mido, Jefe Kokiri', 'verde', 2, 3, 2, 1, { kw: ['embestida'] }),
  A('v_escudero', 'Escudero Hyliano', 'verde', 2, 3, 3, 1, { onPlay: { do: 'if', cond: 'controlsEquip', then: { do: 'draw', n: 1 } } }), // v2.1
  A('v_saria', 'Saria, Sabia del Bosque', 'verde', 3, 2, 3, 1, { onPlay: { do: 'heal', n: 2, target: 'ownAlly' } }),
  A('v_epona', 'Epona', 'verde', 3, 3, 3, 1, { kw: ['embestida'], onPlay: { do: 'if', cond: 'controlsEquip', then: { do: 'draw', n: 1 } } }),
  A('v_caballero', 'Caballero Hyliano', 'verde', 4, 4, 5, 1),
  A('v_arbol', 'Gran Árbol Deku', 'verde', 6, 3, 8, 0, { kw: ['bloqueador'], pips: ['verde', 'verde'], onPlay: { do: 'heal', n: 3, target: 'allOwnAllies' } }),
  EQ('v_espada_kokiri', 'Espada Kokiri', 'verde', 1, 1, { bonusAtk: 1 }),
  EQ('v_botas', 'Botas de Pegaso', 'verde', 1, 1, { bonusAtk: 1, equipTo: 'ally', grants: { kw: ['embestida'] } }), // v2.1
  EQ('v_escudo_hyliano', 'Escudo Hyliano', 'verde', 2, 1, { bonusVit: 3 }),
  EQ('v_bumeran', 'Bumerán', 'verde', 2, 1, { bonusAtk: 1, grants: { onAttack: { do: 'exhaust', target: 'enemyAllyActive', filter: { maxAtk: 3 } } } }),
  EQ('v_espada_maestra', 'Espada Maestra', 'verde', 4, 0, { bonusAtk: 3, bonusVit: 1, pips: ['verde', 'verde'] }),
  EV('v_giratorio', 'Ataque Giratorio', 'verde', 2, 1, { speed: 'respuesta', when: 'attacking', effect: { do: 'battleAtk', n: 3 } }),
  EV('v_cancion_saria', 'Canción de Saria', 'verde', 2, 1, { speed: 'principal', effect: { do: 'draw', n: 2 } }),
  EV('v_beedle', 'Tienda de Beedle', 'verde', 1, 1, { speed: 'principal', effect: { do: 'if', cond: 'controlsEquip', then: { do: 'draw', n: 2 }, else: { do: 'draw', n: 1 } } }), // v2.1

  /* ===== AMARILLO — sabios, curación, Bloqueador ===== */
  A('a_sacerdotisa', 'Sacerdotisa del Templo', 'amarillo', 1, 1, 2, 2),
  A('a_guardia', 'Guardia del Castillo', 'amarillo', 2, 2, 3, 1, { kw: ['bloqueador'] }),
  A('a_malon', 'Malon de Lon Lon', 'amarillo', 2, 2, 3, 1, { onPlay: { do: 'heal', n: 2, target: 'ownAlly' } }), // v2.1: ATQ 1→2
  A('a_arquera', 'Arquera Hyliana', 'amarillo', 2, 3, 2, 1), // v2.1
  A('a_kaepora', 'Kaepora Gaebora', 'amarillo', 3, 2, 2, 1, { kw: ['embestida'], onPlay: { do: 'draw', n: 1 } }),
  A('a_caballero', 'Caballero Real', 'amarillo', 3, 3, 4, 1),
  A('a_impa', 'Impa, Guardiana Sheikah', 'amarillo', 4, 4, 4, 1, { kw: ['bloqueador'] }),
  A('a_gran_hada', 'Gran Hada de la Fuente', 'amarillo', 4, 2, 4, 1, { onPlay: { do: 'gainLives', n: 1 } }),
  A('a_rauru', 'Rauru, Sabio de la Luz', 'amarillo', 5, 3, 6, 1, { onPlay: { do: 'heal', n: 2, target: 'allOwnAllies' } }),
  EQ('a_escudo_espejo', 'Escudo Espejo', 'amarillo', 3, 1, { bonusAtk: 1, bonusVit: 3 }),
  EV('a_nayru', 'Amor de Nayru', 'amarillo', 2, 1, { speed: 'respuesta', when: 'defending', effect: { do: 'shield', n: 4 } }),
  EV('a_flecha_luz', 'Flecha de Luz', 'amarillo', 3, 1, { speed: 'principal', effect: { do: 'destroy', target: 'enemyAlly', filter: { maxAtk: 4 } } }),
  EV('a_cancion_zelda', 'Nana de Zelda', 'amarillo', 2, 1, { speed: 'principal', effect: [{ do: 'heal', n: 1, target: 'allOwnAllies' }, { do: 'draw', n: 1 }] }), // v2.1

  /* ===== ROJO — agresión, daño directo, Impacto ===== */
  A('r_bokoblin', 'Bokoblin', 'rojo', 1, 2, 1, 1),
  A('r_chuchu', 'Chuchu Rojo', 'rojo', 1, 1, 2, 2),
  A('r_moblin', 'Moblin', 'rojo', 2, 3, 2, 1),
  A('r_lizalfos', 'Lizalfos', 'rojo', 3, 4, 2, 1, { kw: ['embestida'] }),
  A('r_gerudo', 'Guerrera Gerudo', 'rojo', 4, 3, 3, 1, { impacto: 2 }),
  A('r_goron', 'Guerrero Goron', 'rojo', 3, 2, 5, 1, { kw: ['bloqueador'] }),
  A('r_dodongo', 'Dodongo', 'rojo', 4, 4, 4, 1, { onPlay: { do: 'damage', n: 2, target: 'enemyAlly' } }),
  A('r_darunia', 'Darunia, Jefe Goron', 'rojo', 5, 5, 5, 1, { onAttack: { do: 'battleAtk', n: 2 } }),
  A('r_lynel', 'Lynel', 'rojo', 6, 7, 6, 0, { pips: ['rojo', 'rojo'], onPlay: { do: 'damage', n: 2, target: 'enemyAlly' } }),
  EQ('r_martillo', 'Martillo Megatón', 'rojo', 4, 1, { bonusAtk: 2, equipTo: 'ally', grants: { impacto: 2 } }),
  EV('r_bomba', 'Bomba', 'rojo', 2, 1, { speed: 'principal', effect: { do: 'damage', n: 2, target: 'enemyAlly' } }),
  EV('r_flecha_fuego', 'Flecha de Fuego', 'rojo', 3, 1, { speed: 'principal', effect: { do: 'damage', n: 3, target: 'enemyAlly' } }),
  EV('r_grito', 'Grito de Guerra Gerudo', 'rojo', 2, 1, { speed: 'principal', effect: { do: 'buffAtk', n: 1, target: 'allOwnAllies' } }),

  /* ===== AZUL — Zora, control, robo ===== */
  A('z_octorok', 'Octorok', 'azul', 1, 2, 1, 1),
  A('z_tektite', 'Tektite Azul', 'azul', 1, 1, 2, 2, { kw: ['bloqueador'] }),
  A('z_soldado', 'Soldado Zora', 'azul', 2, 2, 3, 1),
  A('z_ruto', 'Ruto, Princesa Zora', 'azul', 3, 3, 4, 1, { onPlay: { do: 'draw', n: 1 } }), // v2.1: ATQ 2→3
  A('z_lancero', 'Lancero Zora', 'azul', 3, 3, 3, 1, { onPlay: { do: 'exhaust', target: 'enemyAllyActive' } }),
  A('z_sidon', 'Sidon, Príncipe Zora', 'azul', 4, 4, 4, 1, { kw: ['embestida'] }),
  A('z_rey', 'Rey Zora', 'azul', 5, 3, 6, 1, { onPlay: { do: 'draw', n: 2 } }),
  A('z_jabu', 'Lord Jabu-Jabu', 'azul', 6, 4, 8, 0, { kw: ['bloqueador'], pips: ['azul', 'azul'], onPlay: { do: 'bounce', target: 'enemyAlly' } }),
  EQ('z_escamas', 'Escamas Zora', 'azul', 1, 1, { bonusVit: 2 }),
  EQ('z_vara_hielo', 'Vara de Hielo', 'azul', 2, 1, { bonusAtk: 1, grants: { onAttack: { do: 'exhaust', target: 'enemyAllyActive' } } }),
  EV('z_tormentas', 'Canción de Tormentas', 'azul', 2, 1, { speed: 'principal', effect: { do: 'exhaust', target: 'allEnemyAllies', filter: { maxAtk: 3 } } }),
  EV('z_remolino', 'Remolino', 'azul', 3, 1, { speed: 'respuesta', when: 'defending', effect: { do: 'bounce', target: 'battleAttacker' } }),

  /* ===== MORADO — Crepúsculo, Zona Oculta, sacrificio ===== */
  A('m_keese', 'Keese', 'morado', 1, 1, 1, 1, { kw: ['embestida'] }),
  A('m_stalfos', 'Stalfos', 'morado', 2, 3, 2, 1, { onDestroyed: { do: 'draw', n: 1 } }),
  A('m_poe', 'Poe', 'morado', 2, 2, 2, 1, { onDestroyed: { do: 'damage', n: 1, target: 'enemyAlly' } }),
  A('m_mano', 'Mano del Abismo', 'morado', 3, 2, 4, 1, { kw: ['bloqueador'] }),
  A('m_twili', 'Twili', 'morado', 3, 3, 3, 1, { onPlay: { do: 'if', cond: 'hasHidden', then: { do: 'draw', n: 1 } } }),
  A('m_gibdo', 'Gibdo', 'morado', 3, 3, 4, 1),
  A('m_link_oscuro', 'Link Oscuro', 'morado', 4, 4, 4, 1, { kw: ['embestida'] }),
  A('m_zant', 'Zant, Usurpador', 'morado', 5, 5, 5, 1, { onPlay: { do: 'destroy', target: 'enemyAllyExhausted', filter: { maxVit: 3 } } }),
  A('m_fantasma', 'Fantasma de Ganon', 'morado', 6, 6, 6, 0, { kw: ['embestida'], pips: ['morado', 'morado'] }),
  EQ('m_mascara', 'Máscara Maldita', 'morado', 2, 1, { bonusAtk: 2 }),
  EV('m_trampa', 'Trampa de Sombras', 'morado', 2, 1, { oculto: 2, disparo: 'enemyAllyAttack', effect: { do: 'damage', n: 3, target: 'battleAttacker' } }), // v2.1: Oculto 1→2
  EV('m_espejo', 'Espejo del Crepúsculo', 'morado', 3, 1, { oculto: 2, disparo: 'leaderAttacked', effect: { do: 'shield', n: 3 } }), // v2.1: escudo 5→3
  EV('m_fragmento', 'Fragmento de Sombra', 'morado', 1, 1, { speed: 'principal', effect: { do: 'destroy', target: 'ownAlly', then: { do: 'draw', n: 2 } } }),
  EV('m_niebla', 'Niebla Oscura', 'morado', 1, 1, { speed: 'respuesta', when: 'defending', effect: { do: 'shield', n: 2 } }), // v2.1: escudo 3→2
];

HC.DEFAULT_DECKS = [
  { id: 'd_link', name: 'Link · Coraje Verde', leader: 'l_link', rupees: { verde: 10 }, cards: {
    v_kokiri: 1, v_soldado: 4, v_mido: 4, v_escudero: 4, v_saria: 3, v_epona: 3, v_arbol: 2, v_caballero: 3, v_espada_kokiri: 4,
    v_botas: 3, v_escudo_hyliano: 2, v_espada_maestra: 2, v_bumeran: 3, v_giratorio: 2, c_pocion_verde: 3, c_corazon: 4, v_beedle: 2, v_cancion_saria: 1 } },
  { id: 'd_zelda', name: 'Zelda · Sabiduría Amarilla', leader: 'l_zelda', rupees: { amarillo: 10 }, cards: {
    a_sacerdotisa: 2, a_guardia: 4, a_malon: 4, a_arquera: 4, a_caballero: 4, a_impa: 4, a_rauru: 3, a_kaepora: 3, a_nayru: 3,
    a_flecha_luz: 3, a_cancion_zelda: 3, c_leche: 1, c_corazon: 4, c_hada: 3, c_pocion_azul: 3, a_gran_hada: 2 } },
  { id: 'd_ganondorf', name: 'Ganondorf · Poder Rojo', leader: 'l_ganondorf', rupees: { rojo: 10 }, cards: {
    r_bokoblin: 4, r_moblin: 4, r_lizalfos: 4, r_gerudo: 4, r_goron: 4, r_dodongo: 4, r_darunia: 3, r_lynel: 3, r_bomba: 4,
    r_flecha_fuego: 3, r_grito: 3, r_martillo: 3, c_pocion_roja: 4, r_chuchu: 3 } },
  { id: 'd_mipha', name: 'Mipha · Control Azul', leader: 'l_mipha', rupees: { azul: 10 }, cards: {
    z_octorok: 4, z_soldado: 4, z_ruto: 4, z_lancero: 4, z_sidon: 4, z_rey: 4, z_jabu: 3, z_tormentas: 3, z_remolino: 3,
    z_escamas: 4, z_vara_hielo: 3, c_hada: 3, c_pocion_azul: 3, z_tektite: 4 } },
  { id: 'd_midna', name: 'Midna · Crepúsculo Morado', leader: 'l_midna', rupees: { morado: 10 }, cards: {
    m_keese: 4, m_stalfos: 4, m_poe: 4, m_mano: 4, m_twili: 4, m_link_oscuro: 4, m_zant: 3, m_trampa: 4, m_espejo: 3,
    m_mascara: 3, m_fragmento: 3, m_niebla: 3, m_fantasma: 3, m_gibdo: 4 } },
  { id: 'd_sheik', name: 'Sheik · Sombra y Luz', leader: 'l_sheik', rupees: { amarillo: 5, morado: 5 }, cards: {
    m_keese: 3, m_stalfos: 4, m_poe: 3, m_twili: 4, m_link_oscuro: 4, m_zant: 3, m_trampa: 4, m_espejo: 3, a_guardia: 4,
    a_impa: 3, a_nayru: 3, c_corazon: 4, c_hada: 4, c_leche: 2, m_mano: 2 } },
];

/* ---------- Texto de carta generado desde sus efectos ---------- */
(function () {
  const TGT = {
    self: 'este Aliado', ownAlly: '1 Aliado tuyo', ownAllyEquipped: '1 Aliado tuyo con Equipamiento', ownChar: '1 personaje tuyo',
    enemyAlly: '1 Aliado rival', enemyAllyExhausted: '1 Aliado rival agotado', enemyAllyActive: '1 Aliado rival activo',
    allOwnAllies: 'todos tus Aliados', allEnemyAllies: 'todos los Aliados rivales', battleAttacker: 'el Aliado atacante',
    battleDefender: 'el defensor',
  };
  const COND = { hasHidden: 'tienes una carta en tu Zona Oculta', controlsEquip: 'controlas un Equipamiento', selfEquipped: 'este Aliado está equipado' };
  const DISP = { enemyAttack: 'Cuando el rival declare un ataque', enemyAllyAttack: 'Cuando un Aliado rival ataque', leaderAttacked: 'Cuando tu Líder sea atacado', allyAttacked: 'Cuando un Aliado tuyo sea atacado',
    myAttack: 'Cuando declares un ataque', wouldDie: 'Cuando un Aliado tuyo vaya a ser destruido' };
  function tgt(e) {
    let t = TGT[e.target] || '';
    const f = e.filter || {};
    if (f.maxAtk != null) t += ` con ATQ ≤ ${f.maxAtk}`;
    if (f.maxVit != null) t += ` con VIT restante ≤ ${f.maxVit}`;
    if (f.damaged) t += ' dañado';
    return t;
  }
  function one(e) {
    if (!e) return '';
    let s = '';
    switch (e.do) {
      case 'draw': s = `roba ${e.n || 1} carta${(e.n || 1) > 1 ? 's' : ''}`; break;
      case 'heal': s = `[Curar ${e.n}] a ${tgt(e)}`;
        if (e.vitTurn) s += ` y gana +${e.vitTurn} VIT este turno`;
        if (e.atkIfAttacking) s += `; si está atacando, +${e.atkIfAttacking} ATQ en esta batalla`; break;
      case 'damage': s = `inflige ${e.n} de daño a ${tgt(e)}`; break;
      case 'destroy': s = `destruye ${tgt(e)}`; break;
      case 'exhaust': s = `agota ${tgt(e)}`; break;
      case 'bounce': s = `devuelve ${tgt(e)} a la mano de su dueño`; break;
      case 'buffAtk': s = `${tgt(e)} ${/^all/.test(e.target) ? 'ganan' : 'gana'} +${e.n} ATQ este turno`; break;
      case 'buffVit': s = `${tgt(e)} ${/^all/.test(e.target) ? 'ganan' : 'gana'} +${e.n} VIT este turno`; break;
      case 'battleAtk': s = `+${e.n} ATQ en esta batalla`; break;
      case 'shield': s = `tu defensor gana +${e.n} VIT de escudo en esta batalla`; break;
      case 'battleImpact': s = `este ataque tiene [Impacto ${e.n}]`; break;
      case 'gainLives': s = `recupera ${e.n} Vida${e.n > 1 ? 's' : ''}`; break;
      case 'readyRupee': s = `endereza ${e.n || 1} Rupia${e.color ? ' ' + HC.COLORS[e.color].name : ''} agotada`; break;
      case 'rampRupee': s = `pon ${e.n || 1} Rupia de tu Mazo de Rupias agotada en tu zona`; break;
      case 'if': s = `si ${COND[e.cond] || e.cond}, ${list(e.then)}${e.else ? `; si no, ${list(e.else)}` : ''}`; break;
      default: s = e.do;
    }
    if (e.then && e.do !== 'if') s += ', luego ' + list(e.then);
    return s;
  }
  function list(x) { return [].concat(x || []).map(one).filter(Boolean).join('; ').replace(/\ba el\b/g, 'al'); }
  function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) + '.' : ''; }
  HC.effectText = list;
  HC.cardText = function (d) {
    if (!d) return '';
    const out = [];
    const kw = [];
    (d.kw || []).forEach(k => kw.push('[' + k[0].toUpperCase() + k.slice(1) + ']'));
    if (d.impacto) kw.push(`[Impacto ${d.impacto}]`);
    if (kw.length) out.push(kw.join(' '));
    if (d.text) { out.push(d.text); return out.join('\n'); }
    if (d.type === 'lider') {
      if (d.aura && (d.aura.allyAtk || d.aura.allyVit)) {
        const who = d.aura.cond === 'equipped' ? ' equipados' : d.aura.cond === 'undamaged' ? ' sin daño' : '';
        const b = [d.aura.allyAtk ? `+${d.aura.allyAtk} ATQ` : '', d.aura.allyVit ? `+${d.aura.allyVit} VIT` : ''].filter(Boolean).join(' y ');
        out.push(`Tus Aliados${who} tienen ${b}.`);
      }
      if (d.onAttack) out.push('Al atacar: ' + list(d.onAttack) + '.');
      if (d.activate) out.push(`[Activar: Principal] Agota${d.activate.rupees ? ', paga ' + d.activate.rupees : ''}: ${list(d.activate.effect)}.`);
      return out.join('\n');
    }
    if (d.type === 'equipo') {
      const b = [];
      if (d.bonusAtk) b.push(`+${d.bonusAtk} ATQ`);
      if (d.bonusVit) b.push(`+${d.bonusVit} VIT`);
      if (b.length) out.push(b.join(' / ') + (d.equipTo === 'ally' ? ' (solo Aliados)' : ''));
      const g = d.grants || {};
      const gk = (g.kw || []).map(k => '[' + k[0].toUpperCase() + k.slice(1) + ']');
      if (g.impacto) gk.push(`[Impacto ${g.impacto}]`);
      if (gk.length) out.push('Otorga ' + gk.join(' '));
      if (g.onAttack) out.push('El portador, al atacar: ' + list(g.onAttack) + '.');
    }
    if (d.onPlay) out.push('Al jugar: ' + list(d.onPlay) + '.');
    if (d.onAttack) out.push('Al atacar: ' + list(d.onAttack) + '.');
    if (d.onDestroyed) out.push('Al ser destruido: ' + list(d.onDestroyed) + '.');
    if (d.type === 'evento') {
      const tags = [];
      if (d.speed) tags.push(d.speed === 'respuesta' ? '[Respuesta]' : '[Principal]');
      if (d.when === 'attacking') tags.push('(solo atacando)');
      if (d.when === 'defending') tags.push('(solo defendiendo)');
      if (d.oculto != null) tags.push(`[Oculto ${d.oculto}]`);
      let body = list(d.effect);
      if (d.disparo) body = `[Disparo] ${DISP[d.disparo] || d.disparo}: ${body}`;
      out.push(tags.join(' ') + ' ' + cap(body));
    }
    if (d.type === 'santuario') {
      out.push(`Entra con ${d.counters || 0} contadores. [Principal] Retira 1 contador: ${list(d.activate && d.activate.effect)}.`);
    }
    return out.join('\n');
  };
})();

HC.TYPE_NAMES = { lider: 'Líder', aliado: 'Aliado', equipo: 'Equipamiento', evento: 'Evento', santuario: 'Santuario', rupia: 'Rupia' };
