import { Net } from './net.js';
import { initLobby } from './lobby.js';
import { initParty } from './party.js';
import { initPets } from './pets.js';
import { SoccerClient } from './games/soccer.js';
import { MemoryClient } from './games/memory.js';
import { BombClient } from './games/bomb.js';

export const state = {
  coins: 500,
  pets: [],
  room: null,
  selectedPet: null,
  inGame: false,
  partyActive: false,
};

export function isGameActive() {
  return state.inGame || state.partyActive;
}

function updateNavLock() {
  const locked = isGameActive();
  document.querySelectorAll('.nav-item[data-nav]').forEach((el) => {
    el.classList.toggle('disabled', locked);
  });
  document.querySelectorAll('.game-card[data-go]').forEach((el) => {
    el.classList.toggle('disabled', locked);
  });
  document.getElementById('btnQuickParty')?.classList.toggle('disabled', locked);
}

const soccer = new SoccerClient();
const memory = new MemoryClient();
const bomb = new BombClient();

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

export function sfx(type) {
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    gain.gain.value = 0.08;
    const presets = {
      kick: { f: 220, t: 'triangle', d: 0.15 },
      goal: { f: 523, t: 'square', d: 0.4 },
      save: { f: 150, t: 'sawtooth', d: 0.2 },
      click: { f: 800, t: 'sine', d: 0.05 },
      coin: { f: 1047, t: 'sine', d: 0.1 },
      spin: { f: 440, t: 'triangle', d: 0.08 },
      win: { f: 659, t: 'square', d: 0.5 },
      bounce: { f: 330, t: 'triangle', d: 0.1 },
    };
    const p = presets[type] || presets.click;
    osc.frequency.value = p.f;
    osc.type = p.t;
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + p.d);
    osc.start();
    osc.stop(audioCtx.currentTime + p.d);
  } catch {}
}

export function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2000);
}

export function confetti(count = 30) {
  const colors = ['#ff2d6b', '#00ff87', '#ffd600', '#00d4ff', '#7b2dff', '#ff6b2d'];
  for (let i = 0; i < count; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.cssText = `left:${Math.random() * 100}%;background:${colors[Math.floor(Math.random() * colors.length)]};
      --d:${2 + Math.random() * 2}s;--r:${360 + Math.random() * 720}deg;--x:${-100 + Math.random() * 200}px;
      width:${4 + Math.random() * 8}px;height:${4 + Math.random() * 8}px;border-radius:${Math.random() > 0.5 ? '50%' : '2px'};
      animation-delay:${Math.random() * 0.5}s`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 4000);
  }
}

export function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  document.getElementById(`screen-${id}`)?.classList.add('active');
  document.querySelectorAll('.nav-item').forEach((n) => {
    n.classList.toggle('active', n.dataset.nav === id);
  });
}

function initStars() {
  const c = document.getElementById('stars');
  for (let i = 0; i < 40; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;--d:${2 + Math.random() * 4}s;animation-delay:${Math.random() * 3}s;width:${1 + Math.random() * 3}px;height:${1 + Math.random() * 3}px`;
    c.appendChild(s);
  }
}

function setupNav() {
  document.querySelectorAll('[data-go]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.go));
  });
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.nav));
  });
  document.querySelectorAll('[data-back]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.back));
  });
}

export function navigate(id) {
  const gameScreens = ['soccer', 'memory', 'bomb'];
  if (isGameActive() && !gameScreens.includes(id)) {
    showToast('对局进行中，请先完成当前游戏');
    return;
  }

  if (id === 'soccer') {
    if (!state.room) {
      showToast('请先在大厅创建或加入房间');
      showScreen('lobby');
      return;
    }
    Net.send('game:start', { gameId: 'soccer' });
    return;
  }

  if (id === 'party') {
    if (!state.room) {
      showToast('请先在大厅创建或加入房间');
      showScreen('lobby');
      return;
    }
    showScreen('party');
    return;
  }

  showScreen(id);
  if (id === 'lobby') Net.send('lobby:list');
  if (id === 'pets') Net.send('pet:sync');
}

function onGameState(data) {
  state.inGame = true;
  updateNavLock();
  if (data.gameId === 'soccer') {
    showScreen('soccer');
    soccer.onState(data);
  } else if (data.gameId === 'memory') {
    showScreen('memory');
    memory.onState(data);
  } else if (data.gameId === 'bomb') {
    showScreen('bomb');
    bomb.onState(data);
  }
}

async function boot() {
  initStars();
  setupNav();
  initLobby();
  initParty();
  initPets();

  document.getElementById('btnQuickParty')?.addEventListener('click', () => {
    Net.send('room:create', { name: `${Net.playerName}的派对`, mode: 'party' });
    showScreen('lobby');
  });

  const wsProto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${wsProto}//${location.host}`;

  try {
    await Net.connect(wsUrl);
    document.getElementById('connStatus').textContent = '已连接服务器';
  } catch {
    document.getElementById('connStatus').textContent = '连接失败，请刷新';
  }

  const savedName = localStorage.getItem('ap_name') || '';
  const savedUserId = localStorage.getItem('ap_userId') || '';
  document.getElementById('nameInput').value = savedName;

  document.getElementById('joinBtn').addEventListener('click', () => {
    const name = document.getElementById('nameInput').value.trim() || '沙雕玩家';
    Net.playerName = name;
    localStorage.setItem('ap_name', name);
    const userId = localStorage.getItem('ap_userId');
    if (userId) {
      Net.userId = userId;
      Net.send('auth:rejoin', { userId, name });
    } else {
      Net.send('auth:join', { name });
    }
  });

  Net.on('room:created', (data) => {
    showToast(`房间已创建：${data.code}`);
    showScreen('lobby');
  });

  Net.on('room:joined', (data) => {
    showToast(`已加入房间 ${data.code}`);
    showScreen('lobby');
  });

  Net.on('auth:ok', (data) => {
    Net.playerId = data.playerId;
    Net.userId = data.userId;
    localStorage.setItem('ap_userId', data.userId);
    if (data.pets) {
      state.coins = data.pets.coins;
      state.pets = data.pets.pets;
    }
    if (data.offlineEarned > 0) showToast(`离线收益 +${data.offlineEarned} 金币`);
    document.getElementById('authOverlay').style.display = 'none';
    if (data.rejoined && data.roomCode) showToast(`已回到房间 ${data.roomCode}`);
    sfx('coin');
  });

  Net.on('lobby:online', (data) => {
    document.getElementById('onlineCount').textContent = String(data.count);
  });

  Net.on('lobby:rooms', (data) => {
    window.dispatchEvent(new CustomEvent('rooms-update', { detail: data.rooms }));
  });

  Net.on('room:state', (data) => {
    state.room = data;
    if (data.status === 'waiting' && !data.party) {
      state.inGame = false;
      state.partyActive = false;
    }
    if (data.party && data.party.phase !== 'finished' && data.party.phase !== 'idle') {
      state.partyActive = true;
    }
    updateNavLock();
    window.dispatchEvent(new CustomEvent('room-update', { detail: data }));
  });

  Net.on('party:spin', (data) => {
    state.partyActive = true;
    updateNavLock();
    showScreen('party');
    window.dispatchEvent(new CustomEvent('party-spin', { detail: data }));
  });

  Net.on('party:score', (data) => {
    window.dispatchEvent(new CustomEvent('party-score', { detail: data }));
  });

  Net.on('party:final', (data) => {
    state.inGame = false;
    state.partyActive = false;
    updateNavLock();
    confetti(40);
    showToast(`派对结束！冠军：${data.rankings[0]?.name}`);
    showScreen('lobby');
    window.dispatchEvent(new CustomEvent('party-final', { detail: data }));
  });

  Net.on('game:state', onGameState);
  Net.on('game:end', (data) => {
    if (data.gameId === 'soccer') soccer.onEnd(data);
    if (!state.partyActive) {
      state.inGame = false;
      updateNavLock();
      showScreen('lobby');
      showToast('本局结束！');
    } else {
      showScreen('party');
      showToast('本轮结束，准备下一局...');
    }
    sfx('win');
  });

  Net.on('pet:sync', (data) => {
    state.coins = data.coins;
    state.pets = data.pets;
    window.dispatchEvent(new CustomEvent('pets-update'));
    if (data.offlineEarned > 0) showToast(`收取离线金币 +${data.offlineEarned}`);
  });

  Net.on('error', (data) => showToast(data.message || '出错了'));

  Net.on('reconnected', () => showToast('已重新连接'));

  if (savedName && savedUserId) {
    Net.playerName = savedName;
    Net.userId = savedUserId;
    Net.send('auth:rejoin', { userId: savedUserId, name: savedName });
  }
}

boot();
