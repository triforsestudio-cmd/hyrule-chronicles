/* Notas de diseño: ambigüedades del Manual v2.0 y resultados de simulación (set de prueba, IA vs IA).
   Cifras medidas el 2026-12-01 con 360-900 partidas por variante. */
var HC = globalThis.HC = globalThis.HC || {};
HC.DESIGN_NOTES = [
  {
    title: '★ Reglas v2.1 (decididas el 2026-12-01)',
    html: '<b>Defensa base del Líder 3</b> · el <b>Primer Jugador roba</b> en su primer turno y el Segundo conserva su <b>Rupia extra</b> · <b>nadie ataca en su primer turno</b> · los Aliados recién jugados solo atacan con <b>[Embestida]</b> · la habilidad del Líder <b>lo agota</b>.<br>Simulado (1200 partidas): el Primer Jugador gana <b>52,4%</b>, la partida dura <b>10,5 rondas</b> y no hay finales por mazo vacío. Con Defensa 2: 50,0% y 7,9 rondas. Detalle en <code>experimentos/</code>.',
    try: HC.RULE_PRESETS && HC.RULE_PRESETS['v2.1'], tryLabel: 'Simular v2.1',
  },
  {
    title: '★ Set de prueba equilibrado para v2.1',
    html: 'Con Defensa 3, el ATQ 3 es la frontera: los Aliados de ATQ 1-2 no dañan al Líder. Link y Zelda tenían pocos atacantes de ATQ 3 y los trucos defensivos morados se multiplicaban. Solución: auras de Líder que suben el ATQ según la identidad de cada color (equipamiento, Aliados sanos), 5 cartas nuevas y rebajas a los escudos morados. Resultado con 1800 partidas: <b>todos los mazos entre 48% y 54%</b>. Detalle en <code>CAMBIOS-v2.1.md</code>.',
  },
  {
    title: '1 · Con Defensa base 0, el ATQ no importa contra el Líder',
    html: 'Cualquier ataque al Líder conecta si el defensor no usa Combo (incluso con ATQ 0, porque 0 ≥ 0). Un Keese 1/1 quita la misma Vida que un Fantasma de Ganon 6/6, así que gana quien tenga <b>más atacantes</b>, no los mejores. Las partidas duran ~11 turnos (5-6 por jugador): el Mazo de Rupias nunca llega a 10 y las cartas de coste 5-6 casi no se juegan.<br>Simulado: defensa <b>0</b> → 11 turnos · <b>2</b> → 15 · <b>3</b> → 20 · <b>4</b> → 37 (10% acaba por mazo vacío) · <b>5</b> → roto (54% por mazo vacío). <b>Zona buena: 2-3.</b>',
    try: { leaderBaseDefense: 2 }, tryLabel: 'Defensa base 2',
  },
  {
    title: '2 · Ir segundo es mejor de lo que debería',
    html: 'Con las reglas del manual, el Primer Jugador gana solo <b>~37-41%</b>: la Rupia extra del Segundo Jugador más su robo valen más que empezar. Sin la Rupia extra se pasa al otro lado (<b>62%</b>). Mantener la Rupia y dejar que el Primer Jugador <b>sí robe</b> en su primer turno lo deja en <b>~45%</b>, casi parejo.',
    try: { firstPlayerSkipsDraw: false }, tryLabel: 'El Primer Jugador roba',
  },
  {
    title: '3 · [Impacto] en un Líder es el efecto más fuerte del juego',
    html: 'El Líder ataca cada turno, nunca recibe contraataque y (con defensa 0) siempre conecta. Con [Impacto 2] son <b>2 Vidas garantizadas por turno</b>. En la primera versión del set, Ganon Despierto con Impacto 2 ganaba <b>77-88%</b>; sin él, <b>59%</b>. Lo mismo vale para Equipamientos que den Impacto y se puedan anexar al Líder (Martillo Megatón): conviene que digan "solo Aliados" (<code>equipTo: "ally"</code>).',
  },
  {
    title: '4 · Contradicción sobre [Embestida]',
    html: 'La sección 4 dice que los Aliados recién jugados <i>pueden</i> atacar en su primer turno, pero el glosario define [Embestida] justamente para eso. El simulador usa por defecto que <b>hace falta Embestida</b>. Si eliges la otra opción, Embestida pierde su sentido.',
    try: { summoningSickness: false }, tryLabel: 'Todos atacan al entrar',
  },
  {
    title: '5 · Las habilidades del Líder compiten con su ataque',
    html: 'Agotar al Líder para usar su habilidad cuesta, en la práctica, ~1 Vida del rival (el ataque que no hace). Habilidades como "paga 1: roba 1" casi nunca compensan y la IA casi no las usa. Ideas: que no agoten pero se usen 1 vez por turno, o que sean claramente más fuertes que 1 Vida.',
  },
  {
    title: '6 · El orden de la Ventana de Respuesta no está definido',
    html: 'El simulador hace: <b>Bloqueo</b> (defensor) → <b>Respuestas</b> del atacante → <b>Respuestas</b> del defensor → <b>Combo</b> del atacante → <b>Combo</b> del defensor → daño. Cada uno responde una vez y el defensor siempre actúa último (ve el ATQ final). Conviene escribirlo así en el manual o definir otro orden.',
  },
  {
    title: '7 · Combo: "coste de combo" y Aliados enviados desde el campo',
    html: 'El manual menciona "pagando el coste de combo si lo indica", pero ninguna carta lo define: el simulador lo trata como <b>gratis</b>. Enviar un Aliado activo al Combo equivale a sacrificarlo: ¿cuenta como "destruido" para efectos "al ser destruido"? El simulador dice que <b>no</b>.',
  },
  {
    title: '8 · Hada en Botella: ¿coste 2 u Oculto 1?',
    html: 'La tabla le pone "Coste 2" y también "[Oculto 1]". El simulador solo permite jugarla <b>boca abajo por 1</b>. Ojo con su fuerza: dejar al Líder en 2 Vidas puede deshacer varios turnos de daño por 1 Rupia.',
  },
  {
    title: '9 · Poción Verde sale prácticamente gratis',
    html: 'Cuesta 1 Rupia verde y endereza 1 Rupia verde, la misma que la pagó. ¿Es intencionado? Si no, que enderece "otra" Rupia o que cueste 2.',
  },
  {
    title: '10 · Poción Azul es de las cartas más eficientes',
    html: 'Por 3 Rupias: [Curar 5] (sobre un Aliado sano activa [Vigor] +1 ATQ), +2 Vidas y roba 1. Tres efectos completos en una carta.',
  },
  {
    title: '11 · Leche Lon Lon sin contadores',
    html: 'El manual no dice qué pasa con un Santuario que se queda sin contadores. El simulador lo manda al Abismo (regla editable).',
  },
  {
    title: '12 · Colapso inmediato de la Zona Oculta',
    html: 'Si no tienes Aliados y colocas una carta boca abajo, la Regla de Colapso la destruye al momento (se comprueba "al final de cualquier resolución"). Es coherente, pero conviene decirlo de forma explícita.',
  },
];
