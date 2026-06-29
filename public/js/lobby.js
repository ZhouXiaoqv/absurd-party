import { Net } from './net.js';
import { state, showToast, sfx, navigate } from './app.js';

export function initLobby() {
  document.getElementById('btnCreateRoom')?.addEventListener('click', () => {
    Net.send('room:create', { name: `${Net.playerName}的派对`, mode: 'party' });
    sfx('click');
  });

  document.getElementById('btnStartSoccer')?.addEventListener('click', () => {
    Net.send('game:start', { gameId: 'soccer' });
    sfx('click');
  });

  document.getElementById('btnStartParty')?.addEventListener('click', () => {
    Net.send('party:start', { rounds: 5 });
    sfx('spin');
    navigate('party');
  });

  window.addEventListener('rooms-update', (e) => renderRooms(e.detail));
  window.addEventListener('room-update', (e) => renderRoomPanel(e.detail));
}

function renderRooms(rooms) {
  const c = document.getElementById('roomList');
  if (!c) return;
  if (!rooms?.length) {
    c.innerHTML = '<div style="text-align:center;color:rgba(255,255,255,.4);padding:40px">暂无公开房间，创建一个吧！</div>';
    return;
  }
  c.innerHTML = rooms.map((r) => `
    <div class="room-card" data-code="${r.code}">
      <div class="room-top">
        <div class="room-name">${r.name}</div>
        <div class="room-status status-${r.status}">${r.status === 'waiting' ? '等待中' : r.status === 'playing' ? '游戏中' : '已满'}</div>
      </div>
      <div class="room-info">
        <span>🎮 ${r.game}</span>
        <span>👥 ${r.players}/${r.max}</span>
        <span>🔑 ${r.code}</span>
      </div>
      <div class="room-players">${(r.avatars || []).map((a) => `<div class="room-avatar">${a}</div>`).join('')}</div>
    </div>
  `).join('');

  c.querySelectorAll('.room-card').forEach((card) => {
    card.addEventListener('click', () => {
      const code = card.dataset.code;
      if (state.room?.code === code) return;
      Net.send('room:join', { code });
      sfx('click');
    });
  });
}

function renderRoomPanel(room) {
  const panel = document.getElementById('roomPlayersPanel');
  const btnSoccer = document.getElementById('btnStartSoccer');
  const btnParty = document.getElementById('btnStartParty');
  if (!room) {
    panel.style.display = 'none';
    btnSoccer.style.display = 'none';
    btnParty.style.display = 'none';
    return;
  }

  panel.style.display = 'block';
  panel.innerHTML = `<div style="font-size:14px;margin-bottom:8px">房间 ${room.code} ${room.status === 'playing' ? '(游戏中)' : ''}</div>` +
    room.players.map((p) => `
      <span class="room-player-chip">${p.avatar} ${p.name}${p.isBot ? ' <span class="bot-tag">AI</span>' : ''}${p.isHost ? ' 👑' : ''}</span>
    `).join('');

  const isHost = room.hostId === Net.playerId;
  btnSoccer.style.display = isHost && room.status === 'waiting' ? 'block' : 'none';
  btnParty.style.display = isHost && room.status === 'waiting' ? 'block' : 'none';
}
