const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const START_TIME = Date.now();
const PKG_VERSION = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8')).version || '1.0.0'; }
  catch (_) { return '1.0.0'; }
})();

function loadSupabaseConfig() {
  let fileCfg = {};
  try {
    const cfgPath = path.join(__dirname, 'supabase.config.json');
    if (fs.existsSync(cfgPath)) fileCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  } catch (_) {}
  return {
    supabaseUrl: String(process.env.SUPABASE_URL || fileCfg.supabaseUrl || '').trim(),
    supabasePublishableKey: String(process.env.SUPABASE_PUBLISHABLE_KEY || fileCfg.supabasePublishableKey || '').trim()
  };
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.hdr': 'application/octet-stream'
};

const COMPRESSIBLE_EXT = new Set(['.html', '.js', '.css', '.json', '.svg', '.glb', '.gltf']);
const gzipCache = new Map(); // filePath -> { mtimeMs, size, buf }

// Minimal RFC 6455 WebSocket frame helpers (zero external dependencies)
function encodeWSFrame(payloadInput, opcode = 0x1) {
  const payload = Buffer.isBuffer(payloadInput) ? payloadInput : Buffer.from(String(payloadInput), 'utf8');
  const len = payload.length;
  const firstByte = 0x80 | (opcode & 0x0f);
  let header;
  if (len < 126) {
    header = Buffer.from([firstByte, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = firstByte;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = firstByte;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function decodeWSFrames(buffer) {
  const messages = [];
  let offset = 0;
  while (offset + 2 <= buffer.length) {
    const opcode = buffer[offset] & 0x0f;
    const masked = (buffer[offset + 1] & 0x80) !== 0;
    let payloadLen = buffer[offset + 1] & 0x7f;
    let pos = offset + 2;

    if (payloadLen === 126) {
      if (pos + 2 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(pos);
      pos += 2;
    } else if (payloadLen === 127) {
      if (pos + 8 > buffer.length) break;
      payloadLen = Number(buffer.readBigUInt64BE(pos));
      pos += 8;
    }

    if (payloadLen > 1024 * 1024 * 2) {
      messages.push({ type: 'close' });
      break;
    }
    const maskLen = masked ? 4 : 0;
    if (pos + maskLen + payloadLen > buffer.length) break;

    let mask;
    if (masked) {
      mask = buffer.subarray(pos, pos + 4);
      pos += 4;
    }

    const data = Buffer.alloc(payloadLen);
    for (let i = 0; i < payloadLen; i++) {
      data[i] = masked ? buffer[pos + i] ^ mask[i % 4] : buffer[pos + i];
    }

    offset = pos + payloadLen;
    if (opcode === 0x8) messages.push({ type: 'close' });
    else if (opcode === 0x9) messages.push({ type: 'ping', data });
    else if (opcode === 0xa) messages.push({ type: 'pong', data });
    else if (opcode === 0x1) messages.push({ type: 'text', data: data.toString('utf8') });
  }
  return { messages, remaining: buffer.subarray(offset) };
}

// Option A Hybrid Authoritative Room Management
const rooms = new Map();
const clients = new Set();
let nextClientId = 1;

function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-6).toUpperCase();
}

function safeSend(socket, obj) {
  if (!socket || socket.destroyed) return;
  try { socket.write(encodeWSFrame(JSON.stringify(obj), 0x1)); } catch (_) {}
}

function serializeRoom(room) {
  if (!room) return null;
  const players = [];
  for (const c of room.clients.values()) {
    players.push({
      id: c.id,
      userId: c.userId || null,
      displayName: c.displayName || `Warden${c.id}`,
      champId: c.champId || 'jb',
      team: c.team || 'blue',
      lane: c.lane || 'top',
      ready: Boolean(c.ready),
      isHost: c.id === room.hostId
    });
  }
  return {
    roomCode: room.roomCode,
    hostId: room.hostId,
    hostName: players.find((p) => p.id === room.hostId)?.displayName || 'Host',
    mode: room.mode,
    status: room.status,
    maxPlayers: room.maxPlayers,
    matchSeed: room.matchSeed || null,
    players
  };
}

function listOpenRooms() {
  const out = [];
  for (const room of rooms.values()) {
    if (room.status === 'closed' || room.clients.size === 0) continue;
    out.push({
      roomCode: room.roomCode,
      hostName: room.clients.get(room.hostId)?.displayName || 'Host',
      mode: room.mode,
      status: room.status,
      playerCount: room.clients.size,
      maxPlayers: room.maxPlayers
    });
  }
  return out;
}

function broadcastRoom(room, payload, excludeId = null) {
  if (!room) return;
  const frame = encodeWSFrame(JSON.stringify(payload), 0x1);
  for (const c of room.clients.values()) {
    if (c.id !== excludeId && !c.socket.destroyed) {
      try { c.socket.write(frame); } catch (_) {}
    }
  }
}

function removeClientFromRoom(client) {
  const code = client.roomId;
  if (!code || !rooms.has(code)) {
    client.roomId = null;
    return;
  }
  const room = rooms.get(code);
  room.clients.delete(client.id);
  client.roomId = null;
  if (room.clients.size === 0) {
    rooms.delete(code);
    return;
  }
  let hostChanged = false;
  if (room.hostId === client.id) {
    const nextHost = room.clients.values().next().value;
    if (nextHost) {
      room.hostId = nextHost.id;
      hostChanged = true;
    }
  }
  const snap = serializeRoom(room);
  broadcastRoom(room, { type: 'peer_left', id: client.id, room: snap });
  if (hostChanged) {
    broadcastRoom(room, { type: 'host_migrated', hostId: room.hostId, room: snap });
  }
}

const server = http.createServer((req, res) => {
  const rawUrl = req.url || '/';
  const [urlPath, queryStr = ''] = rawUrl.split('?');
  const hasVersionTag = /(^|&)v=/.test(queryStr);

  if (urlPath === '/health') {
    const body = JSON.stringify({
      ok: true,
      version: PKG_VERSION,
      uptimeSec: Math.round((Date.now() - START_TIME) / 1000),
      rooms: rooms.size,
      onlinePlayers: clients.size
    });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    return res.end(body);
  }

  if (urlPath === '/api/config') {
    const body = JSON.stringify(loadSupabaseConfig());
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    return res.end(body);
  }

  if (urlPath === '/favicon.ico') {
    const icoPath = path.join(PUBLIC_DIR, 'favicon.ico');
    if (!fs.existsSync(icoPath)) {
      res.writeHead(204, { 'Cache-Control': 'public, max-age=86400' });
      return res.end();
    }
  }

  let filePath;
  if (urlPath === '/vendor/supabase/supabase.js') {
    filePath = path.join(__dirname, 'node_modules', '@supabase', 'supabase-js', 'dist', 'umd', 'supabase.js');
  } else if (urlPath.startsWith('/vendor/three/addons/')) {
    const rel = urlPath.replace('/vendor/three/addons/', '');
    const addonsBase = path.join(__dirname, 'node_modules', 'three', 'examples', 'jsm');
    filePath = path.join(addonsBase, rel);
    if (!filePath.startsWith(addonsBase)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
  } else if (urlPath.startsWith('/vendor/three/')) {
    const rel = urlPath.replace('/vendor/three/', '');
    const threeBase = path.join(__dirname, 'node_modules', 'three', 'build');
    filePath = path.join(threeBase, rel);
    if (!filePath.startsWith(threeBase)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
  } else {
    filePath = path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath);
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
  }

  fs.stat(filePath, (statErr, stat) => {
    if (statErr || !stat.isFile()) {
      res.writeHead(404, { 'X-Content-Type-Options': 'nosniff' });
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    const isHtml = ext === '.html';
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': (!isHtml && hasVersionTag) ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    };
    const acceptGzip = /\bgzip\b/i.test(req.headers['accept-encoding'] || '');
    if (acceptGzip && COMPRESSIBLE_EXT.has(ext) && stat.size > 1024) {
      const cached = gzipCache.get(filePath);
      if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
        headers['Content-Encoding'] = 'gzip';
        headers['Vary'] = 'Accept-Encoding';
        res.writeHead(200, headers);
        return res.end(cached.buf);
      }
      fs.readFile(filePath, (err, raw) => {
        if (err) {
          res.writeHead(500);
          return res.end('Read error');
        }
        zlib.gzip(raw, { level: 6 }, (zErr, gzBuf) => {
          if (zErr) {
            res.writeHead(200, headers);
            return res.end(raw);
          }
          if (gzipCache.size > 180) gzipCache.clear();
          gzipCache.set(filePath, { mtimeMs: stat.mtimeMs, size: stat.size, buf: gzBuf });
          headers['Content-Encoding'] = 'gzip';
          headers['Vary'] = 'Accept-Encoding';
          res.writeHead(200, headers);
          res.end(gzBuf);
        });
      });
      return;
    }

    fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(404);
        return res.end('Not found');
      }
      res.writeHead(200, headers);
      res.end(content);
    });
  });
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) return socket.destroy();

  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  if (typeof socket.setNoDelay === 'function') socket.setNoDelay(true);
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );

  const client = {
    id: String(nextClientId++),
    userId: null,
    displayName: 'Warden',
    champId: 'jb',
    lane: 'top',
    team: 'blue',
    ready: false,
    roomId: null,
    alive: true,
    socket
  };
  clients.add(client);
  let buf = Buffer.alloc(0);

  safeSend(socket, { type: 'welcome', id: client.id });

  socket.on('data', (chunk) => {
    client.alive = true;
    buf = Buffer.concat([buf, chunk]);
    const { messages, remaining } = decodeWSFrames(buf);
    buf = remaining;

    for (const msg of messages) {
      if (msg.type === 'close') {
        socket.end();
        return;
      }
      if (msg.type === 'ping') {
        try { socket.write(encodeWSFrame(msg.data, 0xa)); } catch (_) {}
        continue;
      }
      if (msg.type === 'pong') continue;
      if (msg.type !== 'text') continue;

      let data;
      try { data = JSON.parse(msg.data); } catch (_) { continue; }
      const kind = data.type;

      if (kind === 'ping') {
        safeSend(socket, { type: 'pong', t: data.t });
        continue;
      }
      if (kind === 'list_rooms') {
        safeSend(socket, { type: 'room_list', rooms: listOpenRooms() });
        continue;
      }
      if (kind === 'create_room') {
        removeClientFromRoom(client);
        const roomCode = makeRoomCode();
        client.displayName = String(data.displayName || `Warden${client.id}`).trim().slice(0, 24) || 'Warden';
        client.userId = data.userId ? String(data.userId).slice(0, 64) : null;
        client.champId = String(data.champId || 'jb').slice(0, 24);
        client.lane = data.lane === 'bot' ? 'bot' : 'top';
        client.team = 'blue';
        client.ready = true;
        client.roomId = roomCode;
        const room = {
          roomCode,
          hostId: client.id,
          mode: data.mode === 'bot' ? 'bot' : 'top',
          status: 'waiting',
          maxPlayers: 8,
          matchSeed: null,
          clients: new Map([[client.id, client]])
        };
        rooms.set(roomCode, room);
        safeSend(socket, { type: 'room_joined', room: serializeRoom(room) });
        continue;
      }
      if (kind === 'join_room' || kind === 'join') {
        const rawCode = String(data.roomCode || data.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
        const room = rooms.get(rawCode);
        if (!room) {
          safeSend(socket, { type: 'room_error', error: `Room "${rawCode}" not found.` });
          continue;
        }
        if (room.status !== 'waiting') {
          safeSend(socket, { type: 'room_error', error: `Room ${rawCode} is already in progress.` });
          continue;
        }
        if (room.clients.size >= room.maxPlayers) {
          safeSend(socket, { type: 'room_error', error: `Room ${rawCode} is full.` });
          continue;
        }
        removeClientFromRoom(client);
        let blues = 0, reds = 0;
        for (const p of room.clients.values()) { if (p.team === 'red') reds++; else blues++; }
        client.displayName = String(data.displayName || `Warden${client.id}`).trim().slice(0, 24) || 'Warden';
        client.userId = data.userId ? String(data.userId).slice(0, 64) : null;
        client.champId = String(data.champId || 'jb').slice(0, 24);
        client.lane = data.lane === 'bot' ? 'bot' : 'top';
        client.team = blues <= reds ? 'blue' : 'red';
        client.ready = false;
        client.roomId = rawCode;
        room.clients.set(client.id, client);
        const snap = serializeRoom(room);
        safeSend(socket, { type: 'room_joined', room: snap });
        broadcastRoom(room, { type: 'room_state', room: snap }, client.id);
        continue;
      }
      if (kind === 'leave_room') {
        removeClientFromRoom(client);
        safeSend(socket, { type: 'room_list', rooms: listOpenRooms() });
        continue;
      }
      if (kind === 'update_slot' && client.roomId && rooms.has(client.roomId)) {
        const room = rooms.get(client.roomId);
        if (data.champId) client.champId = String(data.champId).slice(0, 24);
        if (data.lane === 'top' || data.lane === 'bot') client.lane = data.lane;
        if (data.team === 'blue' || data.team === 'red') {
          let cnt = 0;
          for (const p of room.clients.values()) { if (p.id !== client.id && p.team === data.team) cnt++; }
          if (cnt < 4) client.team = data.team;
        }
        if (typeof data.ready === 'boolean') client.ready = data.ready;
        if (data.displayName) client.displayName = String(data.displayName).trim().slice(0, 24) || client.displayName;
        const snap = serializeRoom(room);
        broadcastRoom(room, { type: 'room_state', room: snap });
        continue;
      }
      if (kind === 'start_match' && client.roomId && rooms.has(client.roomId)) {
        const room = rooms.get(client.roomId);
        if (room.hostId !== client.id) {
          safeSend(socket, { type: 'room_error', error: 'Only the room host can launch the match.' });
          continue;
        }
        room.status = 'in_match';
        room.matchSeed = Math.floor(Math.random() * 1000000);
        const snap = serializeRoom(room);
        broadcastRoom(room, {
          type: 'match_start',
          roomCode: room.roomCode,
          matchSeed: room.matchSeed,
          mode: room.mode,
          hostId: room.hostId,
          humans: snap.players,
          room: snap
        });
        continue;
      }
      if (kind === 'mp_hero' && client.roomId && rooms.has(client.roomId)) {
        const room = rooms.get(client.roomId);
        broadcastRoom(room, { type: 'mp_hero', from: client.id, hero: data.hero }, client.id);
        continue;
      }
      if (kind === 'mp_world' && client.roomId && rooms.has(client.roomId)) {
        const room = rooms.get(client.roomId);
        if (room.hostId === client.id) {
          broadcastRoom(room, { type: 'mp_world', from: client.id, world: data.world }, client.id);
        }
        continue;
      }
      if (kind === 'mp_event' && client.roomId && rooms.has(client.roomId)) {
        const room = rooms.get(client.roomId);
        broadcastRoom(room, { type: 'mp_event', from: client.id, event: data.event }, client.id);
      }
    }
  });

  const cleanup = () => {
    clients.delete(client);
    removeClientFromRoom(client);
  };
  socket.on('close', cleanup);
  socket.on('error', cleanup);
});

// 30s RFC 6455 Ping Keepalive (prevents idle proxy disconnects on Fly/Render/Railway!)
const keepalive = setInterval(() => {
  for (const c of clients) {
    if (!c.alive || c.socket.destroyed) {
      clients.delete(c);
      removeClientFromRoom(c);
      try { c.socket.destroy(); } catch (_) {}
      continue;
    }
    c.alive = false;
    try { c.socket.write(encodeWSFrame(Buffer.alloc(0), 0x9)); } catch (_) {}
  }
}, 30000);
keepalive.unref();

server.listen(PORT, () => {
  console.log(`INKBRAWL server v${PKG_VERSION} running at http://localhost:${PORT}`);
});
