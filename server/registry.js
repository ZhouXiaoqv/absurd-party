const crypto = require('crypto');

const AVATARS = ['😎', '🤡', '👻', '🦊', '🐸', '🎃', '🤖', '👽', '🦄', '🐙', '🥔', '🦆'];

function randomCode() {
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function randomAvatar() {
  return AVATARS[crypto.randomInt(AVATARS.length)];
}

class RoomRegistry {
  constructor() {
    this.rooms = new Map();
  }

  create(hostId, hostName, options = {}) {
    let code;
    do { code = randomCode(); } while (this.rooms.has(code));
    const room = require('./room').createRoom(code, hostId, hostName, options);
    this.rooms.set(code, room);
    return room;
  }

  get(code) {
    return this.rooms.get(code) || null;
  }

  getRoomForPlayer(playerId) {
    for (const room of this.rooms.values()) {
      if (room.players.has(playerId)) return room;
    }
    return null;
  }

  remove(code) {
    this.rooms.delete(code);
  }

  listPublic() {
    return [...this.rooms.values()]
      .filter((r) => !r.password && r.status !== 'closed')
      .map((r) => r.toLobbyInfo());
  }

  cleanup() {
    const now = Date.now();
    for (const [code, room] of this.rooms) {
      if (room.players.size === 0 && now - room.lastActiveAt > 30 * 60 * 1000) {
        room.destroy();
        this.rooms.delete(code);
      }
    }
  }
}

module.exports = { RoomRegistry, randomAvatar };
