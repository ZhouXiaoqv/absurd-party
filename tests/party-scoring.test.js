const { awardPartyPoints } = require('../server/games/base');

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) { passed++; return; }
  failed++;
  console.error('FAIL:', msg);
}

const rankings = [
  { playerId: 'a', name: 'A', score: 5 },
  { playerId: 'b', name: 'B', score: 3 },
  { playerId: 'c', name: 'C', score: 1 },
];
const awarded = awardPartyPoints(rankings);
assert(awarded[0].roundPoints === 3, '1st gets 3');
assert(awarded[1].roundPoints === 2, '2nd gets 2');
assert(awarded[2].roundPoints === 1, '3rd gets 1');

console.log(`party-scoring: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
