const crypto = require('crypto');
const { awardPartyPoints } = require('./games/base');

class PartyController {
  constructor(room, options = {}) {
    this.room = room;
    this.totalRounds = options.totalRounds || 5;
    this.currentRound = 0;
    this.phase = 'idle';
    this.scores = new Map();
    this.currentGame = null;
    this.currentGameId = null;
    this.spinResult = null;

    for (const p of room.getPlayerList()) {
      this.scores.set(p.id, { playerId: p.id, name: p.name, total: 0 });
    }
  }

  getPublicState() {
    return {
      phase: this.phase,
      currentRound: this.currentRound,
      totalRounds: this.totalRounds,
      scores: [...this.scores.values()].sort((a, b) => b.total - a.total),
      currentGameId: this.currentGameId,
      spinResult: this.spinResult,
    };
  }

  start() {
    this.phase = 'ready';
    this.room.broadcast('party:ready', this.getPublicState());
    this.spinNext();
  }

  spinNext() {
    if (this.currentRound >= this.totalRounds) {
      return this.finish();
    }
    this.currentRound += 1;
    this.phase = 'spinning';
    const games = require('./games/base').IMPLEMENTED_GAMES;
    const idx = crypto.randomInt(games.length);
    this.currentGameId = games[idx];
    const meta = require('./games/base').GAME_META[this.currentGameId];
    this.spinResult = { gameId: this.currentGameId, label: meta.label, round: this.currentRound };

    this.room.broadcast('party:spin', {
      ...this.spinResult,
      scores: [...this.scores.values()].sort((a, b) => b.total - a.total),
    });

    setTimeout(() => this.startMiniGame(), 2000);
  }

  startMiniGame() {
    this.phase = 'playing';
    const { createGame } = require('./games/base');
    if (this.currentGame) this.currentGame.stop();
    this.currentGame = createGame(this.currentGameId, this.room, {
      partyMode: true,
      onEnd: (rankings) => this.onMiniGameEnd(rankings),
    });
    this.currentGame.start();
    this.room.broadcastState();
  }

  onMiniGameEnd(rankings) {
    this.phase = 'scoring';
    const awarded = awardPartyPoints(rankings);
    for (const a of awarded) {
      const s = this.scores.get(a.playerId);
      if (s) s.total += a.roundPoints;
    }

    this.room.broadcast('party:score', {
      round: this.currentRound,
      rankings: awarded,
      scores: [...this.scores.values()].sort((a, b) => b.total - a.total),
    });

    this.currentGame = null;
    this.currentGameId = null;

    if (this.currentRound >= this.totalRounds) {
      setTimeout(() => this.finish(), 2500);
    } else {
      setTimeout(() => this.spinNext(), 3000);
    }
  }

  finish() {
    this.phase = 'finished';
    this.room.status = 'waiting';
    const final = [...this.scores.values()].sort((a, b) => b.total - a.total);
    const rewards = final.map((f, i) => ({
      ...f,
      rank: i + 1,
      coins: i === 0 ? 200 : i === 1 ? 100 : 50,
    }));

    this.room.broadcast('party:final', { rankings: rewards });
    if (this.room.onGameEnd) this.room.onGameEnd(rewards);
    this.stop();
    this.room.party = null;
    this.room.broadcastState();
  }

  stop() {
    if (this.currentGame) {
      this.currentGame.stop();
      this.currentGame = null;
    }
  }
}

module.exports = { PartyController };
