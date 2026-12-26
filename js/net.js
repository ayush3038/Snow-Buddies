// Peer-to-peer room connection via PeerJS:
// The first player with a room code hosts it; the second connects as a guest.

export function joinRoom(roomId, onStatus) {
  let peer = null;
  let conn = null;
  let handler = () => {};
  let state = {};

  const me = () => ({ sameTab: true, peer: peer.id, presence: state });

  function wire(c, isGuest) {
    conn = c;
    let first = true;
    c.on('open', () => {
      onStatus('');
      c.send(state);
    });
    c.on('data', (d) => {
      if (c !== conn || !d || typeof d !== 'object') return;
      const p = { peer: c.peer, sameTab: false, presence: d };
      handler({ joined: first ? [p] : [], updated: first ? [] : [p], peers: [me(), p] });
      first = false;
    });
    c.on('close', () => {
      if (c !== conn) return;
      conn = null;
      handler({ joined: [], updated: [], peers: [me()] });
      if (isGuest) retry();
    });
  }

  function retry() {
    const old = peer;
    peer = null;
    if (old) old.destroy();
    setTimeout(host, 2000);
  }

  function make(id, onOpen, onError) {
    const p = (peer = id ? new Peer(id) : new Peer());
    p.on('open', () => {
      onStatus('');
      onOpen(p);
    });
    p.on('disconnected', () => {
      if (p === peer && !p.destroyed) p.reconnect();
    });
    p.on('error', (e) => {
      if (p === peer) onError(e);
    });
    return p;
  }

  function host() {
    const p = make(
      roomId,
      () => {},
      (e) => {
        if (e.type === 'unavailable-id') {
          p.destroy();
          guest();
        } else {
          onStatus('connection problem: ' + e.type);
        }
      }
    );
    p.on('connection', (c) => {
      if (conn && conn.open) c.on('open', () => c.close());
      else wire(c, false);
    });
  }

  function guest() {
    make(
      null,
      (p) => wire(p.connect(roomId, { reliable: true }), true),
      (e) => {
        if (e.type === 'peer-unavailable') retry();
        else onStatus('connection problem: ' + e.type);
      }
    );
  }

  function cleanup() {
    if (peer && !peer.destroyed) peer.destroy();
    peer = null;
    conn = null;
  }

  window.addEventListener('pagehide', cleanup);
  host();

  return {
    onPeers: (fn) => {
      handler = fn;
    },
    peers: () => (peer ? [me()] : []),
    presence: (d) => {
      state = d;
      if (conn && conn.open) conn.send(d);
      return Promise.resolve();
    },
    destroy: () => {
      window.removeEventListener('pagehide', cleanup);
      cleanup();
    }
  };
}
