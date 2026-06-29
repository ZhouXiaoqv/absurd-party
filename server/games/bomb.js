const crypto = require('crypto');
const { shouldBombPass } = require('../ai/bots');

const QUESTIONS = [
  '说一个动物', '说一种水果', '说一个颜色', '说一个国家',
  '说一部电影', '说一种食物', '说一个明星', '说一种运动',
];

class BombGame {
  constructor(room, options = {}) {
    this.room = room;
    this.partyMode = !!options.partyMode;
    this.onEnd = options.onEnd || null;
    this.running = false;

    const all = [...this.room.getPlayerList()].filter((p) => p.connected || p.isBot);
    this.alive = all.map((p) => p.id);
    this.holderIndex = 0;
    this.fuseTotal = 8 + crypto.randomInt(8);
    this.fuseLeft = this.fuseTotal;
    this.question = QUESTIONS[crypto.randomInt(QUESTIONS.length)];
    this.tickTimer = null;
    this.botTimer = null;
    this.lastEvent = null;
  }

  start() {
    this.running = true;
    this.broadcastState();
    this.tickTimer = setInterval(() => this.tick(), 1000);
    this.scheduleBot();
  }

  stop() {
    this.running = false;
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.botTimer) clearTimeout(this.botTimer);
  }

  currentHolder() {
    return this.alive[this.holderIndex % this.alive.length];
  }

  getState() {
    const holderId = this.currentHolder();
    const holder = this.room.players.get(holderId);
    return {
      gameId: 'bomb',
      alive: this.alive,
      holderId,
      holderName: holder?.name || '某人',
      fuseLeft: this.fuseLeft,
      fuseTotal: this.fuseTotal,
      question: this.question,
      lastEvent: this.lastEvent,
      phase: this.running ? 'playing' : 'ended',
    };
  }

  broadcastState() {
    this.room.broadcast('game:state', this.getState());
    this.lastEvent = null;
  }

  handleInput(playerId, action, payload = {}) {
    if (!this.running) return { ok: false };
    if (action !== 'pass') return { ok: false };
    if (playerId !== this.currentHolder()) return { ok: false, error: '还没轮到你' };

    this.holderIndex = (this.holderIndex + 1) % this.alive.length;
    this.question = QUESTIONS[crypto.randomInt(QUESTIONS.length)];
    this.fuseLeft = Math.max(1, this.fuseLeft - 1);
    this.lastEvent = { type: 'pass', from: playerId };
    this.broadcastState();
    this.scheduleBot();
    return { ok: true };
  }

  tick() {
    if (!this.running) return;
    this.fuseLeft -= 1;
    if (this.fuseLeft <= 0) {
      const victim = this.currentHolder();
      this.alive = this.alive.filter((id) => id !== victim);
      this.lastEvent = { type: 'boom', victimId: victim, text: '💥 炸了！' };
      this.fuseTotal = 6 + crypto.randomInt(6);
      this.fuseLeft = this.fuseTotal;
      this.holderIndex = this.holderIndex % Math.max(1, this.alive.length);

      if (this.alive.length <= 1) {
        this.broadcastState();
        return this.endGame();
      }
    }
    this.broadcastState();
    this.scheduleBot();
  }

  scheduleBot() {
    if (!this.running) return;
    if (this.botTimer) clearTimeout(this.botTimer);
    const hid = this.currentHolder();
    const p = this.room.players.get(hid);
    if (!p?.isBot) return;

    this.botTimer = setTimeout(() => {
      if (!this.running) return;
      if (shouldBombPass(this.fuseLeft, this.alive.length)) {
        this.handleInput(hid, 'pass', {});
      }
    }, 500 + crypto.randomInt(1500));
  }

  endGame() {
    this.stop();
    const winnerId = this.alive[0];
    const rankings = this.room.getPlayerList()
      .map((p) => ({
        playerId: p.id,
        name: p.name,
        score: p.id === winnerId ? 1 : 0,
      }))
      .sort((a, b) => b.score - a.score);

    this.room.broadcast('game:end', { gameId: 'bomb', rankings, winnerId });
    if (this.partyMode && this.onEnd) this.onEnd(rankings);
    else {
      this.room.status = 'waiting';
      this.room.currentGame = null;
      this.room.broadcastState();
    }
  }
}

module.exports = BombGame;
