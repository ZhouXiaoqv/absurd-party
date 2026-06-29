const { PartyController } = require('./party');
const { createBot } = require('./ai/bots');

const ROOM_TTL = 30 * 60 * 1000;

function createRoom(code, hostId, hostName, options = {}) {
  return new Room(code, hostId, hostName, options);
}

class Room {
  constructor(code, hostId, hostName, options = {}) {
    this.code = code;
    this.hostId = hostId;
    this.name = options.name || `${hostName}的派对房`;
    this.mode = options.mode || 'party';
    this.maxPlayers = Math.min(8, Math.max(2, options.maxPlayers || 8));
    this.password = options.password || '';
    this.status = 'waiting';
    this.createdAt = Date.now();
    this.lastActiveAt = Date.now();
    this.players = new Map();
    this.party = null;
    this.currentGame = null;
    this.onBroadcast = null;
    this.onGameEnd = null;

    this.addPlayer(hostId, hostName, { isHost: true });
  }

  touch() {
    this.lastActiveAt = Date.now();
  }

  addPlayer(id, name, meta = {}) {
    if (this.players.size >= this.maxPlayers) return false;
    if (this.players.has(id)) return false;
    if (this.status === 'playing' && !meta.rejoin) return false;

    this.players.set(id, {
      id,
      name: name.slice(0, 16),
      avatar: meta.avatar || require('./registry').randomAvatar(),
      isBot: !!meta.isBot,
      connected: meta.connected !== false,
      isHost: id === this.hostId,
    });
    this.touch();
    return true;
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (this.players.size === 0) {
      this.status = 'closed';
      if (this.party) this.party.stop();
      if (this.currentGame) this.currentGame.stop();
      return;
    }
    if (id === this.hostId) {
      const next = this.players.values().next().value;
      if (next) {
        this.hostId = next.id;
        next.isHost = true;
      }
    }
    this.broadcastState();
    this.touch();
  }

  disconnectPlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    p.connected = false;
    this.broadcastState();
    this.touch();
  }

  reconnectPlayer(id, wsMeta = {}) {
    const p = this.players.get(id);
    if (!p) return false;
    p.connected = true;
    if (wsMeta.name) p.name = wsMeta.name.slice(0, 16);
    this.touch();
    return true;
  }

  getPlayerList() {
    return [...this.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isBot: p.isBot,
      connected: p.connected,
      isHost: p.id === this.hostId,
    }));
  }

  toLobbyInfo() {
    const list = this.getPlayerList();
    return {
      code: this.code,
      name: this.name,
      mode: this.mode,
      game: this.mode === 'soccer' ? '射门大作战' : '派对模式',
      players: list.length,
      max: this.maxPlayers,
      status: this.players.size >= this.maxPlayers ? 'full' : this.status,
      avatars: list.map((p) => p.avatar),
      hasPassword: !!this.password,
    };
  }

  broadcast(type, data) {
    if (this.onBroadcast) this.onBroadcast(type, data);
  }

  broadcastState() {
    this.broadcast('room:state', {
      code: this.code,
      name: this.name,
      mode: this.mode,
      hostId: this.hostId,
      status: this.status,
      players: this.getPlayerList(),
      party: this.party ? this.party.getPublicState() : null,
    });
  }

  ensureBots(minPlayers = 2) {
    while (this.players.size < minPlayers) {
      const bot = createBot();
      this.addPlayer(bot.id, bot.name, { isBot: true, avatar: bot.avatar });
    }
  }

  startSoccer() {
    if (this.status === 'playing') return { ok: false, error: '游戏进行中' };
    this.ensureBots(2);
    const SoccerGame = require('./games/soccer');
    this.status = 'playing';
    this.currentGame = new SoccerGame(this);
    this.currentGame.start();
    this.broadcastState();
    return { ok: true };
  }

  startParty(rounds = 5) {
    if (this.status === 'playing') return { ok: false, error: '游戏进行中' };
    this.ensureBots(3);
    this.status = 'playing';
    this.party = new PartyController(this, { totalRounds: rounds });
    this.party.start();
    this.broadcastState();
    return { ok: true };
  }

  handleGameInput(playerId, action, payload) {
    if (this.party && this.party.currentGame) {
      return this.party.currentGame.handleInput(playerId, action, payload);
    }
    if (this.currentGame) {
      return this.currentGame.handleInput(playerId, action, payload);
    }
    return { ok: false, error: '没有进行中的游戏' };
  }

  destroy() {
    if (this.party) this.party.stop();
    if (this.currentGame) this.currentGame.stop();
    this.status = 'closed';
  }
}

module.exports = { Room, createRoom, ROOM_TTL };
