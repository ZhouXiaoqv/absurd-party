function register(ws, ctx) {
  const { registry, wsManager } = ctx;

  ws._on('lobby:list', () => {
    ws.send(JSON.stringify({
      type: 'lobby:rooms',
      data: { rooms: registry.listPublic() },
    }));
  });

  ws._on('room:create', (data) => {
    if (!ws._playerId) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '请先登录' } }));
      return;
    }
    if (registry.getRoomForPlayer(ws._playerId)) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '你已在房间中' } }));
      return;
    }

    const room = registry.create(ws._playerId, ws._playerName, {
      name: data.name,
      mode: data.mode || 'party',
      maxPlayers: data.maxPlayers || 8,
      password: data.password || '',
    });

    ws._currentRoom = room;
    room.onBroadcast = require('./auth').makeBroadcast(ctx, room);
    room.onGameEnd = require('./auth').makeGameEnd(ctx, room);

    ws.send(JSON.stringify({ type: 'room:created', data: { code: room.code } }));
    room.broadcastState();
    broadcastLobby(ctx);
  });

  ws._on('room:join', (data) => {
    if (!ws._playerId) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '请先登录' } }));
      return;
    }

    const existing = registry.getRoomForPlayer(ws._playerId);
    if (existing && existing.code !== data.code) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '你已在其他房间' } }));
      return;
    }

    const room = registry.get((data.code || '').toUpperCase());
    if (!room) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '房间不存在' } }));
      return;
    }
    if (room.password && room.password !== data.password) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '密码错误' } }));
      return;
    }
    if (room.players.size >= room.maxPlayers && !room.players.has(ws._playerId)) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '房间已满' } }));
      return;
    }

    if (!room.players.has(ws._playerId)) {
      room.addPlayer(ws._playerId, ws._playerName);
    } else {
      room.reconnectPlayer(ws._playerId, { name: ws._playerName });
    }

    ws._currentRoom = room;
    room.onBroadcast = require('./auth').makeBroadcast(ctx, room);
    room.onGameEnd = require('./auth').makeGameEnd(ctx, room);

    ws.send(JSON.stringify({ type: 'room:joined', data: { code: room.code } }));
    room.broadcastState();
    broadcastLobby(ctx);
  });

  ws._on('room:leave', () => {
    const room = ws._currentRoom || registry.getRoomForPlayer(ws._playerId);
    if (!room) return;
    room.removePlayer(ws._playerId);
    ws._currentRoom = null;
    if (room.players.size === 0) registry.remove(room.code);
    ws.send(JSON.stringify({ type: 'room:left', data: {} }));
    broadcastLobby(ctx);
  });
}

function broadcastLobby(ctx) {
  const msg = JSON.stringify({
    type: 'lobby:rooms',
    data: { rooms: ctx.registry.listPublic() },
  });
  ctx.wsManager.wss.clients.forEach((client) => {
    if (client.readyState === 1) client.send(msg);
  });
}

module.exports = { register, broadcastLobby };
