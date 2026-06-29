const crypto = require('crypto');

function register(ws, ctx) {
  const { userStore, wsManager } = ctx;

  ws._on('auth:join', (data) => {
    const name = (data.name || '沙雕玩家').trim().slice(0, 16);
    let user;
    if (data.userId && userStore.getUser(data.userId)) {
      user = userStore.getUser(data.userId);
      user.name = name;
      userStore.updateUser(user.id, { name });
    } else {
      user = userStore.createUser(name);
    }

    const income = userStore.collectOfflineIncome(user);
    const playerId = user.id;

    ws._playerId = playerId;
    ws._userId = user.id;
    ws._playerName = name;
    wsManager.playerSockets.set(playerId, ws);
    wsManager.clearPendingDisconnect(playerId);

    ws.send(JSON.stringify({
      type: 'auth:ok',
      data: {
        playerId,
        userId: user.id,
        name,
        pets: userStore.snapshot(user),
        offlineEarned: income.earned,
      },
    }));

    wsManager.broadcastOnlineCount();
    ws.send(JSON.stringify({
      type: 'lobby:rooms',
      data: { rooms: ctx.registry.listPublic() },
    }));
  });

  ws._on('auth:rejoin', (data) => {
    const userId = data.userId || ws._userId;
    const user = userStore.getUser(userId);
    if (!user) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '用户不存在' } }));
      return;
    }

    ws._playerId = user.id;
    ws._userId = user.id;
    ws._playerName = user.name;
    wsManager.playerSockets.set(user.id, ws);
    wsManager.clearPendingDisconnect(user.id);

    const room = ctx.registry.getRoomForPlayer(user.id);
    if (room) {
      room.reconnectPlayer(user.id, { name: user.name });
      ws._currentRoom = room;
      room.onBroadcast = makeBroadcast(ctx, room);
      room.onGameEnd = makeGameEnd(ctx, room);
      room.broadcastState();
      if (room.currentGame) {
        ws.send(JSON.stringify({ type: 'game:state', data: room.currentGame.getState() }));
      }
      if (room.party?.currentGame) {
        ws.send(JSON.stringify({ type: 'game:state', data: room.party.currentGame.getState() }));
      }
    }

    ws.send(JSON.stringify({
      type: 'auth:ok',
      data: {
        playerId: user.id,
        userId: user.id,
        name: user.name,
        rejoined: true,
        roomCode: room?.code || null,
        pets: userStore.snapshot(user),
      },
    }));
  });
}

function makeBroadcast(ctx, room) {
  return (type, data) => {
    for (const p of room.players.values()) {
      const sock = ctx.wsManager.playerSockets.get(p.id);
      if (sock && sock.readyState === 1) {
        sock.send(JSON.stringify({ type, data }));
      }
    }
  };
}

function makeGameEnd(ctx, room) {
  return (rankings) => {
    for (const r of rankings) {
      if (r.coins) ctx.userStore.addCoins(r.playerId, r.coins);
    }
  };
}

module.exports = { register, makeBroadcast, makeGameEnd };
