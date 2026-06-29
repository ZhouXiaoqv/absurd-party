import { Net } from './net.js';
import { state, showToast, sfx, confetti } from './app.js';

const MINI_GAMES = ['⚽ 射门', '🧩 记忆', '💣 炸弹', '🏓 乒乓', '🎯 表情', '🎪 平衡', '🐾 赛跑', '🎨 画手'];

export function initParty() {
  renderRoulette();
  window.addEventListener('room-update', (e) => renderPartyPlayers(e.detail));
  window.addEventListener('party-spin', (e) => onPartySpin(e.detail));
  window.addEventListener('party-score', (e) => onPartyScore(e.detail));
  window.addEventListener('party-final', (e) => onPartyFinal(e.detail));
}

function renderPartyPlayers(room) {
  const el = document.getElementById('partyPlayers');
  if (!el || !room?.players) return;
  el.innerHTML = room.players.map((p) =>
    `<div class="party-player">${p.avatar} ${p.name}${p.isBot ? ' <span class="bot-tag">AI</span>' : ''}</div>`
  ).join('');

  if (room.party?.scores) renderScores(room.party.scores);
}

function renderScores(scores) {
  const el = document.getElementById('partyScores');
  if (!el) return;
  el.innerHTML = scores.map((s, i) => `
    <div class="party-score-row"><span>${i + 1}. ${s.name}</span><span>${s.total} 分</span></div>
  `).join('');
}

function renderRoulette() {
  const r = document.getElementById('roulette');
  if (!r) return;
  r.querySelectorAll('.roulette-segment').forEach((s) => s.remove());
  const angleStep = 360 / MINI_GAMES.length;
  const colors = ['#ff2d6b', '#00ff87', '#ffd600', '#00d4ff', '#7b2dff', '#ff6b2d', '#ff69b4', '#7fff00'];
  MINI_GAMES.forEach((g, i) => {
    const seg = document.createElement('div');
    seg.className = 'roulette-segment';
    const angle = i * angleStep;
    seg.style.cssText = `transform:rotate(${angle}deg) skewY(${-(90 - angleStep)}deg);background:${colors[i]}22;border:1px solid ${colors[i]}44`;
    seg.innerHTML = `<span style="transform:skewY(${90 - angleStep}deg) rotate(${angleStep / 2}deg);font-size:14px">${g}</span>`;
    r.appendChild(seg);
  });
}

function onPartySpin(data) {
  const roulette = document.getElementById('roulette');
  const result = document.getElementById('partyResult');
  const btn = document.getElementById('spinBtn');
  if (!roulette) return;

  btn.disabled = true;
  btn.textContent = '转盘中...';
  result.classList.remove('show');
  sfx('spin');

  const gameIndex = { soccer: 0, memory: 1, bomb: 2 }[data.gameId] ?? 0;
  const spins = 5 + Math.random() * 2;
  const totalDeg = spins * 360 + (gameIndex / MINI_GAMES.length) * 360;
  roulette.style.transition = 'transform 3s cubic-bezier(.17,.67,.12,.99)';
  roulette.style.transform = `rotate(${totalDeg}deg)`;

  setTimeout(() => {
    result.textContent = data.label;
    result.classList.add('show');
    btn.textContent = `第 ${data.round} 轮`;
    sfx('win');
    confetti(15);
    showToast(`选中：${data.label}`);
    if (data.scores) renderScores(data.scores);
  }, 3200);
}

function onPartyScore(data) {
  renderScores(data.scores);
  const top = data.rankings[0];
  if (top) showToast(`第 ${data.round} 轮：${top.name} +${top.roundPoints} 分`);
}

function onPartyFinal(data) {
  renderScores(data.rankings.map((r) => ({ name: r.name, total: r.total })));
  document.getElementById('spinBtn').textContent = '🏆 派对结束';
}
