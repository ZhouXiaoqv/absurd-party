const crypto = require('crypto');
const { pickMemoryCard } = require('../ai/bots');

const EMOJIS = ['🥔', '🦆', '🧠', '💃', '🧅', '🐔', '⚽', '🎰'];

class MemoryGame {
  constructor(room, options = {}) {
    this.room = room;
    this.partyMode = !!options.partyMode;
    this.onEnd = options.onEnd || null;
    this.running = false;

    const all = [...this.room.getPlayerList()].filter((p) => p.connected || p.isBot);
    this.playerIds = all.slice(0, 4).map((p) => p.id);
    this.scores = Object.fromEntries(this.playerIds.map((id) => [id, 0]));
    this.turnIndex = 0;
    this.flipped = [];
    this.lock = false;

    const pairs = EMOJIS.slice(0, 8);
    const deck = [...pairs, ...pairs].map((emoji, i) => ({ id: i, emoji, matched: false }));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.cards = deck;
    this.botTimer = null;
  }

  start() {
    this.running = true;
    this.broadcastState();
    this.scheduleBot();
  }

  stop() {
    this.running = false;
    if (this.botTimer) clearTimeout(this.botTimer);
  }

  currentPlayerId() {
    return this.playerIds[this.turnIndex % this.playerIds.length];
  }

  getState() {
    const names = Object.fromEntries(
      this.playerIds.map((id) => [id, this.room.players.get(id)?.name || id.slice(0, 6)])
    );
    return {
      gameId: 'memory',
      cards: this.cards.map((c) => ({
        id: c.id,
        emoji: c.matched || this.flipped.includes(c.id) ? c.emoji : null,
        matched: c.matched,
      })),
      scores: this.scores,
      playerNames: names,
      currentPlayerId: this.currentPlayerId(),
      playerIds: this.playerIds,
      flipped: [...this.flipped],
      phase: this.running ? 'playing' : 'ended',
    };
  }

  broadcastState() {
    this.room.broadcast('game:state', this.getState());
  }

  handleInput(playerId, action, payload = {}) {
    if (!this.running || this.lock) return { ok: false };
    if (action !== 'flip') return { ok: false };
    if (playerId !== this.currentPlayerId()) return { ok: false };

    const idx = payload.index;
    const card = this.cards[idx];
    if (!card || card.matched || this.flipped.includes(idx)) return { ok: false };

    this.flipped.push(idx);
    this.broadcastState();

    if (this.flipped.length < 2) return { ok: true };

    this.lock = true;
    const [a, b] = this.flipped;
    const ca = this.cards[a];
    const cb = this.cards[b];

    setTimeout(() => {
      if (ca.emoji === cb.emoji) {
        ca.matched = true;
        cb.matched = true;
        this.scores[playerId] = (this.scores[playerId] || 0) + 1;
        this.flipped = [];
        this.lock = false;
        if (this.cards.every((c) => c.matched)) {
          this.endGame();
        } else {
          this.broadcastState();
          this.scheduleBot();
        }
      } else {
        this.flipped = [];
        this.turnIndex += 1;
        this.lock = false;
        this.broadcastState();
        this.scheduleBot();
      }
    }, 700);

    return { ok: true };
  }

  scheduleBot() {
    if (!this.running) return;
    if (this.botTimer) clearTimeout(this.botTimer);
    const pid = this.currentPlayerId();
    const p = this.room.players.get(pid);
    if (!p?.isBot) return;

    this.botTimer = setTimeout(() => {
      if (!this.running || this.lock) return;
      const idx = pickMemoryCard(this.cards, this.flipped);
      this.handleInput(pid, 'flip', { index: idx });
    }, 800 + crypto.randomInt(800));
  }

  endGame() {
    this.stop();
    const rankings = [...this.playerIds]
      .map((id) => ({
        playerId: id,
        name: this.room.players.get(id)?.name || id,
        score: this.scores[id] || 0,
      }))
      .sort((a, b) => b.score - a.score);

    this.room.broadcast('game:end', { gameId: 'memory', rankings });
    if (this.partyMode && this.onEnd) this.onEnd(rankings);
    else {
      this.room.status = 'waiting';
      this.room.currentGame = null;
      this.room.broadcastState();
    }
  }
}

module.exports = MemoryGame;
