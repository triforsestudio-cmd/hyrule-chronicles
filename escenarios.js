// Escenarios de la mesa: cada uno cambia el tapete de los dos jugadores, el brillo de las zonas y el tono del fondo.
// El arte vive en img/escenarios/<id>.jpg (lo genera escenarios/generar.py). Si un arte aún no existe,
// el escenario igual funciona con sus colores sobre un degradado de piedra.
(function () {
  const E = [
    { id: 'clasico',   nombre: 'Clásico (40 aniversario)', mat: 'img/playmat.jpg', matRival: 'img/playmat-rival.jpg', oscuro: 0.25,
      glow: '#3fdc8f', zona: '#08221a', linea: '#c9a94a', tinte: '#0b2a1f', fondo: '#1d3a2f' },
    { id: 'castillo',  nombre: 'Castillo de Hyrule',  oscuro: 0.6, glow: '#7fb2ff', zona: '#0d1730', linea: '#e3cd86', tinte: '#101a33', fondo: '#1d2a4a' },
    { id: 'tiempo',    nombre: 'Templo del Tiempo',   oscuro: 0.6, glow: '#bfe8ff', zona: '#151a22', linea: '#f3dc8e', tinte: '#1a2030', fondo: '#2a3242' },
    { id: 'kokiri',    nombre: 'Bosque Kokiri',       glow: '#9cff6a', zona: '#0f2210', linea: '#d9c58a', tinte: '#12280f', fondo: '#1e3a18' },
    { id: 'goron',     nombre: 'Ciudad Goron',        glow: '#ffb347', zona: '#2a1508', linea: '#e8b867', tinte: '#2e180a', fondo: '#4a2810' },
    { id: 'agua',      nombre: 'Templo del Agua',     oscuro: 0.45, glow: '#4fe6d8', zona: '#06201f', linea: '#d8c48a', tinte: '#071c1e', fondo: '#0c3236' },
    { id: 'ganon',     nombre: 'Castillo de Ganondorf', oscuro: 0.45, glow: '#ff3b3b', zona: '#120a16', linea: '#c9a24a', tinte: '#0e0812', fondo: '#1e1228' },
    { id: 'midna',     nombre: 'Templo de Midna',     oscuro: 0.4, glow: '#4ff3ff', zona: '#06161e', linea: '#8fe9f2', tinte: '#06121a', fondo: '#0b2330' },
  ];
  const KEY = 'hc.escenario';
  const hex = (h, a) => h + Math.round(a * 255).toString(16).padStart(2, '0');

  function aplicar(id) {
    const e = E.find((x) => x.id === id) || E[0];
    const r = document.documentElement.style;
    const mat = e.mat || `img/escenarios/${e.id}.jpg`;
    const matRival = e.matRival || `img/escenarios/${e.id}-rival.jpg`;
    r.setProperty('--mat0', `url('${mat}')`);
    r.setProperty('--mat1', `url('${matRival}')`);
    r.setProperty('--mat-tinte', hex(e.tinte, e.oscuro ?? 0.35));
    r.setProperty('--mat-glow', e.glow);
    r.setProperty('--mat-glow-s', hex(e.glow, 0.35));
    r.setProperty('--mat-zona', hex(e.zona, 0.6));
    r.setProperty('--mat-linea', hex(e.linea, 0.45));
    r.setProperty('--mat-fondo', e.fondo);
    document.documentElement.dataset.escenario = e.id;
    try { localStorage.setItem(KEY, e.id); } catch (err) { /* sin almacenamiento */ }
    const sel = document.getElementById('escenario');
    if (sel && sel.value !== e.id) sel.value = e.id;
  }

  function init() {
    const sel = document.getElementById('escenario');
    if (sel) {
      sel.innerHTML = E.map((e) => `<option value="${e.id}">${e.nombre}</option>`).join('');
      sel.addEventListener('change', () => aplicar(sel.value));
      // los escenarios cuyo arte aún no se ha generado quedan marcados como pendientes
      E.filter((e) => !e.mat).forEach((e) => {
        const img = new Image();
        img.onerror = () => { const o = sel.querySelector(`option[value="${e.id}"]`); if (o) o.textContent = `${e.nombre} (pendiente)`; };
        img.src = `img/escenarios/${e.id}.jpg`;
      });
    }
    let id = 'clasico';
    try { id = localStorage.getItem(KEY) || id; } catch (err) { /* sin almacenamiento */ }
    aplicar(id);
  }

  window.HC_ESCENARIOS = { lista: E, aplicar };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
