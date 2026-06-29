const crypto = require('crypto');
const { pickSoccerDive } = require('../ai/bots');

const FIELD_W = 400;
const FIELD_H = 600;
const TICK_MS = 50;

class SoccerGame {
  constructor(room, options = {}) {
    this.room = room;
    this.partyMode = !!options.partyMode;
    this.onEnd = options.onEnd || null;
    this.running = false;
    this.tickTimer = null;
    this.roundTimer = null;

    const players = room.getPlayerList().filter((p) => !p.isBot || true);
    this.playerIds = players.map((p) => p.id);
    this.attackerId = this.playerIds[0];
    this.defenderId = this.playerIds[1] || this.playerIds[0];

    this.score = {};
    for (const id of this.playerIds) this.score[id] = 0;

    this.round = 1;
    this.maxRounds = 5;
    this.timeLeft = 60;
    this.phase = 'playing';
    this.lastEvent = null;
    this.combo = 0;

    this.ball = { x: FIELD_W / 2, y: FIELD_H - 110, vx: 0, vy: 0, r: 12, moving: false };
    this.keeper = { x: FIELD_W / 2, y: 70, targetX: FIELD_W / 2, diveDir: 0, diveAnim: 0 };
    this.striker = { x: FIELD_W / 2, y: FIELD_H - 80, kickAnim: 0 };
    this.fieldW = FIELD_W;
    this.fieldH = FIELD_H;
    this.kickSeed = 0;
  }

  start() {
    this.running = true;
    this.resetPositions();
    this.broadcastState();
    this.tickTimer = setInterval(() => this.tick(), TICK_MS);
    this.roundTimer = setInterval(() => {
      if (!this.running) return;
      this.timeLeft -= 1;
      if (this.timeLeft <= 0) this.nextRound();
      else this.broadcastState();
    }, 1000);
    this.scheduleBotActions();
  }

  stop() {
    this.running = false;
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.roundTimer) clearInterval(this.roundTimer);
    this.tickTimer = null;
    this.roundTimer = null;
  }

  getRoleFor(playerId) {
    if (playerId === this.attackerId) return 'attack';
    if (playerId === this.defenderId) return 'defend';
    return 'spectate';
  }

  getState() {
    return {
      gameId: 'soccer',
      fieldW: this.fieldW,
      fieldH: this.fieldH,
      round: this.round,
      maxRounds: this.maxRounds,
      timeLeft: this.timeLeft,
      score: this.score,
      attackerId: this.attackerId,
      defenderId: this.defenderId,
      roles: Object.fromEntries(this.playerIds.map((id) => [id, this.getRoleFor(id)])),
      ball: { ...this.ball },
      keeper: { ...this.keeper },
      striker: { ...this.striker },
      lastEvent: this.lastEvent,
      phase: this.phase,
    };
  }

  broadcastState() {
    this.room.broadcast('game:state', this.getState());
    this.lastEvent = null;
  }

  handleInput(playerId, action, payload = {}) {
    if (!this.running || this.phase !== 'playing') return { ok: false };

    if (action === 'kick') {
      if (playerId !== this.attackerId) return { ok: false, error: '不是进攻方' };
      if (this.ball.moving) return { ok: false, error: '球在运动中' };
      this.kickSeed = crypto.randomInt(10000);
      if (payload.quickKick) {
        const targetX = this.fieldW / 2 + (this.seededRandom() - 0.5) * this.fieldW * 0.6;
        this.ball.vx = (targetX - this.ball.x) * 0.06 + (this.seededRandom() - 0.5) * 3;
        this.ball.vy = -12 - this.seededRandom() * 4;
      } else {
        const dx = payload.dragDx || 0;
        const dy = payload.dragDy || 0;
        const power = Math.min(Math.sqrt(dx * dx + dy * dy) * 0.12, 18);
        if (power < 2) return { ok: false, error: '力量不足' };
        const angle = Math.atan2(dy, dx);
        this.ball.vx = Math.cos(angle) * power + (this.seededRandom() - 0.5) * 2;
        this.ball.vy = Math.sin(angle) * power;
      }
      this.ball.moving = true;
      this.striker.kickAnim = 1;
      this.aiKeeperReact();
      this.broadcastState();
      return { ok: true };
    }

    if (action === 'dive') {
      if (playerId !== this.defenderId) return { ok: false, error: '不是防守方' };
      const dir = payload.direction;
      if (![-1, 0, 1].includes(dir)) return { ok: false };
      this.keeper.diveDir = dir;
      this.keeper.diveAnim = 1;
      this.keeper.targetX = Math.max(40, Math.min(this.fieldW - 40, this.keeper.x + dir * 80));
      this.broadcastState();
      return { ok: true };
    }

    return { ok: false };
  }

  seededRandom() {
    this.kickSeed = (this.kickSeed * 9301 + 49297) % 233280;
    return this.kickSeed / 233280;
  }

  aiKeeperReact() {
    const p = this.room.players.get(this.defenderId);
    if (p && !p.isBot) return;
    const reaction = 0.4 + this.seededRandom() * 0.4;
    this.keeper.targetX = this.ball.x + this.ball.vx * (this.fieldH - 80) / Math.abs(this.ball.vy || 1) * reaction;
    this.keeper.targetX = Math.max(40, Math.min(this.fieldW - 40, this.keeper.targetX));
    setTimeout(() => {
      const dir = pickSoccerDive(this.ball.vx, this.fieldW);
      this.handleInput(this.defenderId, 'dive', { direction: dir });
    }, 200 + this.seededRandom() * 400);
  }

  scheduleBotActions() {
    if (!this.running) return;
    const attacker = this.room.players.get(this.attackerId);
    if (attacker?.isBot && !this.ball.moving) {
      setTimeout(() => {
        if (!this.running || this.ball.moving) return;
        this.handleInput(this.attackerId, 'kick', { quickKick: true });
      }, 2500 + crypto.randomInt(2500));
    }
    setTimeout(() => this.scheduleBotActions(), 4000);
  }

  tick() {
    if (!this.running || !this.ball.moving) return;

    this.ball.x += this.ball.vx;
    this.ball.y += this.ball.vy;
    this.ball.vx *= 0.99;

    if (this.ball.x < this.ball.r || this.ball.x > this.fieldW - this.ball.r) {
      this.ball.vx *= -0.7;
      this.ball.x = Math.max(this.ball.r, Math.min(this.fieldW - this.ball.r, this.ball.x));
    }

    this.keeper.x += (this.keeper.targetX - this.keeper.x) * 0.08;
    if (this.keeper.diveAnim > 0) this.keeper.diveAnim -= 0.03;
    if (this.striker.kickAnim > 0) this.striker.kickAnim -= 0.05;

    if (this.ball.y < 90) {
      const goalLeft = this.fieldW / 2 - 80;
      const goalRight = this.fieldW / 2 + 80;
      if (this.ball.x > goalLeft && this.ball.x < goalRight && this.ball.y < 50) {
        const kDist = Math.abs(this.ball.x - this.keeper.x);
        if (kDist < 35 && this.keeper.diveAnim > 0) {
          this.lastEvent = { type: 'save', text: '🧤 扑救！' };
          this.combo = 0;
          this.score[this.defenderId] = (this.score[this.defenderId] || 0) + 1;
        } else {
          let pts = 1;
          this.combo += 1;
          if (this.combo >= 2) pts = 2;
          this.lastEvent = { type: 'goal', text: pts > 1 ? '⚽ Combo x2！' : '⚽ 进球！', points: pts };
          this.score[this.attackerId] = (this.score[this.attackerId] || 0) + pts;
        }
        this.ball.moving = false;
        setTimeout(() => this.resetPositions(), 800);
        this.broadcastState();
        return;
      }
    }

    if (this.ball.y < -20 || this.ball.y > this.fieldH + 20) {
      this.lastEvent = { type: 'miss', text: '💨 偏了！' };
      this.combo = 0;
      this.ball.moving = false;
      setTimeout(() => this.resetPositions(), 600);
    }

    this.broadcastState();
  }

  resetPositions() {
    this.striker.x = this.fieldW / 2;
    this.striker.y = this.fieldH - 80;
    this.striker.kickAnim = 0;
    this.keeper.x = this.fieldW / 2;
    this.keeper.y = 70;
    this.keeper.targetX = this.fieldW / 2;
    this.keeper.diveDir = 0;
    this.keeper.diveAnim = 0;
    this.ball.x = this.striker.x;
    this.ball.y = this.striker.y - 30;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.moving = false;
  }

  nextRound() {
    this.round += 1;
    if (this.round > this.maxRounds) {
      return this.endGame();
    }
    this.timeLeft = 60;
    const tmp = this.attackerId;
    this.attackerId = this.defenderId;
    this.defenderId = tmp;
    this.lastEvent = { type: 'swap', text: '换边！' };
    this.resetPositions();
    this.broadcastState();
  }

  endGame() {
    this.phase = 'ended';
    this.stop();
    const rankings = [...this.playerIds]
      .map((id) => ({
        playerId: id,
        name: this.room.players.get(id)?.name || id,
        score: this.score[id] || 0,
      }))
      .sort((a, b) => b.score - a.score);

    this.room.broadcast('game:end', { gameId: 'soccer', rankings });
    if (this.partyMode && this.onEnd) {
      this.onEnd(rankings);
    } else {
      this.room.status = 'waiting';
      this.room.currentGame = null;
      this.room.broadcastState();
    }
  }
}

module.exports = SoccerGame;
