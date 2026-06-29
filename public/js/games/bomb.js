import { Net } from '../net.js';
import { sfx } from '../app.js';

export class BombClient {
  constructor() {
    document.getElementById('btnBombPass')?.addEventListener('click', () => {
      Net.send('game:input', { action: 'pass', payload: {} });
      sfx('bounce');
    });
  }

  onState(data) {
    document.getElementById('bombTimer').textContent = String(data.fuseLeft);
    const isMe = data.holderId === Net.playerId;
    document.getElementById('bombHolder').innerHTML = isMe
      ? '💣 <b>炸弹在你手里！快传！</b>'
      : `💣 炸弹在 <b>${data.holderName || '别人'}</b> 手里`;
    document.getElementById('bombQuestion').textContent = `题目：${data.question}`;
    document.getElementById('btnBombPass').style.display = isMe ? '' : 'none';
    if (data.lastEvent?.type === 'boom') sfx('save');
  }
}
