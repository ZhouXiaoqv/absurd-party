import { Net } from '../net.js';
import { sfx, confetti } from '../app.js';

export class SoccerClient {
  constructor() {
    this.running = false;
    this.animFrame = null;
    this.state = null;
    this.dragStart = null;
    this.dragEnd = null;
    this.isDragging = false;
    this.canvas = null;
    this.ctx = null;
    this.cw = 0;
    this.ch = 0;
    this.scaleX = 1;
    this.scaleY = 1;

    this._onTouchStart = (e) => { e.preventDefault(); this.onDragStart(this.getPos(e)); };
    this._onTouchMove = (e) => { e.preventDefault(); this.onDragMove(this.getPos(e)); };
    this._onTouchEnd = (e) => { e.preventDefault(); this.onDragEnd(this.getPos(e)); };
    this._onMouseDown = (e) => this.onDragStart(this.getPos(e));
    this._onMouseMove = (e) => { if (this.isDragging) this.onDragMove(this.getPos(e)); };
    this._onMouseUp = (e) => this.onDragEnd(this.getPos(e));

    document.getElementById('btnKick')?.addEventListener('click', () => {
      Net.send('game:input', { action: 'kick', payload: { quickKick: true } });
    });
    document.querySelectorAll('.btn-dive').forEach((btn) => {
      btn.addEventListener('click', () => {
        Net.send('game:input', { action: 'dive', payload: { direction: Number(btn.dataset.dir) } });
      });
    });
  }

  onState(data) {
    this.state = data;
    if (!this.running) this.start();
    this.updateHUD();
    if (data.lastEvent?.text) this.showMsg(data.lastEvent.text);
    if (data.lastEvent?.type === 'goal') { sfx('goal'); confetti(15); }
    if (data.lastEvent?.type === 'save') sfx('save');
  }

  onEnd() {
    this.stop();
  }

  start() {
    this.running = true;
    this.initCanvas();
    this.canvas.addEventListener('touchstart', this._onTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this._onTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this._onTouchEnd, { passive: false });
    this.canvas.addEventListener('mousedown', this._onMouseDown);
    this.canvas.addEventListener('mousemove', this._onMouseMove);
    this.canvas.addEventListener('mouseup', this._onMouseUp);
    this.loop();
  }

  stop() {
    this.running = false;
    if (this.animFrame) cancelAnimationFrame(this.animFrame);
    if (!this.canvas) return;
    this.canvas.removeEventListener('touchstart', this._onTouchStart);
    this.canvas.removeEventListener('touchmove', this._onTouchMove);
    this.canvas.removeEventListener('touchend', this._onTouchEnd);
    this.canvas.removeEventListener('mousedown', this._onMouseDown);
    this.canvas.removeEventListener('mousemove', this._onMouseMove);
    this.canvas.removeEventListener('mouseup', this._onMouseUp);
  }

  initCanvas() {
    this.canvas = document.getElementById('soccerCanvas');
    const wrap = this.canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    this.cw = wrap.clientWidth;
    this.ch = wrap.clientHeight;
    this.canvas.width = this.cw * dpr;
    this.canvas.height = this.ch * dpr;
    this.canvas.style.width = `${this.cw}px`;
    this.canvas.style.height = `${this.ch}px`;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.state) {
      this.scaleX = this.cw / this.state.fieldW;
      this.scaleY = this.ch / this.state.fieldH;
    }
  }

  updateHUD() {
    const s = this.state;
    if (!s) return;
    const myId = Net.playerId;
    const role = s.roles?.[myId] || 'spectate';
    const atkScore = s.score[s.attackerId] || 0;
    const defScore = s.score[s.defenderId] || 0;
    document.getElementById('scoreDisplay').textContent = `${atkScore} : ${defScore}`;
    document.getElementById('timerDisplay').textContent = `${s.timeLeft}s`;
    document.getElementById('roundDisplay').textContent = `第 ${s.round} 轮`;
    const roleEl = document.getElementById('roleDisplay');
    roleEl.textContent = role === 'attack' ? '⚔️ 进攻方' : role === 'defend' ? '🛡️ 防守方' : '👀 观战中';
    roleEl.className = `soccer-role ${role === 'attack' ? 'role-attack' : role === 'defend' ? 'role-defend' : ''}`;
    document.getElementById('soccerHint').textContent =
      role === 'attack' ? '拖拽瞄准，松手射门！' : role === 'defend' ? '选择扑救方向！' : '观看对战...';
    document.getElementById('btnKick').style.display = role === 'attack' ? '' : 'none';
    document.querySelectorAll('.btn-dive').forEach((b) => {
      b.style.display = role === 'defend' ? '' : 'none';
    });
  }

  getPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    const t = e.touches ? e.touches[0] || e.changedTouches[0] : e;
    return { x: (t.clientX - rect.left) / this.scaleX, y: (t.clientY - rect.top) / this.scaleY };
  }

  onDragStart(pos) {
    if (!this.state || this.state.roles?.[Net.playerId] !== 'attack') return;
    const ball = this.state.ball;
    if (ball.moving) return;
    const dx = pos.x - ball.x;
    const dy = pos.y - ball.y;
    if (Math.sqrt(dx * dx + dy * dy) < 60) {
      this.isDragging = true;
      this.dragStart = { x: ball.x, y: ball.y };
      this.dragEnd = pos;
    }
  }

  onDragMove(pos) {
    if (this.isDragging) this.dragEnd = pos;
  }

  onDragEnd(pos) {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.dragEnd = pos;
    const dx = this.dragStart.x - this.dragEnd.x;
    const dy = this.dragStart.y - this.dragEnd.y;
    const power = Math.sqrt(dx * dx + dy * dy);
    if (power < 15) return;
    Net.send('game:input', { action: 'kick', payload: { dragDx: dx, dragDy: dy } });
    sfx('kick');
  }

  showMsg(text) {
    const el = document.getElementById('soccerMsg');
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  loop() {
    if (!this.running) return;
    this.draw();
    this.animFrame = requestAnimationFrame(() => this.loop());
  }

  draw() {
    const s = this.state;
    if (!s || !this.ctx) return;
    const ctx = this.ctx;
    const sx = this.scaleX;
    const sy = this.scaleY;
    const cw = this.cw;
    const ch = this.ch;

    ctx.clearRect(0, 0, cw, ch);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, ch * 0.5);
    ctx.lineTo(cw, ch * 0.5);
    ctx.stroke();

    const gx = cw / 2 - 80 * sx;
    const gw = 160 * sx;
    const gh = 45 * sy;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, 8, gw, gh);

    const ball = s.ball;
    const keeper = s.keeper;
    const striker = s.striker;

    const kx = keeper.x * sx;
    const ky = keeper.y * sy;
    const kDive = keeper.diveDir * keeper.diveAnim * 30;
    ctx.fillStyle = '#00d4ff';
    ctx.beginPath();
    ctx.ellipse(kx + kDive, ky, 14, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcc88';
    ctx.beginPath();
    ctx.arc(kx + kDive, ky - 28, 12, 0, Math.PI * 2);
    ctx.fill();

    const sx2 = striker.x * sx;
    const sy2 = striker.y * sy;
    const kickOffset = striker.kickAnim * 20;
    ctx.fillStyle = '#ff2d6b';
    ctx.beginPath();
    ctx.ellipse(sx2, sy2, 14, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcc88';
    ctx.beginPath();
    ctx.arc(sx2, sy2 - 28, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff2d6b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx2 + 6, sy2 + 18);
    ctx.lineTo(sx2 + 8 + kickOffset, sy2 + 38 - kickOffset);
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ball.x * sx, ball.y * sy, ball.r, 0, Math.PI * 2);
    ctx.fill();

    if (this.isDragging && this.dragStart && this.dragEnd) {
      const dx = (this.dragStart.x - this.dragEnd.x) * sx;
      const dy = (this.dragStart.y - this.dragEnd.y) * sy;
      ctx.strokeStyle = 'rgba(255,214,0,0.6)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(ball.x * sx, ball.y * sy);
      ctx.lineTo(ball.x * sx + dx * 1.5, ball.y * sy + dy * 1.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}
