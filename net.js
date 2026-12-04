/* Conexión online entre dos jugadores (PeerJS / WebRTC, sin servidor propio).
   El anfitrión registra una sala con un código corto; el invitado se conecta a ese código. Después los mensajes
   viajan directo entre los dos navegadores. El servidor público de PeerJS solo sirve para que se encuentren. */
var HC = globalThis.HC = globalThis.HC || {};
(function () {
  const PREFIX = 'hyrule-chronicles-tcg-';
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sin O/0 ni I/1 para dictarlo sin confusiones
  const code5 = () => Array.from({ length: 5 }, () => ABC[(Math.random() * ABC.length) | 0]).join('');
  let peer = null, conn = null, on = () => {};

  function wire(c) {
    if (conn && conn !== c) { try { conn.close(); } catch (e) { /* ya cerrada */ } }
    conn = c;
    c.on('open', () => on({ type: 'conn' }));
    c.on('data', d => { if (conn === c) on({ type: 'msg', data: d }); });
    c.on('close', () => { if (conn === c) { conn = null; on({ type: 'close' }); } });
    c.on('error', err => on({ type: 'error', err }));
  }

  function newPeer(id) {
    if (typeof Peer === 'undefined') throw new Error('No se cargó la librería de conexión (vendor/peerjs.min.js).');
    return id ? new Peer(id, { debug: 1 }) : new Peer({ debug: 1 });
  }

  const Net = HC.Net = {
    role: null, code: null,
    get connected() { return !!(conn && conn.open); },

    host(handler, tries = 0) {
      Net.close(); on = handler; Net.role = 'host';
      const code = code5();
      peer = newPeer(PREFIX + code);
      peer.on('open', () => { Net.code = code; on({ type: 'open', code }); });
      peer.on('connection', c => wire(c));
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* se reintenta solo */ } });
      peer.on('error', err => {
        if (err.type === 'unavailable-id' && tries < 5) return Net.host(handler, tries + 1);
        on({ type: 'error', err });
      });
    },

    join(code, handler) {
      Net.close(); on = handler; Net.role = 'guest';
      code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      Net.code = code;
      peer = newPeer();
      peer.on('open', () => wire(peer.connect(PREFIX + code, { reliable: true })));
      peer.on('error', err => on({ type: 'error', err }));
    },

    send(msg) { if (conn && conn.open) { conn.send(msg); return true; } return false; },

    close() {
      if (conn) { try { conn.close(); } catch (e) { /* nada */ } conn = null; }
      if (peer) { try { peer.destroy(); } catch (e) { /* nada */ } peer = null; }
      Net.role = null; Net.code = null;
    },

    errorText(err) {
      const t = err && err.type;
      if (t === 'peer-unavailable') return 'No existe una sala con ese código (o el anfitrión la cerró).';
      if (t === 'network' || t === 'server-error' || t === 'socket-error') return 'No hay conexión con el servidor de salas. Revisa tu internet.';
      if (t === 'browser-incompatible') return 'Este navegador no permite jugar online. Usa Chrome, Edge o Firefox.';
      return (err && err.message) || 'Error de conexión.';
    },
  };
})();
