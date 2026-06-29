const path = require('path');
const { httpServer } = require('./http');
const { WebSocketManager } = require('./ws');
const { RoomRegistry } = require('./registry');
const { UserStore } = require('./store/userStore');

const authHandler = require('./handlers/auth');
const lobbyHandler = require('./handlers/lobby');
const gameHandler = require('./handlers/game');
const petHandler = require('./handlers/pet');

const PORT = process.env.PORT || 5100;

const userStore = new UserStore();
const registry = new RoomRegistry();
const wsManager = new WebSocketManager(httpServer);

setInterval(() => registry.cleanup(), 60000);

wsManager.wss.on('connection', (ws) => {
  ws._playerId = null;
  ws._userId = null;
  ws._currentRoom = null;
  ws.lastPongAt = Date.now();
  ws.isAlive = true;

  const messageHandlers = {};
  ws._on = (type, handler) => { messageHandlers[type] = handler; };

  ws.on('pong', () => {
    ws.isAlive = true;
    ws.lastPongAt = Date.now();
  });

  const ctx = { userStore, registry, wsManager };

  authHandler.register(ws, ctx);
  lobbyHandler.register(ws, ctx);
  gameHandler.register(ws, ctx);
  petHandler.register(ws, ctx);

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      ws.send(JSON.stringify({ type: 'error', data: { message: '无效的消息格式' } }));
      return;
    }

    const { type, data = {} } = msg;
    const handler = messageHandlers[type];
    if (handler) handler(data);
    else ws.send(JSON.stringify({ type: 'error', data: { message: `未知消息类型: ${type}` } }));
  });

  ws.on('close', () => {
    if (!ws._playerId) return;
    wsManager.playerSockets.delete(ws._playerId);
    wsManager.broadcastOnlineCount();
    if (!ws._currentRoom) return;
    wsManager.schedulePendingDisconnect(ws._playerId, ws._currentRoom, ws);
  });

  wsManager.broadcastOnlineCount();
});

wsManager.start();

httpServer.listen(PORT, () => {
  console.log(`荒诞派对服务已启动 http://localhost:${PORT}`);
  console.log(`静态资源: ${path.join(__dirname, '..', 'public')}`);
});

module.exports = { httpServer };
