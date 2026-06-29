function register(ws, ctx) {
  const { registry } = ctx;

  ws._on('party:start', (data) => {
    const room = ws._currentRoom || registry.getRoomForPlayer(ws._playerId);
    if (!room) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '不在房间中' } }));
      return;
    }
    if (room.hostId !== ws._playerId) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '只有房主可以开始' } }));
      return;
    }
    const rounds = [3, 5, 7].includes(data.rounds) ? data.rounds : 5;
    const result = room.startParty(rounds);
    if (!result.ok) {
      ws.send(JSON.stringify({ type: 'error', data: { message: result.error } }));
    }
  });

  ws._on('game:start', (data) => {
    const room = ws._currentRoom || registry.getRoomForPlayer(ws._playerId);
    if (!room) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '不在房间中' } }));
      return;
    }
    if (room.hostId !== ws._playerId) {
      ws.send(JSON.stringify({ type: 'error', data: { message: '只有房主可以开始' } }));
      return;
    }
    if (data.gameId === 'soccer') {
      const result = room.startSoccer();
      if (!result.ok) ws.send(JSON.stringify({ type: 'error', data: { message: result.error } }));
    }
  });

  ws._on('game:input', (data) => {
    const room = ws._currentRoom || registry.getRoomForPlayer(ws._playerId);
    if (!room) return;
    room.handleGameInput(ws._playerId, data.action, data.payload || {});
  });
}

module.exports = { register };
