// SHIESTY — Sovereign's Reach | Option A Hybrid Authoritative WebSocket Multiplayer Client
window.ShiestyMP = (() => {
  let ws = null;
  let clientId = null;
  let room = null;
  let inMatch = false;
  let connected = false;
  let rttMs = 0;
  let reconnectTimer = null;
  let pingTimer = null;
  let lastHeroSentAt = 0;
  let lastWorldSentAt = 0;
  let roomList = [];

  const handlers = {
    onConnection: [],
    onRoomState: [],
    onRoomList: [],
    onMatchStart: [],
    onPeerHero: [],
    onWorldState: [],
    onPeerEvent: [],
    onPeerLeft: [],
    onHostMigrated: [],
    onError: []
  };

  function emit(evt, data) {
    const arr = handlers[evt];
    if (!arr) return;
    for (let i = 0; i < arr.length; i++) {
      try { arr[i](data); } catch (_) {}
    }
  }

  function on(evt, fn) {
    if (handlers[evt] && typeof fn === 'function') handlers[evt].push(fn);
  }

  function wsUrl() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}`;
  }

  function send(payload) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try { ws.send(JSON.stringify(payload)); return true; } catch (_) { return false; }
  }

  function connect() {
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
    try {
      ws = new WebSocket(wsUrl());
    } catch (_) {
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      connected = true;
      emit('onConnection', getState());
      send({ type: 'list_rooms' });
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        send({ type: 'ping', t: performance.now() });
      }, 3000);
      send({ type: 'ping', t: performance.now() });
    };

    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      switch (msg.type) {
        case 'welcome':
          clientId = msg.id;
          emit('onConnection', getState());
          break;
        case 'pong':
          if (typeof msg.t === 'number') rttMs = Math.max(1, Math.round(performance.now() - msg.t));
          emit('onConnection', getState());
          break;
        case 'room_list':
          roomList = Array.isArray(msg.rooms) ? msg.rooms : [];
          emit('onRoomList', roomList);
          break;
        case 'room_joined':
        case 'room_state':
          room = msg.room || null;
          if (room && room.hostId === clientId && window.ShiestySupabase) {
            window.ShiestySupabase.upsertLobby(room);
          }
          emit('onRoomState', room);
          break;
        case 'room_error':
          emit('onError', msg.error || 'Room error');
          break;
        case 'match_start':
          inMatch = true;
          if (msg.room) room = msg.room;
          if (room && room.hostId === clientId && window.ShiestySupabase) {
            window.ShiestySupabase.upsertLobby({ ...room, status: 'in_match' });
          }
          emit('onMatchStart', msg);
          break;
        case 'mp_hero':
          emit('onPeerHero', msg);
          break;
        case 'mp_world':
          emit('onWorldState', msg);
          break;
        case 'mp_event':
          emit('onPeerEvent', msg);
          break;
        case 'peer_left':
          if (msg.room) room = msg.room;
          emit('onPeerLeft', msg);
          emit('onRoomState', room);
          break;
        case 'host_migrated':
          if (room) room.hostId = msg.hostId;
          emit('onHostMigrated', msg);
          emit('onRoomState', room);
          break;
      }
    };

    ws.onclose = () => {
      connected = false;
      if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
      emit('onConnection', getState());
      scheduleReconnect();
    };

    ws.onerror = () => {
      try { ws.close(); } catch (_) {}
    };
  }

  function scheduleReconnect() {
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, 2500);
  }

  function getState() {
    const isHost = Boolean(room && clientId && room.hostId === clientId);
    return { connected, clientId, room, roomList, inMatch, isHost, rttMs };
  }

  function identity() {
    const sb = window.ShiestySupabase ? window.ShiestySupabase.getState() : null;
    return {
      displayName: sb?.displayName || 'Warden',
      userId: sb?.user?.id || null
    };
  }

  function listRooms() {
    connect();
    return send({ type: 'list_rooms' });
  }

  function createRoom(opts = {}) {
    connect();
    const id = identity();
    return send({
      type: 'create_room',
      displayName: opts.displayName || id.displayName,
      userId: id.userId,
      champId: opts.champId || 'jb',
      lane: opts.lane || 'top',
      mode: opts.mode || 'top'
    });
  }

  function joinRoom(roomCode, opts = {}) {
    connect();
    const id = identity();
    const code = String(roomCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!code) { emit('onError', 'Enter a valid room code.'); return false; }
    return send({
      type: 'join_room',
      roomCode: code,
      displayName: opts.displayName || id.displayName,
      userId: id.userId,
      champId: opts.champId || 'jb',
      lane: opts.lane || 'top'
    });
  }

  function leaveRoom() {
    const oldCode = room?.roomCode;
    const wasHost = Boolean(room && clientId && room.hostId === clientId);
    send({ type: 'leave_room' });
    room = null;
    inMatch = false;
    if (wasHost && oldCode && window.ShiestySupabase) window.ShiestySupabase.closeLobby(oldCode);
    emit('onRoomState', null);
  }

  function updateSlot(patch = {}) {
    return send({ type: 'update_slot', ...patch });
  }

  function startMatch() {
    return send({ type: 'start_match' });
  }

  function markMatchEnded() {
    inMatch = false;
  }

  function sendHeroState(hero) {
    if (!inMatch || !room) return;
    const now = performance.now();
    if (now - lastHeroSentAt < 50) return; // 20 Hz
    lastHeroSentAt = now;
    send({ type: 'mp_hero', hero });
  }

  function sendWorldState(world) {
    if (!inMatch || !room || room.hostId !== clientId) return;
    const now = performance.now();
    if (now - lastWorldSentAt < 100) return; // 10 Hz host-authoritative
    lastWorldSentAt = now;
    send({ type: 'mp_world', world });
  }

  function sendEvent(ev) {
    if (!inMatch || !room) return;
    send({ type: 'mp_event', event: ev });
  }

  function getInviteUrl() {
    if (!room?.roomCode) return location.origin;
    return `${location.origin}/?room=${encodeURIComponent(room.roomCode)}`;
  }

  return {
    connect,
    on,
    getState,
    listRooms,
    createRoom,
    joinRoom,
    leaveRoom,
    updateSlot,
    startMatch,
    markMatchEnded,
    sendHeroState,
    sendWorldState,
    sendEvent,
    getInviteUrl
  };
})();
