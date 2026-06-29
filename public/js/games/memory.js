import { Net } from '../net.js';
import { sfx } from '../app.js';

export class MemoryClient {
  onState(data) {
    const grid = document.getElementById('memoryGrid');
    const scoresEl = document.getElementById('memoryScores');
    if (!grid) return;

    scoresEl.innerHTML = data.playerIds.map((id) => {
      const score = data.scores[id] || 0;
      const active = id === data.currentPlayerId ? ' 👉' : '';
      const label = id === Net.playerId ? '你' : (data.playerNames?.[id] || id.slice(0, 6));
      return `<div class="party-score-row"><span>${label}${active}</span><span>${score} 对</span></div>`;
    }).join('');

    grid.innerHTML = data.cards.map((c, i) => {
      const show = c.emoji;
      const cls = ['memory-card'];
      if (show) cls.push('flipped');
      if (c.matched) cls.push('matched');
      return `<div class="${cls.join(' ')}" data-idx="${i}">${show || '❓'}</div>`;
    }).join('');

    grid.querySelectorAll('.memory-card:not(.matched)').forEach((card) => {
      card.onclick = () => {
        if (data.currentPlayerId !== Net.playerId) return;
        Net.send('game:input', { action: 'flip', payload: { index: Number(card.dataset.idx) } });
        sfx('click');
      };
    });
  }
}
