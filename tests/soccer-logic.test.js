const SoccerGame = require('../server/games/soccer');

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) { passed++; return; }
  failed++;
  console.error('FAIL:', msg);
}

const mockRoom = {
  players: new Map([
    ['atk', { id: 'atk', name: '进攻', isBot: false }],
    ['def', { id: 'def', name: '防守', isBot: true }],
  ]),
  getPlayerList() {
    return [...this.players.values()].map((p) => ({ ...p, connected: true }));
  },
  broadcast() {},
};

const game = new SoccerGame(mockRoom);
game.start();
assert(game.attackerId === 'atk', 'first player attacks');
assert(game.defenderId === 'def', 'second defends');

const r1 = game.handleInput('def', 'dive', { direction: 1 });
assert(r1.ok === true, 'dive accepted for defender');

const r2 = game.handleInput('atk', 'kick', { quickKick: true });
assert(r2.ok === true, 'kick accepted');
assert(game.ball.moving === true, 'ball moves after kick');

game.stop();

console.log(`soccer-logic: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
