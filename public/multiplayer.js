// SHIESTY — Sovereign's Reach | Option A Hybrid Authoritative WebSocket Multiplayer Client
// Automatically falls back to Supabase Realtime Broadcast + Presence on static hosts (GitHub Pages)!
window.ShiestyMP = (() => {
  const _params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams('');
  const WS_OVERRIDE = (_params.get('ws') || '').trim();
  const IS_STATIC_HOST = typeof location !== 'undefined' && location.hostname.endsWith('.github.io');
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  let mode = (!WS_OVERRIDE && IS_STATIC_HOST) ? 'supabase' : 'ws';
  let ws = null;
  let wsFailCount = 0;
  let rtChannel = null;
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
    if (WS_OVERRIDE) return WS_OVERRIDE;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${location.host}`;
  }

  function send(payload) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try { ws.send(JSON.stringify(payload)); return true; } catch (_) { return false; }
  }

  function getSupabaseClient() {
    return window.ShiestySupabase && typeof window.ShiestySupabase.getClient === 'function'
      ? window.ShiestySupabase.getClient()
      : null;
  }

  function waitForSupabaseClient(maxWaitMs = 4500) {
    const immediate = getSupabaseClient();
    if (immediate) return Promise.resolve(immediate);
    return new Promise((resolve) => {
      const started = Date.now();
      const iv = setInterval(() => {
        const c = getSupabaseClient();
        if (c || Date.now() - started >= maxWaitMs) {
          clearInterval(iv);
          resolve(c || null);
        }
      }, 150);
    });
  }

  function activateSupabase() {
    mode = 'supabase';
    if (!clientId || !String(clientId).startsWith('sb_')) {
      clientId = `sb_${Math.random().toString(36).slice(2, 10)}`;
    }
    const c = getSupabaseClient();
    if (c) {
      connected = true;
      rttMs = 35;
      emit('onConnection', getState());
      listRooms();
      return;
    }
    waitForSupabaseClient().then((readyClient) => {
      if (readyClient) {
        connected = true;
        rttMs = 35;
        emit('onConnection', getState());
        listRooms();
      } else {
        connected = false;
        emit('onConnection', getState());
      }
    });
  }

  function genRoomCode() {
    let out = '';
    for (let i = 0; i < 6; i++) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return out;
  }

  function leaveRealtimeChannel() {
    if (!rtChannel) return;
    const oldCh = rtChannel;
    rtChannel = null;
    try {
      const sbClient = getSupabaseClient();
      if (sbClient && typeof sbClient.removeChannel === 'function') sbClient.removeChannel(oldCh);
      else if (typeof oldCh.unsubscribe === 'function') oldCh.unsubscribe();
    } catch (_) {}
  }

  function rtBroadcast(event, payload) {
    if (!rtChannel) return false;
    try {
      rtChannel.send({ type: 'broadcast', event, payload });
      return true;
    } catch (_) {
      return false;
    }
  }

  function handlePeerDeparture(goneId) {
    if (!room || !goneId) return;
    const idx = (room.players || []).findIndex((p) => p.id === goneId);
    if (idx === -1) return;
    room.players.splice(idx, 1);
    emit('onPeerLeft', { id: goneId, room });
    if (room.hostId === goneId && room.players.length > 0) {
      room.hostId = room.players[0].id;
      emit('onHostMigrated', { hostId: room.hostId });
      if (room.hostId === clientId && window.ShiestySupabase) {
        window.ShiestySupabase.upsertLobby(room);
      }
    } else if (room.hostId === clientId && window.ShiestySupabase) {
      window.ShiestySupabase.upsertLobby(room);
    }
    emit('onRoomState', room);
  }

  function subscribeRealtimeRoom(code, onSubscribed) {
    leaveRealtimeChannel();
    waitForSupabaseClient().then((sbClient) => {
      if (!sbClient) {
        emit('onError', 'Supabase Realtime unavailable.');
        return;
      }
      if (!clientId || !String(clientId).startsWith('sb_')) {
        clientId = `sb_${Math.random().toString(36).slice(2, 10)}`;
      }
      connected = true;
      rttMs = 35;
      emit('onConnection', getState());

      const ch = sbClient.channel(`shiesty_room_${code}`, {
        config: { broadcast: { self: false }, presence: { key: clientId } }
      });

      ch.on('broadcast', { event: 'rt_join_req' }, ({ payload }) => {
        if (!room || room.hostId !== clientId || !payload || !payload.id) return;
        if (!Array.isArray(room.players)) room.players = [];
        let slot = room.players.find((p) => p.id === payload.id);
        if (!slot) {
          if (room.players.length >= 8) return;
          const blueC = room.players.filter((p) => p.team === 'blue').length;
          const redC = room.players.filter((p) => p.team === 'red').length;
          slot = {
            id: payload.id,
            displayName: payload.displayName || 'Warden',
            userId: payload.userId || null,
            champId: payload.champId || 'jb',
            team: blueC <= redC ? 'blue' : 'red',
            lane: payload.lane || 'top',
            ready: true
          };
          room.players.push(slot);
        } else {
          slot.displayName = payload.displayName || slot.displayName;
          slot.userId = payload.userId || slot.userId;
          slot.champId = payload.champId || slot.champId;
          slot.lane = payload.lane || slot.lane;
        }
        if (window.ShiestySupabase) window.ShiestySupabase.upsertLobby(room);
        rtBroadcast('rt_room_state', { room });
        emit('onRoomState', room);
      });

      ch.on('broadcast', { event: 'rt_room_state' }, ({ payload }) => {
        if (!payload || !payload.room) return;
        room = payload.room;
        emit('onRoomState', room);
      });

      ch.on('broadcast', { event: 'rt_update_slot' }, ({ payload }) => {
        if (!room || room.hostId !== clientId || !payload || !payload.id) return;
        const slot = (room.players || []).find((p) => p.id === payload.id);
        if (!slot) return;
        const pt = payload.patch || {};
        if (pt.champId) slot.champId = pt.champId;
        if (pt.lane) slot.lane = pt.lane;
        if (pt.team === 'blue' || pt.team === 'red') slot.team = pt.team;
        if (typeof pt.ready === 'boolean') slot.ready = pt.ready;
        if (pt.displayName) slot.displayName = pt.displayName;
        if (window.ShiestySupabase) window.ShiestySupabase.upsertLobby(room);
        rtBroadcast('rt_room_state', { room });
        emit('onRoomState', room);
      });

      ch.on('broadcast', { event: 'rt_match_start' }, ({ payload }) => {
        if (!payload) return;
        inMatch = true;
        if (payload.room) room = payload.room;
        emit('onMatchStart', { room, matchSeed: payload.matchSeed });
      });

      ch.on('broadcast', { event: 'rt_leave' }, ({ payload }) => {
        if (payload && payload.id) handlePeerDeparture(payload.id);
      });

      ch.on('broadcast', { event: 'mp_hero' }, ({ payload }) => {
        if (payload && payload.hero) emit('onPeerHero', { fromId: payload.fromId, hero: payload.hero });
      });

      ch.on('broadcast', { event: 'mp_world' }, ({ payload }) => {
        if (payload && payload.world) emit('onWorldState', { world: payload.world });
      });

      ch.on('broadcast', { event: 'mp_event' }, ({ payload }) => {
        if (payload && payload.event) emit('onPeerEvent', { fromId: payload.fromId, event: payload.event });
      });

      ch.on('presence', { event: 'leave' }, ({ key }) => {
        if (key && key !== clientId) handlePeerDeparture(key);
      });

      rtChannel = ch;
      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          try { await ch.track({ id: clientId }); } catch (_) {}
          if (typeof onSubscribed === 'function') onSubscribed();
        }
      });
    });
  }

  function connect() {
    if (mode === 'supabase') {
      if (!connected) activateSupabase();
      return;
    }
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
    try {
      ws = new WebSocket(wsUrl());
    } catch (_) {
      wsFailCount++;
      if (!WS_OVERRIDE && wsFailCount >= 2) { activateSupabase(); return; }
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      wsFailCount = 0;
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
      const wasConnected = connected;
      connected = false;
      if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
      if (!wasConnected) wsFailCount++;
      emit('onConnection', getState());
      if (!WS_OVERRIDE && wsFailCount >= 2) {
        ws = null;
        activateSupabase();
        return;
      }
      scheduleReconnect();
    };

    ws.onerror = () => {
      try { ws.close(); } catch (_) {}
    };
  }

  function scheduleReconnect() {
    if (mode === 'supabase' || reconnectTimer) return;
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
    if (mode === 'supabase') {
      if (!window.ShiestySupabase || typeof window.ShiestySupabase.fetchOpenLobbies !== 'function') return false;
      window.ShiestySupabase.fetchOpenLobbies().then((rows) => {
        roomList = (rows || []).map((r) => ({
          roomCode: r.room_code,
          hostName: r.host_name,
          mode: r.mode,
          playerCount: r.player_count,
          maxPlayers: r.max_players,
          status: r.status
        }));
        emit('onRoomList', roomList);
      }).catch(() => {});
      return true;
    }
    connect();
    return send({ type: 'list_rooms' });
  }

  function createRoom(opts = {}) {
    const id = identity();
    if (mode === 'supabase') {
      if (!clientId || !String(clientId).startsWith('sb_')) {
        clientId = `sb_${Math.random().toString(36).slice(2, 10)}`;
      }
      const code = genRoomCode();
      room = {
        roomCode: code,
        hostId: clientId,
        mode: opts.mode || 'top',
        status: 'lobby',
        players: [{
          id: clientId,
          displayName: opts.displayName || id.displayName,
          userId: id.userId,
          champId: opts.champId || 'jb',
          team: 'blue',
          lane: opts.lane || 'top',
          ready: true
        }]
      };
      inMatch = false;
      subscribeRealtimeRoom(code, () => {
        if (window.ShiestySupabase) window.ShiestySupabase.upsertLobby(room);
        emit('onRoomState', room);
      });
      return true;
    }
    connect();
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
    const id = identity();
    const code = String(roomCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!code) { emit('onError', 'Enter a valid room code.'); return false; }
    if (mode === 'supabase') {
      if (!clientId || !String(clientId).startsWith('sb_')) {
        clientId = `sb_${Math.random().toString(36).slice(2, 10)}`;
      }
      inMatch = false;
      subscribeRealtimeRoom(code, () => {
        rtBroadcast('rt_join_req', {
          id: clientId,
          displayName: opts.displayName || id.displayName,
          userId: id.userId,
          champId: opts.champId || 'jb',
          lane: opts.lane || 'top'
        });
      });
      return true;
    }
    connect();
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
    if (mode === 'supabase') {
      rtBroadcast('rt_leave', { id: clientId });
      leaveRealtimeChannel();
    } else {
      send({ type: 'leave_room' });
    }
    room = null;
    inMatch = false;
    if (wasHost && oldCode && window.ShiestySupabase) window.ShiestySupabase.closeLobby(oldCode);
    emit('onRoomState', null);
  }

  function updateSlot(patch = {}) {
    if (mode === 'supabase') {
      if (!room) return false;
      if (room.hostId === clientId) {
        const slot = (room.players || []).find((p) => p.id === clientId);
        if (slot) {
          if (patch.champId) slot.champId = patch.champId;
          if (patch.lane) slot.lane = patch.lane;
          if (patch.team === 'blue' || patch.team === 'red') slot.team = patch.team;
          if (typeof patch.ready === 'boolean') slot.ready = patch.ready;
          if (patch.displayName) slot.displayName = patch.displayName;
        }
        if (window.ShiestySupabase) window.ShiestySupabase.upsertLobby(room);
        rtBroadcast('rt_room_state', { room });
        emit('onRoomState', room);
        return true;
      }
      return rtBroadcast('rt_update_slot', { id: clientId, patch });
    }
    return send({ type: 'update_slot', ...patch });
  }

  function startMatch() {
    if (mode === 'supabase') {
      if (!room || room.hostId !== clientId) return false;
      room.status = 'in_match';
      const matchSeed = Math.floor(Math.random() * 2147483647);
      inMatch = true;
      if (window.ShiestySupabase) window.ShiestySupabase.upsertLobby({ ...room, status: 'in_match' });
      rtBroadcast('rt_match_start', { room, matchSeed });
      emit('onMatchStart', { room, matchSeed });
      return true;
    }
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
    if (mode === 'supabase') {
      rtBroadcast('mp_hero', { fromId: clientId, hero });
    } else {
      send({ type: 'mp_hero', hero });
    }
  }

  function sendWorldState(world) {
    if (!inMatch || !room || room.hostId !== clientId) return;
    const now = performance.now();
    if (now - lastWorldSentAt < 100) return; // 10 Hz host-authoritative
    lastWorldSentAt = now;
    if (mode === 'supabase') {
      rtBroadcast('mp_world', { world });
    } else {
      send({ type: 'mp_world', world });
    }
  }

  function sendEvent(ev) {
    if (!inMatch || !room) return;
    if (mode === 'supabase') {
      rtBroadcast('mp_event', { fromId: clientId, event: ev });
    } else {
      send({ type: 'mp_event', event: ev });
    }
  }

  function getInviteUrl() {
    const base = `${location.origin}${location.pathname}`;
    if (!room?.roomCode) return base;
    return `${base}?room=${encodeURIComponent(room.roomCode)}`;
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
