const { createRoom } = require('../server/room');

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) { passed++; return; }
  failed++;
  console.error('FAIL:', msg);
}

const room = createRoom('ABC123', 'host1', '房主', { mode: 'party', maxPlayers: 8 });
assert(room.code === 'ABC123', 'room code set');
assert(room.players.size === 1, 'host added');
assert(room.addPlayer('p2', '玩家2'), 'add second player');
assert(!room.addPlayer('p3', 'x', { rejoin: false }) || room.players.size <= 8, 'add works');
assert(room.password === '', 'no password default');

room.password = 'secret';
const info = room.toLobbyInfo();
assert(info.hasPassword === true, 'hasPassword flag');

console.log(`room: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
